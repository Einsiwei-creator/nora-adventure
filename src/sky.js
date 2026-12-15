import { falling } from './autumn'
import * as T from 'three'
import { mesh, pi, tau, sin, cos, clamp, rng, put, instances, V, C, surface, group, glow } from './util'
export function weather(scene, cam, time, software = false) {
  const fog = (scene.fog = new T.FogExp2('#f8d9cc', 0.0144))
  const hemi = new T.HemisphereLight('#e8e3ff', '#eea8a2', 1.54)
  scene.add(hemi)
  const sun = new T.DirectionalLight('#ffe3bd', 2.12)
  sun.position.set(-35, 31, 12)
  scene.add(sun, sun.target)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -37, right: 37, bottom: -37, top: 37, near: 1, far: 120 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00014
  sun.shadow.normalBias = 0.042
  sun.shadow.radius = 1.36
  const dark = { value: 0 },
    overcast = { value: 0 }
  const sky = mesh(
    scene,
    new T.SphereGeometry(224, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time, dark, overcast },
      vertexShader: `varying vec3 vDir;
    void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vDir; uniform float dark,time,overcast;
    float hash(vec2 p){vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float fbm(vec2 p){
     float s=0.,k=.55;
     for(int i=0;i<${software ? 3 : 6};i++){s+=k*noise(p);p=mat2(1.62,1.25,-1.25,1.62)*p+vec2(.31,2.4);k*=.506;}return s;
    }
    void main(){
     vec3 v=normalize(vDir);
     float h=max(0.,v.y);
     vec3 sky=mix(vec3(1.,.734,.581),vec3(.228,.458,.935),smoothstep(.0,.49,pow(h,.73)));
     sky=mix(sky,vec3(.092,.19,.67),smoothstep(.35,.99,h));
     vec2 p=v.xz/(.20+h)*2.3+vec2(time*.012,1.);
     float cloud=fbm(p),light=fbm(p+vec2(.025,.097));
     float density=smoothstep(.64,.73,cloud)*smoothstep(.025,.106,h);
     sky=mix(sky, mix(vec3(.777,.591,.642),vec3(1.37,1.05,.914),clamp(.65+(cloud-light)*4.2,0.,1.)),density);
     float d=distance(v,normalize(vec3(-.58,.326,-1.)));
     sky+=vec3(1.,.75,.43)*(.072/(d+.04)+.39*exp(-d*9.)+2.*(1.-smoothstep(.038,.045,d)));
     float shafts=pow(noise(vec2((v.x+.55)/(1.-v.y*.87)*21.,time*.033)),4.)*.24;
     sky+=vec3(1.,.8,.49)*shafts;
     sky=mix(sky,mix(vec3(.12,.19,.36),vec3(.57,.62,.73),cloud),overcast*.88);
     sky=mix(sky,vec3(.028,.012,.084)+sky*vec3(.081,.044,.121),smoothstep(.0,.984,dark));
     gl_FragColor=vec4(sky,1.);
     #include <colorspace_fragment>
    }`,
    }),
    0,
    0,
    0,
  )
  sky.renderOrder = software ? 4 : -5
  sky.castShadow = false
  sky.frustumCulled = false
  const rand = rng(143)
  const flurry = falling(scene, cam)
  // Continuous ridgelines. The warm valley haze is strongest at their feet.
  const panorama = group(scene),
    hills = []
  for (let j = 0; j < 4; j++) {
    const step = software ? 210 : 700,
      detail = Array.from({ length: step }, () => rand() * (j > 1 ? 0.66 : 0.47))
    const rgb = []
    const geo = surface(step, software ? 3 : 9, (u, v) => {
      const a = u * tau,
        k = Math.round(u * step) % step,
        peak =
          9 +
          j * 7.6 +
          sin(a * 7 + j * 5) * (j + 2.3) +
          sin(a * 14 + j) * 2.1 +
          sin(a * 23 + j * 22) * 1.5 +
          cos(a * 47) * 0.7 +
          detail[k]
      const radius = 131 + j * 18 + v * 11 + sin(17 * a) * 4
      const col = new C(['#945473', '#705d85', '#6d69a1', '#8387b5'][j]).lerp(
        new C('#ffdfcc'),
        0.055 + j * 0.095 + 0.4 * (1 - v),
      )
      col.multiplyScalar(1 + 0.044 * sin(a * 51 + v * 4) + 0.04 * detail[k] + 0.054 * sin(a * 12 + v))
      rgb.push(col.r, col.g, col.b)
      return [cos(a) * radius, v * (peak * 1.46 + 36) - 36, sin(a) * radius]
    })
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, fog: false })
    mesh(panorama, geo, mat).castShadow = false
    hills.push(mat)
  }
  const birds = group(scene)
  for (let i = 0; i < 14; i++) {
    let b = group(birds, rand() * 22 - 11, 9 + rand() * 3, -21 + rand() * 14)
    for (let s of [-1, 1])
      mesh(
        b,
        surface(3, 1, (u, v) => [s * u * 0.22, u ** 1.5 * 0.116, (v - 0.44) * 0.12 * (1 - u) + u * 0.07]),
        new T.MeshBasicMaterial({ color: 0x353551, side: T.DoubleSide }),
      ).castShadow = false
  }
  const motes = new T.BufferGeometry()
  motes.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 1320 }, (_, k) => (k % 3 === 1 ? rand() * 7 : rand() * 46 - 23)),
      3,
    ),
  )
  const air = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xfff7ab,
      size: 0.043,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(air)
  // Sun shafts and wind-blown haze fade out where the view skims above the valley.
  const shafts = mesh(
    scene,
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      uniforms: { dark, time },
      vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 q;uniform float dark,time;
  void main(){
   float y=1.-q.y;
   float u=(q.x-.05)/(.47+y)+.004*sin(time*.53);
   float bands=.28+.22*sin(u*47.)+.13*cos(u*73.)+.072*sin(u*172.)+.082*cos(310.*u);
   vec3 view=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
   float a=pow(max(0.,dot(view,normalize(vec3(.33,-.02,1.)))),9.);
   gl_FragColor=vec4(1.,.806,.472,max(0.,bands)*exp(-abs(u-.376)*5.1)*.208*a*(1.-dark)*q.y);
  }`,
    }),
  )
  shafts.castShadow = false
  shafts.frustumCulled = false
  shafts.renderOrder = 24
  const blue = new C('#f6dbda'),
    violet = new C('#453455')
  function update(t, amount, cover = 0) {
    overcast.value = cover
    fog.density = 0.0144 + 0.009 * cover
    sky.position.copy(cam.position)
    panorama.position.set(cam.position.x, 0, cam.position.z)
    const sx = Math.round(cam.position.x / 12) * 12,
      sz = Math.round(cam.position.z / 12) * 12
    sun.position.set(sx - 35, 31, sz + 12)
    sun.target.position.set(sx, 0, sz)
    dark.value = amount
    flurry(t)
    for (const m of hills) m.color.setScalar(1 - amount * 0.86)
    hemi.intensity = 1.91 - amount * 0.98
    sun.intensity = (3.15 - amount * 1.86) * (1 - cover * 0.78)
    fog.color
      .copy(blue)
      .lerp(violet, amount)
      .lerp(new C(0x99a8c5), cover * 0.83)
    birds.position.x = sin(t * 0.115) * 31
    birds.position.z = cos(t * 0.115) * 7
    birds.children.forEach((o, i) =>
      o.children.forEach((w, j) => (w.rotation.z = (j ? 1 : -1) * sin(t * 6 + i) * 0.71)),
    )
    air.position.set(3 * sin(t * 0.28), sin(t * 0.92) * 0.21, 3 + cos(t * 0.27) * 3)
  }
  return { update, sun }
}
