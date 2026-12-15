import * as T from 'three'
import {
  V,
  C,
  group,
  glow,
  mesh,
  gem,
  basic,
  rng,
  pi,
  tau,
  clamp,
  sin,
  cos,
  smooth,
  imageTex,
  soft,
} from './util'
import { village } from './ruins'
import { audio } from './sound'
import { meteor, flare } from './meteor'
import { fragments } from './embers'

export function sigil(halo = '#ff4c05') {
  const rand = rng(73)
  return imageTex(1536, 1536, (c) => {
    c.translate(768, 768)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.strokeStyle = '#fff8b5'
    c.fillStyle = '#fffed8'
    c.shadowColor = halo
    c.shadowBlur = 21
    function ring(r, w, dash = []) {
      c.setLineDash(dash)
      c.lineWidth = w
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.stroke()
      c.setLineDash([])
    }
    function star(n, r, r2, w, fill = false) {
      c.lineWidth = w
      c.beginPath()
      for (let i = 0; i < n * 2; i++) {
        let a = (i * pi) / n,
          x = sin(a) * (i % 2 ? r2 : r),
          y = cos(a) * (i % 2 ? r2 : r)
        i ? c.lineTo(x, y) : c.moveTo(x, y)
      }
      c.closePath()
      fill ? c.fill() : c.stroke()
    }
    for (let n = 0; n < 2; n++) {
      ring(711, 5)
      ring(694, 8)
      ring(668, 18, [2, 17.43])
      ring(567, 6)
      ring(553, 3)
      ring(514, 5, [74, 15.71])
      ring(353, 6)
      ring(330, 3)
      ring(308, 13, [3, 21.19])
      ring(157, 7)
      ring(95, 4)
      star(8, 557, 155, 6)
      star(4, 327, 79, 8)
      c.save()
      c.rotate(pi / 4)
      star(4, 327, 79, 5)
      c.restore()
      for (let i = 0; i < 8; i++) {
        c.save()
        c.rotate((pi * i) / 4 + pi / 8)
        c.translate(0, 455)
        ring(48, 5)
        star(4, 36, 9, 3, true)
        c.restore()
        c.save()
        c.rotate((pi * i) / 4)
        c.translate(0, 698)
        star(4, 56, 17, 5, true)
        c.restore()
      }
    }
    for (let i = 0; i < 80; i++) {
      c.save()
      c.rotate((tau * i) / 80)
      c.translate(0, 617)
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(-12, 24)
      c.lineTo(0, -24)
      c.lineTo(13, rand() > 0.5 ? 13 : -7)
      if (rand() > 0.43) {
        c.lineTo(-14, rand() * 29 - 14)
        c.lineTo(-16, -19)
      }
      if (rand() > 0.53) {
        c.moveTo(0, -10)
        c.lineTo(15, -22)
      }
      c.stroke()
      c.restore()
    }
  })
}
const noise = `
float h(vec2 p){vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){
 float a=0.,k=.54;
 for(int i=0;i<5;i++){a+=k*n(p);p=mat2(1.66,1.22,-1.22,1.66)*p+3.1;k*=.49;}return a;
}`
const vertexShader = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
export function magic(scene, camera, land, town) {
  const rand = rng(782),
    sound = audio(),
    sparks = fragments(scene, land)
  const center = group(scene),
    circles = group(center),
    impact = group(center),
    atlas = sigil()
  let rings = []
  for (let i = 0; i < 5; i++) {
    const ring = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({
        color: i % 2 ? 0xffac3a : 0xff6b19,
        side: T.DoubleSide,
        transparent: true,
        blending: T.AdditiveBlending,
        map: atlas,
        depthWrite: false,
        fog: false,
      }),
    )
    ring.rotation.order = 'YXZ'
    ring.rotation.x = -pi / 2
    rings.push(ring)
    circles.add(ring)
  }
  const star = meteor(circles, noise)
  const flash = glow(impact, '#ff9c56', 48, 0, 4),
    light = new T.PointLight('#ff8b2d', 0, 48, 1.53)
  scene.add(light)
  const beamGeo = new T.CylinderGeometry(1, 1, 1, 52, 1, true)
  const beam = mesh(
    center,
    beamGeo,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
      uniforms: { phase: { value: 0 }, amp: { value: 0 } },
      vertexShader,
      fragmentShader: `uniform float phase,amp;varying vec2 vUv;
 void main(){
  float v=pow(abs(sin(vUv.x*150.796+phase*3.4)),27.);
  float band=pow(abs(sin(vUv.x*37.699-phase*4.2)),20.);
  gl_FragColor=vec4(1.,.43,.077,(.083+v*.34+band*.13)*amp*smoothstep(0.,.07,vUv.y));
 }`,
    }),
  )
  beam.castShadow = false
  // A cloud of infalling glints has true depth and rotates through each of the moving rings.
  const stream = new T.BufferGeometry(),
    positions = new T.BufferAttribute(new Float32Array(725 * 3), 3)
  stream.setAttribute('position', positions)
  const dust = new T.Points(
    stream,
    new T.PointsMaterial({
      color: '#ffce63',
      size: 0.154,
      transparent: true,
      blending: T.AdditiveBlending,
      map: soft,
      fog: false,
      depthWrite: false,
    }),
  )
  dust.frustumCulled = false
  circles.add(dust)
  const age = { value: 0 }
  const fire = flare(impact, age, noise)
  const shock = mesh(
    impact,
    new T.PlaneGeometry(2, 2).rotateX(-pi / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms: { age },
      vertexShader,
      fragmentShader:
        noise +
        `varying vec2 vUv;uniform float age;
   void main(){
    vec2 p=2.*vUv-1.;float r=length(p);
    float v=r+.047*fb(p*14.+age*.8);
    float f=exp(-abs(v-.92)*78.)+.44*exp(-abs(v-.87)*24.)+.14*exp(-abs(v-.73)*19.);
    gl_FragColor=vec4(1.,.68,.34,2.15*f*(1.-smoothstep(.2,1.09,age)));
   }`,
    }),
  )
  shock.castShadow = false
  const haze = imageTex(128, 128, (c) => {
    for (let i = 0; i < 140; i++) {
      let a = rand() * tau,
        d = rand() * 39
      c.fillStyle = 'rgba(255,247,229,.088)'
      c.beginPath()
      c.arc(64 + cos(a) * d, 64 + sin(a) * d, rand() * 15 + 7, 0, tau)
      c.fill()
    }
  })
  const smoke = Array.from({ length: 49 }, (_, i) => {
    const mat = new T.SpriteMaterial({
      map: haze,
      color: i % 2 ? '#774c44' : '#422c35',
      opacity: 0,
      transparent: true,
      depthWrite: false,
      rotation: rand() * tau,
    })
    const s = new T.Sprite(mat)
    impact.add(s)
    return { s, a: i * 2.4, v: rand(), u: rand() }
  })
  const lines = Array.from({ length: 42 }, (_, i) => {
    const o = mesh(
      impact,
      new T.CylinderGeometry(0.014, 0.081, 1, 5),
      new T.MeshBasicMaterial({
        color: i % 3 ? 0xffde68 : 0xff7615,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    const d = new V(sin(i * 2.4), rand() ** 2 * 2.3 + 0.06, cos(i * 2.4)).normalize()
    o.castShadow = false
    o.quaternion.setFromUnitVectors(new V(0, 1, 0), d)
    return { o, d, v: 9 + rand() * 18 }
  })
  center.visible = false
  let altitude = 14,
    r = 7.8
  // Residual flames stay in world space when a second target is selected.
  const embersGeom = new T.BufferGeometry(),
    data = new T.BufferAttribute(new Float32Array(520 * 3), 3)
  embersGeom.setAttribute('position', data)
  const ashes = new T.Points(
    embersGeom,
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      uniforms: { seconds: { value: 0 } },
      vertexShader: `uniform float seconds;varying float hot;
   void main(){
    float i=float(gl_VertexID);float p=fract(i*.618+seconds*(.82+.53*fract(i*.34)));
    vec3 x=position+vec3(sin(seconds*4.+i)*p*.26,p*(.35+fract(i*.129)*.67),0.);
    vec4 mv=modelViewMatrix*vec4(x,1.);gl_Position=projectionMatrix*mv;
    hot=(1.-p)*smoothstep(.16,1.1,seconds)*(1.-smoothstep(5.,12.,seconds));
    gl_PointSize=clamp((143.+128.*fract(i*.07))*hot/max(.1,-mv.z),1.,55.);
   }`,
      fragmentShader: `varying float hot;void main(){
    float f=max(0.,1.-length(gl_PointCoord-.5)*2.);
    gl_FragColor=vec4(1.,.08+.43*f*f,.017,pow(f,1.48)*hot);
    #include <colorspace_fragment>
  }`,
    }),
  )
  scene.add(ashes)
  ashes.visible = false
  ashes.frustumCulled = false
  function begin(p) {
    light.color.set('#ff8b2d')
    sound.begin()
    star.align(camera)
    center.position.copy(p)
    center.visible = circles.visible = true
    impact.visible = false
    const tower = town.aim(new V(p.x, p.y + 34, p.z), new V(0, -1, 0), 47)
    altitude = Math.max(
      clamp(p.distanceTo(camera.position) * 0.41, 6.1, 19.8),
      tower !== null ? 34 - tower + 3.6 : 0,
    )
  }
  function cancel() {
    sound.cancel()
    center.visible = false
  }
  function reset() {
    cancel()
    sparks.clear()
    ashes.visible = false
  }
  function detonate(p) {
    const s0 = performance.now()
    sound.boom()
    const s1 = performance.now()
    land.deform(p.x, p.z, r)
    const s2 = performance.now()
    town.blast(p.x, p.z, p.y, r)
    const s3 = performance.now()
    sparks.burst(p)
    if (import.meta.env.DEV)
      window.impactMs = {
        sound: s1 - s0,
        land: s2 - s1,
        physics: s3 - s2,
        sparks: performance.now() - s3,
      }
    for (let i = 0; i < data.count; i++) {
      let a = Math.floor(i / 9) * 2.4 + rand() * 0.086,
        d = (0.7 + 0.17 * sin(11 * a) + rand() * 0.093) * r
      let x = p.x + sin(a) * d,
        z = p.z + cos(a) * d
      data.setXYZ(i, x, land.height(x, z) + (land.flooded(x, z) ? -12 : 0.03), z)
    }
    data.needsUpdate = true
    ashes.visible = true
    ashes.material.uniforms.seconds.value = 0
  }
  function update(dt, t, c, a) {
    sparks.update(dt)
    if (ashes.visible) {
      ashes.material.uniforms.seconds.value += dt
      if (ashes.material.uniforms.seconds.value > 12) ashes.visible = false
    }
    if (!center.visible) {
      light.intensity = 0
      return
    }
    age.value = a
    const live = c > 0
    if (!live && a > 4.5) {
      center.visible = false
      return
    }
    impact.visible = !live
    circles.visible = live || a < 0.36
    const descent = smooth(0.42, 1, c)
    if (circles.visible) {
      for (let i = 0; i < rings.length; i++) {
        const o = rings[i]
        const f = live ? smooth(i * 0.128, i * 0.128 + 0.26, c) : 1
        let h =
          i === 0 ? 0.26 : i === 1 ? 0.45 : i === 2 ? altitude * 0.62 : i === 3 ? altitude * 0.8 : altitude
        o.position.y = h + (live ? 0 : a * 3)
        o.rotation.z = t * (i % 2 ? -1 : 1) * (0.26 + i * 0.084)
        const size =
          (i === 0 ? r : i === 1 ? r * 0.65 : i === 2 ? 7.95 : i === 3 ? 10.26 : 13.23) *
          f *
          (live ? 1 : 1 + a * 0.83)
        o.scale.setScalar(size)
        o.material.opacity = f * (live ? 1.37 : 1 - smooth(0, 0.36, a))
      }
      star.animate(c, t, altitude)
      for (let i = 0; i < positions.count; i++) {
        const f = (i * 0.618 + t * 0.338) % 1,
          theta = i * 2.4 + t * 0.57 + f * 4
        const radius = (1 - f) * (5 + (i % 10))
        positions.setXYZ(i, radius * sin(theta), f * altitude + 0.95 * sin(4 * theta), radius * cos(theta))
      }
      positions.needsUpdate = true
      dust.material.opacity = c * 1.86
    }
    light.position.copy(center.position)
    light.position.y += live ? 2.6 : 4.1
    light.intensity = live ? c * c * 215 : 1400 * Math.exp(-a * 3.42)
    beam.visible = live || a < 0.8
    const h = live ? altitude : 46,
      w = live ? 1.1 + c * 2.6 : 4.11 * (1 - smooth(0.02, 0.91, a))
    beam.scale.set(w, h, w)
    beam.position.y = h * 0.5
    beam.material.uniforms.phase.value = t
    beam.material.uniforms.amp.value = live ? c * 0.52 + descent * 0.14 : 2.4 * (1 - smooth(0.012, 0.44, a))
    if (live) return
    fire.visible = a < 1.46
    flash.material.opacity = 1.7 * Math.exp(-a * 6.9)
    flash.scale.setScalar(47 + a * 18)
    shock.position.y = 0.6
    shock.scale.setScalar(3 + 24 * (1 - Math.exp(-a * 2.95)))
    shock.visible = a < 1.1
    for (let { s, a: angle, v, u } of smoke) {
      let radius = (1 + u * 7) * (1 - Math.exp(-a * 4)) + v * a
      s.position.set(sin(angle) * radius, 0.58 + v * a * 4.6, cos(angle) * radius)
      s.scale.setScalar((2.78 + u * 4.5) * (1 - Math.exp(-a * 3.5)) + 0.36 * a)
      s.material.opacity = 0.56 * smooth(0.21, 0.8, a) * (1 - smooth(0.99 + u, 3.66 + v, a))
      s.material.rotation += dt * (v - 0.5)
    }
    for (const { o, d, v } of lines) {
      o.position.copy(d).multiplyScalar(1 + a * v)
      o.position.y += 1 - a * a * 5
      o.scale.y = v * 0.338 * (1 - smooth(0.18, 0.89, a))
      o.visible = a < 0.88
    }
  }
  return {
    get mode() {
      return sparks.mode
    },
    warmup(renderer) {
      center.position.set(0, 0, -9)
      center.visible = true
      ashes.visible = true
      sparks.warmup()
      renderer.initTexture(atlas)
      renderer.initTexture(haze)
      renderer.render(scene, camera)
      sparks.clear()
      center.visible = false
      ashes.visible = false
    },
    sound,
    light,
    begin,
    cancel,
    detonate,
    update,
    reset,
  }
}
