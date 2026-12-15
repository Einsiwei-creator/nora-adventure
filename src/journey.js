import * as T from 'three'
import { library } from './assets'
import R from '@dimforge/rapier3d-compat'
import { bake, basic, box, clamp, cos, gem, glow, group, mesh, oval, pi, rng, sin, tau, V } from './util'
import { houses } from './land'

import { ridge } from './fauna'

const sites = [
  { name: '枫庭旅舍', x: houses[0][0], z: houses[0][1] + 2.75 },
  { name: '星钟城', x: 0.6, z: -7 },
  { name: '澄月湖', x: 12, z: 4 },
  { name: '龙眠岭', x: ridge.x, z: ridge.z },
  { name: '出发地', x: 0, z: 19 },
]
const moods = ['晴空', '阵雨', '暮雪']
const $ = (id) => document.getElementById(id)
export async function journey(scene, land, town) {
  const rand = rng(6327)
  const [booth, wagon, tower, fountain, gazebo, seat] = await library(
    'MarketStand_1',
    'Cart',
    'Bell_Tower',
    'Well',
    'Gazebo',
    'Bench_1',
  )
  const district = group(scene)
  const props = []
  function place(src, x, z, scale, a, w = 0, d = 0, h = 0, offset = -0.095) {
    const model = src.scene.clone()
    model.position.set(x, land.height(x, z) + offset, z)
    model.rotation.y = a
    model.scale.setScalar(scale)
    model.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = o.receiveShadow = true
        if (o.material.isMeshStandardMaterial) {
          o.material.metalness = 0
          o.material.roughness = 0.84
        }
      }
    })
    district.add(model)
    const collider = w
      ? town.world.createCollider(R.ColliderDesc.cuboid(w, h, d).setTranslation(x, model.position.y + h, z))
      : undefined
    props.push({ model, x, z, offset, collider, half: h })
    return model
  }
  place(booth, -8.5, 0.36, 2.72, 1.06, 1.12, 1.05, 1)
  place(booth, -8.42, -3.2, 2.35, 1.25, 0.96, 0.97, 1)
  place(wagon, -5.86, -3.26, 1.9, -0.78, 0.45, 0.54, 0.45)
  place(fountain, 5.15, 0.56, 2.18, -0.44, 0.7, 0.72, 0.64, 0.01)
  place(tower, -7.37, -11.8, 1.62, 0.13, 1.4, 1.44, 3.57)
  place(gazebo, 17.63, 10, 3.78, -0.46)
  place(seat, 6.37, 10.55, 2.43, -1.6)
  place(seat, 7.86, 6.52, 2.82, 1.25)
  const doorways = town.rooms.map(({ x, z, y, roof }, idx) => {
    const lodge = group(district, x, y, z),
      interior = group(lodge)
    const door = group(lodge, -0.736, 0, 1.84)
    for (let j = 0; j < 8; j++)
      box(door, j % 2 ? 0x763d29 : 0x844831, 0.091 + j * 0.181, 1.097, 0, 0.178, 2.18, 0.098)
    for (const k of [0.22, 1.6, 2.03]) box(door, 0x4e2930, 0.72, k, 0, 1.44, 0.085, 0.12)
    for (const s of [-1, 1]) {
      box(lodge, 0x592c27, 0.771 * s, 1.1, 1.85, 0.112, 2.26, 0.3)
      oval(door, 0xffbd4a, 1.233, 1.02, 0.076 * s, 0.06)
      gem(door, 0xffc064, 0.715, 1.46, 0.074 * s, 0.125, 0.204, 0.016)
    }
    box(lodge, 0x54252a, 0, 2.23, 1.83, 1.68, 0.13, 0.314)
    for (let i = 0; i < 14; i++)
      box(interior, i % 2 ? 0x8b5237 : 0x986045, 0, 0.009, (i - 6.5) * 0.25, 4.5, 0.028, 0.248)
    box(interior, 0x8f1c36, 0, 0.031, 0.13, 1.29, 0.018, 2.9)
    for (const s of [-1, 1]) box(interior, 0xf1ac51, 0.586 * s, 0.044, 0.13, 0.024, 0.008, 2.89)
    for (let l = 0; l < 4; l++) {
      box(interior, 0x512a26, -1.24, 0.41 * l + 0.44, -1.49, 1.76, 0.062, 0.41)
      for (let n = 0; n < 11; n++) {
        const height = 0.18 + rand() * 0.16,
          X = -1.99 + n * 0.145
        box(
          interior,
          [0x9d373e, 0x396070, 0x654053, 0x7f5933][Math.floor(rand() * 4)],
          X,
          0.49 + 0.41 * l + height * 0.5,
          -1.41,
          0.128,
          height,
          0.19,
        )
        box(interior, 0xe3b467, X, 0.54 + 0.41 * l, -1.31, 0.122, 0.019, 0.013)
      }
    }
    for (const s of [-1, 1]) box(interior, 0x472629, -1.24 + 0.88 * s, 1, -1.49, 0.08, 2.05, 0.47)
    box(interior, 0x633323, 1.5, 0.78, -0.55, 1.28, 0.1, 1.84)
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(interior, 0x5a2921, 1.5 + 0.49 * a, 0.38, -0.55 + 0.79 * b, 0.108, 0.76, 0.108)
    for (let n = 0; n < 3; n++)
      box(interior, n % 2 ? 0xffdaa4 : 0x793135, 1.4, 0.865 + n * 0.08, -0.95, 0.34, 0.07, 0.53).rotation.y =
        n * 0.164
    box(interior, 0xffedbe, 1.34, 0.98, -0.076, 0.09, 0.31, 0.09)
    const candle = gem(interior, basic(0xffdf83), 1.34, 1.194, -0.076, 0.048, 0.115, 0.048)
    const light = glow(interior, '#ffb54d', 0.85, 1.34, 1.193, -0.076)
    const outside = glow(lodge, '#ffcb65', 0.87, -0.968, 1.84, 2.13)
    box(lodge, 0x6c3934, -0.96, 1.856, 2.093, 0.22, 0.38, 0.17)
    box(lodge, basic(0xffcd64), -0.96, 1.86, 2.2, 0.16, 0.31, 0.1)
    for (const m of [lodge]) bake(m)
    const smoke = group(district, x + 1.61, y + 5.46, z - 0.92)
    for (let j = 0; j < 5; j++) {
      const mist = new T.MeshBasicMaterial({
        color: 0xffe5d0,
        transparent: true,
        depthWrite: false,
        opacity: 0.17,
      })
      const puff = mesh(smoke, new T.IcosahedronGeometry(1, 1), mist)
      puff.castShadow = false
    }
    const solids = [
      town.world.createCollider(
        R.ColliderDesc.cuboid(0.9, 1, 0.23).setTranslation(x - 1.24, y + 1, z - 1.49),
      ),
      town.world.createCollider(
        R.ColliderDesc.cuboid(0.64, 0.415, 0.92).setTranslation(x + 1.5, y + 0.415, z - 0.55),
      ),
    ]
    return { x, z, y, door, lodge, interior, roof, candle, light, smoke, outside, solids }
  })
  town.world.step()
  const particles = 950,
    rainGeo = new T.BufferGeometry(),
    snowGeo = new T.BufferGeometry()
  const ra = new T.Float32BufferAttribute(new Float32Array(particles * 6), 3)
  const sn = new T.Float32BufferAttribute(new Float32Array(particles * 3), 3)
  rainGeo.setAttribute('position', ra)
  snowGeo.setAttribute('position', sn)
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({ color: 0xb8e6ff, depthWrite: false, transparent: true }),
  )
  const snow = new T.Points(
    snowGeo,
    new T.PointsMaterial({ color: 0xfffaf2, depthWrite: false, transparent: true, size: 0.059 }),
  )
  rain.frustumCulled = snow.frustumCulled = false
  scene.add(rain, snow)
  const drops = Array.from({ length: particles }, () => [rand() * 31, rand() * 21, rand() * 31, rand()])
  let target = 3,
    weather = 0,
    cycle = 0,
    wet = 0,
    cold = 0,
    inside = false,
    open = false,
    region = ''
  const waypoints = $('waypoints')
  const mapButtons = sites.map((s, i) => {
    const b = document.createElement('button')
    b.textContent = s.name
    b.onclick = () => {
      target = i
      $('atlas').close()
      $('world').focus({ preventScroll: true })
    }
    waypoints.append(b)
    return b
  })
  function map(p, yaw, victory) {
    const canvas = $('paper'),
      ctx = canvas.getContext('2d')
    const scale = Math.min(10.4, 377 / Math.max(1, Math.abs(p.x), Math.abs(p.z)))
    const px = (x) => 480 + x * scale,
      pz = (z) => 410 + z * scale
    const look = ['#233952', '#364558', '#5b5653', '#826758', '#aa8468', '#bd9978', '#d1aa82', '#edc48b']
    ctx.fillStyle = '#182b3f'
    ctx.fillRect(0, 0, 960, 820)
    for (let i = 0; i < 960; i += 5)
      for (let j = 0; j < 820; j += 5) {
        const x = (i - 480) / scale,
          z = (j - 410) / scale,
          h = land.height(x, z)
        const v = clamp(Math.floor((h + 2) * 0.76), 0, 7)
        ctx.fillStyle = land.flooded(x, z) ? '#4085a1' : look[v]
        ctx.fillRect(i, j, 5, 5)
      }
    ctx.strokeStyle = '#fff2ce36'
    ctx.lineWidth = 1
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath()
      ctx.moveTo(0, 410 + i * 96)
      ctx.lineTo(960, 410 + i * 96)
      ctx.moveTo(480 + i * 96, 0)
      ctx.lineTo(480 + i * 96, 820)
      ctx.stroke()
    }
    ctx.fillStyle = '#ffe8aa55'
    ctx.fillRect(px(-5), pz(-18), 12 * scale, 10 * scale)
    for (const [x, z] of houses)
      ctx.fillRect(px(x) - 2.3 * scale, pz(z) - 1.8 * scale, 4.6 * scale, 3.6 * scale)
    ctx.fillStyle = '#ff45383a'
    ctx.beginPath()
    ctx.arc(px(ridge.x), pz(ridge.z), 10 * scale, 0, tau)
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.font = 'bold 28px Microsoft YaHei'
    ctx.lineWidth = 6
    ctx.strokeStyle = '#172134'
    ctx.fillStyle = '#fff0c6'
    ctx.fillText('↑ N', 894, 54)
    sites.forEach((s, i) => {
      const x = px(s.x),
        y = pz(s.z)
      ctx.fillStyle = i === target ? '#ffcf60' : '#ffefd2'
      ctx.beginPath()
      ctx.arc(x, y, i === target ? 13 : 8, 0, tau)
      ctx.stroke()
      ctx.fill()
      const text = s.name + (i === 3 && victory ? ' ✓' : '')
      ctx.strokeText(text, x, y - 24)
      ctx.fillText(text, x, y - 24)
      mapButtons[i].setAttribute('aria-pressed', String(i === target))
    })
    ctx.save()
    ctx.translate(px(p.x), pz(p.z))
    ctx.rotate(-yaw)
    ctx.beginPath()
    ctx.moveTo(0, -23)
    ctx.lineTo(15, 16)
    ctx.lineTo(0, 9)
    ctx.lineTo(-15, 16)
    ctx.closePath()
    ctx.fillStyle = '#8efff5'
    ctx.stroke()
    ctx.fill()
    ctx.restore()
  }
  function shiftWeather() {
    cycle = 0
    weather = (weather + 1) % 3
    return moods[weather]
  }
  function update(t, dt, p, yaw, portrait, victory) {
    district.visible = p.length() < 153
    inside = open = false
    if (!portrait) cycle += dt
    if (cycle >= 84) shiftWeather()
    wet += ((weather === 1 ? 1 : 0) - wet) * dt * 0.86
    cold += ((weather === 2 ? 1 : 0) - cold) * dt * 0.86
    let refresh = false
    for (const r of doorways) {
      if (r.roof.alive !== r.lodge.visible) {
        for (const s of r.solids) s.setEnabled(r.roof.alive)
        refresh = true
      }
      const dx = Math.abs(p.x - r.x),
        dz = p.z - r.z
      const near = dx < 12 && Math.abs(dz) < 12
      r.lodge.visible = r.roof.alive
      r.smoke.visible = r.roof.alive && dx < 42 && Math.abs(dz) < 42
      r.interior.visible = near
      if (r.roof.alive && dx < 2.23 && Math.abs(dz) < 1.82 && p.y < r.y + 2.8 && p.y > r.y - 0.6)
        inside = true
      const trigger = dx < 1.52 && Math.abs(dz - 1.83) < 2.44 && Math.abs(p.y - r.y) < 2.25
      r.door.rotation.y += ((trigger ? -1.57 : 0) - r.door.rotation.y) * (1 - Math.exp(-dt * 11))
      if (trigger && r.roof.alive) open = true
      r.light.scale.setScalar(0.76 + 0.078 * sin(t * 14))
      r.candle.scale.y = 0.1 + 0.018 * sin(t * 18)
      r.outside.material.opacity = 0.52 + 0.2 * wet + 0.09 * sin(7 * t)
      if (r.smoke.visible)
        r.smoke.children.forEach((o, j) => {
          const a = (0.246 * t + j * 0.2) % 1
          o.position.set(a * a * 1.5 + 0.12 * sin(t + a * 4), a * 3, 0.27 * a)
          o.scale.setScalar(0.18 + 0.47 * a)
          o.material.opacity = (1 - a) * 0.18
        })
    }
    for (const o of props) {
      const h = land.height(o.x, o.z) + o.offset
      if (o.model.position.y !== h) {
        o.model.position.y = h
        if (o.collider) refresh = true
        o.collider?.setTranslation({ x: o.x, y: h + o.half, z: o.z })
      }
    }
    if (refresh) town.world.step()
    rain.visible = !inside && !portrait && wet > 0.012
    snow.visible = !inside && !portrait && cold > 0.012
    rain.material.opacity = 0.57 * wet
    snow.material.opacity = 0.93 * cold
    if (rain.visible || snow.visible) {
      const wrap = (v, d) => (((v % d) + d) % d) - d * 0.5
      for (let i = 0; i < particles; i++) {
        const [u, v, w, s] = drops[i]
        const x = wrap(u - p.x + t * (1.13 + s), 31) + p.x,
          z = wrap(w - p.z + 0.34 * t, 31) + p.z
        if (rain.visible) {
          const y = wrap(v - p.y - t * (11 + s * 4), 21) + p.y + 6
          ra.setXYZ(i * 2, x, y, z)
          ra.setXYZ(i * 2 + 1, x - 0.063, y + 0.51, z)
        }
        if (snow.visible)
          sn.setXYZ(i, x + sin(t + v), wrap(v - p.y - t * (1.21 + s), 21) + p.y + 6, z + cos(2 * t + w))
      }
      ra.needsUpdate = sn.needsUpdate = true
    }
    region = inside
      ? '枫庭旅舍'
      : p.distanceTo(ridge) < 22
        ? '龙眠岭'
        : Math.hypot(p.x - 19, p.z - 1) < 11
          ? '澄月湖'
          : Math.hypot(p.x, p.z + 12) < 18
            ? '星钟城'
            : p.length() > 57
              ? '远境荒原'
              : '落叶原'
    $('region').textContent = region + '　·　' + moods[weather]
    const dest = sites[target],
      x = dest.x - p.x,
      z = dest.z - p.z,
      d = Math.hypot(x, z)
    const diff = Math.atan2(x, -z) + yaw
    const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round(diff / (pi / 4)) + 8 * 100000) % 8]
    $('objective').textContent =
      victory && target === 3
        ? '✦　龙眠岭已平定　✦'
        : inside
          ? '✦　枫庭旅舍　✦'
          : open
            ? '旅舍门已开'
            : arrow + '　' + dest.name + '　' + Math.round(d) + ' m'
  }
  return {
    map,
    get destination() {
      return sites[target]
    },
    update,
    shiftWeather,
    reset() {
      weather = cycle = wet = cold = 0
      target = 3
    },
    get inside() {
      return inside
    },
    get overcast() {
      return 0.9 * wet + 0.57 * cold
    },
    audit(p) {
      return {
        inside,
        open,
        weather,
        moods: moods[weather],
        wet,
        cold,
        region,
        target,
        position: p.toArray(),
      }
    },
  }
}
