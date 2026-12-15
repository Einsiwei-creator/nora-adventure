import * as T from 'three'
import { V, cos, sin, tau, rng, smooth, clamp, group, surface } from './util'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// An oblique path through the seals. The core and the chips share the same
// igneous material, but the flame pennants stream along the flight axis.
export function meteor(parent, noise) {
  const base = group(parent),
    pivot = group(base),
    rotor = group(pivot)
  const clock = { value: 0 },
    rand = rng(793)
  const rock = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock },
    vertexShader: `varying vec3 p,N;
  void main(){p=position;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:
      noise +
      `varying vec3 p,N;uniform float clock;
   void main(){
     vec2 q=p.xy+vec2(.66,-.41)*p.z;
     float rough=fb(q*6.8);
     q+=.11*vec2(rough,fb(q*3.8-.94));
     float seam=abs(fb(q*1.41)-.49);
     float vein=1.-smoothstep(.011,.054,seam);
     float facing=abs(normalize(N).z);
     float heat=clamp(.16-.23*p.y+.83*pow(1.-facing,2.)+.18*rough,0.,1.);
     float crack=clamp(vein*(.6+.51*rough)+heat*.38,0.,1.);
     vec3 crust=mix(vec3(.018,.005,.026),vec3(.22,.023,.028),rough*rough+heat*.43);
     vec3 col=mix(crust,vec3(1.,.041,.001),smoothstep(.22,.56,crack));
     col=mix(col,vec3(1.,.57,.014),smoothstep(.52,.88,crack));
     col=mix(col,vec3(1.,.97,.59),smoothstep(.84,.98,crack));
     col+=vec3(1.,.19,.0)*pow(heat,4.)*(.8+.2*sin(clock*14.+p.y*3.));
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
   }`,
  })
  const shards = []
  for (let k = 0; k < 42; k++) {
    const geo = new T.IcosahedronGeometry(1, k === 0 ? 2 : 0)
    const p = geo.getAttribute('position')
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j)
      const r = 1 + 0.17 * sin(8 * x + 3 * z) * cos(7 * y + 5 * z) + 0.084 * sin(z * 14 + x * 3)
      p.setXYZ(j, x * r * (0.87 + 0.21 * y) + y * 0.12, y * r * 1.32 - 0.06, z * r * 0.86)
    }
    if (k) {
      const a = k * 2.4,
        chip = k >= 10
      const w = chip ? 0.035 + rand() * 0.108 : 0.22 + rand() * 0.19
      const r = chip ? 1.17 + rand() * 0.59 : 0.61 + rand() * 0.26
      geo
        .scale(w, w * (1.25 + rand() * 0.84), w)
        .rotateZ(-0.32)
        .rotateY(-a)
      geo.translate(r * cos(a), chip ? rand() * 3.4 - 0.41 : rand() * 0.64 + 0.14, r * sin(a))
    }
    geo.computeVertexNormals()
    shards.push(geo)
  }
  rotor.add(new T.Mesh(mergeGeometries(shards), rock))
  const plumes = []
  for (let i = 0; i < 29; i++) {
    const a = i * 2.4,
      wide = i < 11,
      len = (wide ? 2.25 : 2.81) + rand() * (wide ? 2.65 : 4)
    const spread = wide ? 0.33 + rand() * 0.29 : 0.024 + rand() * 0.036
    const start = (wide ? -0.94 : -0.62) + rand() * 0.41
    plumes.push(
      surface(3, 13, (u, v) => {
        const b = a + (u * 2 - 1) * spread * (1 - v * 0.88) + 0.3 * v + 0.13 * sin(v * 8 + a)
        const r = (wide ? 0.86 : 1.14) + sin(v * 4) * 0.18 + v * 0.51 + 0.16 * cos(a * 3)
        return [sin(b) * r, start + len * v, cos(b) * r]
      }),
    )
  }
  const tail = new T.Mesh(
    mergeGeometries(plumes),
    new T.ShaderMaterial({
      uniforms: { clock },
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float clock;varying vec2 q;varying float seed;
   void main(){vec3 p=position;seed=p.x+.49*p.z;q=uv;
   p.x+=uv.y*.17*sin(4.*p.y-12.*clock);
   p.z+=uv.y*.18*cos(3.2*p.y-7.*clock);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float clock;varying vec2 q;varying float seed;
   void main(){
     float edge=1.-abs(q.x*2.-1.);
     float flicker=.17*sin(16.*seed-12.*clock+28.*q.y);
     float heat=(1.-q.y+flicker)*edge;
     float strength=smoothstep(.0,.2,q.y)*smoothstep(.05,.49,heat);
     vec3 col=mix(vec3(1.,.054,.002),vec3(1.,.91,.29),smoothstep(.39,.9,heat));
     gl_FragColor=vec4(col,strength*.94);
   }`,
    }),
  )
  pivot.add(tail)
  pivot.rotation.z = -0.39
  const axis = new V()
  function align(cam) {
    axis.set(1, 0, 0).applyQuaternion(cam.quaternion)
    base.rotation.y = Math.atan2(-axis.z, axis.x)
  }
  function animate(c, t, height) {
    base.visible = c > 0.275
    if (!base.visible) return
    clock.value = t
    const u = clamp((c - 0.34) / 0.66)
    const y = height * (1.17 - 1.17 * u * u)
    pivot.position.set(0.411 * y, y, 0)
    pivot.scale.setScalar(clamp(height * 0.207, 1.32, 3.1) * smooth(0.275, 0.535, c))
    rotor.rotation.y = t * 1.86
    tail.scale.y = 0.65 + u * 0.74
  }
  return { align, animate }
}

// A fan of uneven jets anchored in the crater. Each tongue has a separate
// direction, width and lifetime so the burst breaks up as it rises.
export function flare(parent, age, noise) {
  const random = rng(764),
    tongues = []
  for (let i = 0; i < 23; i++) {
    const angle = i * 2.4,
      r = i < 5 ? random() * 3.6 : 4 + random() * 8.7
    const height = i < 5 ? 12 + random() * 7 : 2.5 + random() * 10
    const width = i < 5 ? 1.92 : 1.33 + random() * 0.85
    const geo = surface(4, 10, (u, v) => {
      const s = width * (2 * u - 1) * (1 - v * 0.91),
        d = r * (0.085 + v) + sin(v * 10 + i) * 0.46 * v
      return [d * sin(angle) + s * cos(angle), -0.78 + v * height, d * cos(angle) - s * sin(angle)]
    })
    geo.setAttribute('seed', new T.Float32BufferAttribute(new Float32Array(55).fill(random()), 1))
    tongues.push(geo)
  }
  const flame = new T.Mesh(
    mergeGeometries(tongues),
    new T.ShaderMaterial({
      uniforms: { age },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `uniform float age;attribute float seed;varying vec2 q;varying float k;
   void main(){
     k=seed;q=uv;
     vec3 p=position;float t=max(0.,age-.09*k);
     p.xz*=.17+.83*(1.-exp(-t*9.));
     p.y*=.08+1.-exp(-t*6.);
     p.y+=age*age*1.8;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
      fragmentShader:
        noise +
        `uniform float age;varying vec2 q;varying float k;
   void main(){
     float t=age*(.81+.53*k);
     float m=fb(vec2(q.x*2.5+21.*k,q.y*5.-t*5.5));
     float heat=1.-q.y*.8-abs(q.x-.5)*1.28+.94*(m-.44)-t*.64;
     if(heat<.03)discard;
     vec3 col=mix(vec3(.43,.014,.009),vec3(1.,.14,.002),smoothstep(.08,.35,heat));
     col=mix(col,vec3(1.,.71,.073),smoothstep(.34,.58,heat));
     col=mix(col,vec3(1.,.995,.76),smoothstep(.59,.74,heat));
     gl_FragColor=vec4(col,smoothstep(.04,.24,heat)*(1.-smoothstep(.62,1.38,t)));
     #include <colorspace_fragment>
   }`,
    }),
  )
  parent.add(flame)
  return flame
}
