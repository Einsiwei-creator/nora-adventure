import * as T from 'three'
import { group, glow, mesh, instances, put, sin, cos, pi, tau, clamp, smooth, V, surface } from './util'
import { sigil } from './astral'

export const palette = [0xff7222, 0x56e9ff, 0xba78ff, 0x81ff88]
export const spells = [
  { name: '星陨爆裂', hint: '轰出陨坑', duration: 2.35, cool: 2.75 },
  { name: '霜晶壁垒', hint: '筑起冰岭', duration: 1.19, cool: 1.84 },
  { name: '风刃裂谷', hint: '劈开长沟', duration: 1.06, cool: 1.66 },
  { name: '花野复苏', hint: '填坑生花', duration: 1.32, cool: 2.06 },
]
export function elements(scene, land, town, sound, light) {
  const root = group(scene),
    forward = new V(),
    map = sigil('#ddffff')
  const rings = Array.from({ length: 3 }, () => {
    const mat = new T.MeshBasicMaterial({
      map,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    })
    const ring = mesh(root, new T.PlaneGeometry(2, 2), mat)
    ring.rotation.x = -pi / 2
    ring.castShadow = false
    return { ring, mat }
  })
  const flash = glow(root, 'white', 16, 0, 1.5, 0)
  const ice = instances(
    root,
    new T.OctahedronGeometry(),
    new T.MeshPhongMaterial({
      color: 0x9afaff,
      emissive: 0x2271af,
      flatShading: true,
      shininess: 70,
      specular: 0xffffff,
    }),
    90,
    false,
  )
  const sparks = instances(
    root,
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false }),
    540,
    false,
  )
  const petals = instances(root, new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial(), 180, false)
  const swipe = surface(52, 4, (u, v) => {
    const a = u * 4.17 - 0.19,
      r = 1 + (v - 0.5) * 0.056 * sin(pi * u)
    return [sin(a) * r, 0.96 * (u - 0.54) + (v - 0.5) * 0.096 * sin(pi * u), cos(a) * r]
  })
  const arcs = instances(
    root,
    swipe,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.47,
    }),
    14,
    false,
  )
  let id = 0
  root.visible = false
  function begin(i, p, dir) {
    id = i
    root.visible = true
    root.position.copy(p)
    forward.copy(dir).normalize()
    root.rotation.y = Math.atan2(-forward.x, -forward.z)
    light.color.set(palette[id])
    flash.material.color.set(palette[id])
    for (const { mat } of rings) mat.color.set(palette[id]).multiplyScalar(1.6)
    sound.invoke(i)
  }
  function strike() {
    const p = root.position
    land.shape(id, p, forward)
    town.blast(p.x, p.z, p.y, id === 2 ? 12 : 9, id)
    sound.finish(id)
  }
  function update(t, c, a) {
    if (!root.visible) return
    const live = c > 0
    if (!live && a > 2.6) {
      root.visible = false
      return
    }
    const k = live ? c : 1 - smooth(0.26, 2.07, a),
      r = live ? smooth(0, 0.52, c) : 1 + smooth(0, 0.8, a) * 0.46
    const col = palette[id],
      cold = id === 1,
      wind = id === 2
    const pulse = live ? c : Math.exp(-a * 2.88)
    light.position.copy(root.position)
    light.position.y += 4
    light.intensity = pulse * (live ? 35 : 207)
    flash.material.opacity = pulse * (live ? 0.55 : 1.24)
    flash.scale.setScalar(live ? 10 * c : 21 + 12 * a)
    flash.position.y = live ? 0.7 + c * 2 : 1
    rings.forEach(({ ring, mat }, i) => {
      ring.rotation.z = t * (i === 1 ? -0.64 : 0.39)
      ring.position.y = live ? 0.37 + i * (0.18 + c * 1.96) : 0.58 + i * 1.58 + a * 1.9
      ring.scale.setScalar(r * [7.65, 4.19, 5.45][i])
      mat.opacity = live ? 0.93 * smooth(i * 0.19, i * 0.19 + 0.24, c) : 1 - smooth(0, 0.65, a)
    })
    sparks.count = ice.count = petals.count = arcs.count = 0
    for (let j = 0; j < 418; j++) {
      const u = (j * 0.618033 + t * 0.367) % 1,
        theta = j * 2.4 + t * 1.67 + u * 2.8
      let x = sin(theta),
        z = cos(theta),
        y = u * 7
      if (live) {
        const d = (1 - u) * 6 + 1
        x *= d
        z *= d
        y *= 0.64 + c
      } else if (cold) {
        x = sin(j * 197.19986) * 7 + a * x * 3
        z = cos(j * 111.928) * (1 + a * 2.7)
        y = (1 - u) * Math.min(1, a * 5) * 10 - a * 1.6
      } else if (wind) {
        x *= 1 + 2 * a + y * 0.32
        z = z * 2 + sin(j * 2.61) * 10
        y *= 1.3
      } else {
        x *= u * 7.8
        z *= u * 7.8
        y = 1 + (1 - u) * 6 + (sin(theta) * 0.86 + 1) * a
      }
      const s = k * (0.03 + 0.066 * (j % 5) * 0.27)
      put(sparks, x, y, z, s, s * (wind ? 4 : 2), s, j % 3 ? col : 0xffffff, 0.5 * theta, t, wind ? 1.1 : 0.1)
    }
    if (cold)
      for (let i = 0; i < 51; i++) {
        let x = (i - 25) * 0.285,
          z = sin(i * 2.1) * 1.25
        const h =
          (0.8 + 2.8 * clamp(1 - Math.abs(x) * 0.11) + sin(i * 4.86) * 1.46) *
          (live ? 0.33 * c : smooth(0, 0.18, a) * k)
        put(
          ice,
          x,
          live ? 4 + c * 2 + sin(i + t) : h * 0.65,
          z,
          h * 0.142,
          h,
          h * 0.147,
          i % 2 ? 0xd6feff : 0x72e6ff,
          cos(i) * 0.31,
          t,
          -x * 0.056,
        )
      }
    if (wind)
      for (let j = 0; j < 12; j++) {
        const d = live ? 0.36 + c * 0.33 : k * (1.12 + a * 0.12),
          r = d * (2.63 + j * 0.39)
        put(
          arcs,
          0,
          j * 0.67 + (live ? 0.1 : a * 1.69),
          0,
          r,
          r,
          r,
          j % 2 ? col : 0xfbddff,
          0.35 * cos(j),
          j * 2 + t * 5.71,
          0.36 * sin(j),
        )
      }
    if (!live && id === 3)
      for (let j = 0; j < 27; j++) {
        const d = Math.sqrt(j / 27) * 6.5,
          x = sin(j * 2.4) * d,
          z = cos(j * 2.4) * d
        const s = smooth(0.02 * d, 0.02 * d + 0.48, a) * k * (0.95 + 0.45 * sin(j * 4.7))
        for (let i = 0; i < 6; i++) {
          const theta = (i * tau) / 6 + t * 0.34
          put(
            petals,
            x + s * 0.63 * sin(theta),
            1.56 + s * (0.9 + 0.4 * cos(j)) + a,
            z + s * 0.63 * cos(theta),
            s * 0.29,
            s * 0.12,
            s * 0.72,
            j % 3 ? 0xffadc6 : 0xffffd4,
            0,
            theta,
            -0.27,
          )
        }
        put(petals, x, 1.6 + s * (0.9 + 0.4 * cos(j)) + a, z, s * 0.36, s * 0.2, s * 0.36, 0xffde58)
      }
    for (let m of [arcs, ice, sparks, petals])
      if (m.count) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor.needsUpdate = true
      }
  }
  function clear() {
    root.visible = false
  }
  function warmup(renderer, camera) {
    // Reserve all instance color buffers and compile variants before the first cast.
    root.visible = true
    for (id = 3; id >= 1; id--) update(0, 0, 0.24)
    renderer.initTexture(map)
    for (let m of [arcs, petals]) m.count = 1
    root.position.set(0, 0, 1)
    renderer.render(scene, camera)
    clear()
    light.intensity = 0
  }
  return { begin, strike, update, clear, warmup }
}
