import * as T from 'three'
import { N, step } from './land'
import { V, tau, cos, sin, clamp, rng } from './util'
// Particles use identical packed positions & velocities for both backends. Three.js draws the latest completed buffer.
export function fragments(scene, land) {
  const count = 4096,
    n = count * 8,
    bytes = n * 4,
    rand = rng(381)
  const data = new Float32Array(n),
    geo = new T.BufferGeometry()
  const buffer = new T.InterleavedBuffer(data, 8).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', new T.InterleavedBufferAttribute(buffer, 3, 0))
  geo.setAttribute('life', new T.InterleavedBufferAttribute(buffer, 1, 3))
  geo.setAttribute('seed', new T.InterleavedBufferAttribute(buffer, 1, 7))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `attribute float life,seed;varying float strength,kind;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*p;
  gl_PointSize=clamp((38.+seed*127.)/max(.1,-p.z),1.,19.);
  strength=smoothstep(0.,.74,life);kind=seed;
 }`,
    fragmentShader: `varying float strength,kind;void main(){
  vec2 p=gl_PointCoord-.5;float d=length(p);
  vec3 col=mix(vec3(1.,.08,.002),vec3(1.,.57,.06),kind)+vec3(.97,.84,.45)*(1.-smoothstep(.0,.147,d));
  gl_FragColor=vec4(col,strength*pow(max(0.,1.-2.*d),1.3));
  #include <colorspace_fragment>
 }`,
  })
  const points = new T.Points(geo, mat)
  points.frustumCulled = false
  points.visible = false
  scene.add(points)

  let gpu,
    pending = false,
    tick = 0,
    epoch = 0,
    acc = 0
  async function prepare() {
    if (!navigator.gpu) return
    const adapter = await navigator.gpu.requestAdapter()
    if (!adapter) return
    const device = await adapter.requestDevice()
    const module = device.createShaderModule({
      code: `
  struct Flake { pos:vec4f, vel:vec4f }
  @group(0) @binding(0) var<storage,read_write> list:array<Flake>;
  @group(0) @binding(1) var<storage,read> terrain:array<f32>;
  @group(0) @binding(2) var<uniform> params:vec4f;
  fn floorY(p:vec2f)->f32{
   let c=clamp((p+vec2f(64.))*2.25,vec2f(0.),vec2f(287.999));
   let i=u32(c.x)*289u+u32(c.y);let f=fract(c);
   return mix(mix(terrain[i],terrain[i+289u],f.x),mix(terrain[i+1u],terrain[i+290u],f.x),f.y);
  }
  @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
   let i=id.x;let dt=params.x;
   var a=list[i];if(a.pos.w<=0.){return;}
   var v=a.vel.xyz;var p=a.pos.xyz;
   v.y-=dt*18.;v*=max(0.,1.-dt*.39);p+=dt*v;
   let h=floorY(p.xz)+.04;
   if(p.y<h){p.y=h;v=vec3f(v.x*.78,abs(v.y)*.42,v.z*.78);}
   a.pos=vec4f(p,a.pos.w-dt);a.vel=vec4f(v,a.vel.w);list[i]=a;
  }`,
    })
    const pipe = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint: 'main' },
    })
    const make = (size, usage) => device.createBuffer({ size, usage })
    const particles = make(bytes, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC)
    const terrain = make(land.heights.byteLength, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST)
    const params = make(16, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST)
    const staging = make(bytes, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST)
    const bindings = device.createBindGroup({
      layout: pipe.getBindGroupLayout(0),
      entries: [particles, terrain, params].map((buffer, binding) => ({ binding, resource: { buffer } })),
    })
    gpu = { device, particles, terrain, params, staging, pipe, bindings }
    device.lost.then(() => {
      gpu = undefined
    })
    upload()
  }
  function upload() {
    if (!gpu) return
    gpu.device.queue.writeBuffer(gpu.particles, 0, data)
    gpu.device.queue.writeBuffer(gpu.terrain, 0, land.heights.buffer)
  }
  prepare().catch(() => {
    gpu = undefined
  })
  function burst(p) {
    epoch++
    tick = 0
    acc = 0
    for (let i = 0; i < n; i += 8) {
      const a = rand() * tau,
        r = Math.sqrt(rand()) * 7.1,
        v = rand() ** 2 * 23
      data[i] = p.x + cos(a) * r
      data[i + 1] = Math.max(p.y + rand() * 3, land.height(data[i], p.z + sin(a) * r) + 0.16)
      data[i + 2] = p.z + sin(a) * r
      data[i + 3] = 0.78 + rand() * 3.49
      data[i + 4] = cos(a) * v
      data[i + 5] = rand() ** 2 * 31 + 2
      data[i + 6] = sin(a) * v
      data[i + 7] = rand()
    }
    upload()
    points.visible = true
    buffer.needsUpdate = true
  }
  function update(dt) {
    if (!points.visible) return
    tick += dt
    if (tick > 4.4) {
      points.visible = false
      return
    }
    if (gpu) {
      acc += dt
      if (pending) return
      const { device, particles, staging, params, bindings, pipe } = gpu,
        e = epoch
      pending = true
      device.queue.writeBuffer(params, 0, new Float32Array([Math.min(0.099, acc), 0, 0, 0]))
      acc = 0
      const enc = device.createCommandEncoder(),
        pass = enc.beginComputePass()
      pass.setPipeline(pipe)
      pass.setBindGroup(0, bindings)
      pass.dispatchWorkgroups(count / 64)
      pass.end()
      enc.copyBufferToBuffer(particles, 0, staging, 0, bytes)
      device.queue.submit([enc.finish()])
      staging
        .mapAsync(GPUMapMode.READ)
        .then(() => {
          if (e === epoch) {
            data.set(new Float32Array(staging.getMappedRange()))
            buffer.needsUpdate = true
          }
          staging.unmap()
        })
        .catch(() => {
          gpu = undefined
        })
        .finally(() => {
          pending = false
        })
    } else {
      for (let i = 0; i < n; i += 8) {
        if (data[i + 3] <= 0) continue
        data[i + 3] -= dt
        data[i + 5] -= 18 * dt
        for (let k = 0; k < 3; k++) {
          data[i + 4 + k] *= 1 - 0.39 * dt
          data[i + k] += dt * data[i + 4 + k]
        }
        const h = land.height(data[i], data[i + 2]) + 0.04
        if (data[i + 1] < h) {
          data[i + 1] = h
          data[i + 5] = Math.abs(data[i + 5]) * 0.42
          data[i + 4] *= 0.78
          data[i + 6] *= 0.78
        }
      }
      buffer.needsUpdate = true
    }
  }
  return {
    update,
    burst,
    warmup() {
      points.visible = true
    },
    clear() {
      points.visible = false
      epoch++
    },
    get mode() {
      return gpu ? 'WebGPU 粒子运算' : 'CPU 粒子运算'
    },
  }
}
