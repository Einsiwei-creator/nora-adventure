import { valeFox } from './vale-fox'
import * as T from 'three'
import { library } from './assets'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { V, group, oval, bake, gem, glow, pi, cos, sin, clamp, mesh, imageTex } from './util'

export const ridge = new V(-23, 0, -31)
function actor(model, scale) {
  const body = clone(model)
  body.scale.setScalar(scale)
  body.traverse((o) => {
    if (o instanceof T.Mesh) {
      const mat = o.material.clone()
      mat.metalness = 0
      mat.roughness = 0.69
      o.material = mat
      o.castShadow = true
      o.frustumCulled = false
    }
  })
  return body
}
function marker() {
  const base = new T.Group()
  const m = new T.MeshBasicMaterial({
    color: 0xff542d,
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const ring = mesh(base, new T.RingGeometry(0.88, 1, 56), m)
  ring.rotation.x = -pi / 2
  const fill = mesh(base, new T.CircleGeometry(0.93, 48), m.clone())
  fill.material.opacity = 0.36
  fill.rotation.x = -pi / 2
  const flare = glow(base, '#ff6633', 2)
  base.traverse((o) => (o.castShadow = false))
  return { base, fill, flare }
}
export async function fauna(scene, land, town) {
  const [wolf, deer, lord, drake, horse, alpaca] = await library(
    'Wolf',
    'Stag',
    'DragonLord',
    'dragon1',
    'Horse',
    'Alpaca',
  )
  const groupFox = Array.from({length:3}, (_,i)=>valeFox(scene,i))
  const stags = [
    [-5, 7.6],
    [6, 13.4],
    [-11, -2],
    [-11, 13.6],
    [8.5, 17.5],
    [-11, 15.2],
    [16, -4.8],
  ].map(([x, z], i) => {
    const grazer = i < 3 ? deer : i % 2 ? horse : alpaca
    const model = actor(grazer.scene, i < 3 ? (i === 0 ? 0.37 : 0.31) : i % 2 ? 0.44 : 0.49)
    model.rotation.y = i * 1.72
    scene.add(model)
    const mixer = new T.AnimationMixer(model)
    const eat = mixer.clipAction(grazer.animations.find((a) => a.name.endsWith('|Eating')))
    const run = mixer.clipAction(grazer.animations.find((a) => a.name.endsWith('|Gallop')))
    eat.play()
    run.play()
    return { model, mixer, eat, run, x, z, flee: 0 }
  })
  const spawn = [
    [2.25, 8.1],
    [-5, -2],
    [6, -4.6],
    [5, 31],
    [-16, -21],
    [-31, -17],
    [ridge.x, ridge.z],
  ]
  const enemies = spawn.map(([x, z], i) => {
    const boss = i === 6,
      fly = i >= 4
    const asset = boss ? lord : fly ? drake : wolf
    const height = boss ? 3.55 : fly ? 1.56 : 0.595
    const g = group(scene),
      model = actor(asset.scene, boss ? 2.32 : fly ? 0.59 : 0.44)
    g.add(model)
    model.position.y = -height
    const mats = []
    model.traverse((o) => {
      if (o instanceof T.Mesh) {
        const m = o.material
        mats.push(m)
        if (boss) {
          m.color.set(
            m.name.includes('Main')
              ? 0x872435
              : m.name.includes('Secondary')
                ? 0x27243e
                : m.name.includes('Horn')
                  ? 0xf0a452
                  : 0xff821b,
          )
          m.roughness = 0.51
        } else if (fly)
          m.color.set(m.name.includes('Main') ? 0x314d78 : m.name.includes('Eyes') ? 0x7dfaff : 0x7a8eb0)
        else if (m.name === 'Main') m.color.set(0x51567a)
      }
    })
    const mixer = new T.AnimationMixer(model)
    const action = (re) =>
      mixer.clipAction(asset.animations.find((a) => re.test(a.name)) ?? asset.animations[0])
    const idle = action(/Flying_Idle|_Flying$|\|Idle$/),
      run = action(/Fast_Flying|_Attack$|Gallop$/)
    idle.play()
    run.play()
    const bite = fly ? null : action(/\|Attack$/)
    if (bite) {
      bite.setLoop(T.LoopOnce, 1)
      bite.clampWhenFinished = true
      bite.weight = 0
    }
    const shadow = mesh(
      g,
      new T.CircleGeometry(boss ? 2.4 : 0.54, 24),
      new T.MeshBasicMaterial({ color: 0x2d1535, transparent: true, depthWrite: false, opacity: 0.26 }),
    )
    shadow.rotation.x = -pi / 2
    shadow.castShadow = false
    const mark = marker()
    scene.add(mark.base)
    const total = boss ? 400 : fly ? 136 : 94
    const shot = group(scene)
    gem(shot, 0xffce67, 0, 0, 0, 0.31, 0.37, 0.32)
    glow(shot, '#ff6025', 2.24)
    const flash = glow(g, boss ? '#ff4414' : '#9ae5ff', boss ? 6 : 1.34)
    const name = boss ? '炎翼龙 · 赫烬' : fly ? '巡风幼龙' : '暮林狼'
    if (boss) {
      const mat = new T.MeshBasicMaterial({
        color: 0xffbb5c,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      })
      for (let i = 0; i < 2; i++) {
        const arc = mesh(g, new T.TorusGeometry(3.8 + i * 0.17, 0.026, 5, 70, pi * 1.59), mat, 0, 0.85, -1.5)
        arc.rotation.z = i ? 2.15 : -0.48
        arc.castShadow = false
      }
      for (let j = 0; j < 16; j++)
        gem(
          g,
          0xffc374,
          4 * sin((j * pi) / 8),
          0.85 + 4 * cos((j * pi) / 8),
          -1.5,
          0.092,
          j % 4 === 0 ? 0.42 : 0.22,
          0.078,
        ).rotation.z = (-j * pi) / 8
    }
    return {
      g,
      model,
      mats,
      mixer,
      idle,
      run,
      bite,
      shadow,
      mark,
      shot,
      name,
      total,
      height,
      flash,
      boss,
      fly,
      hp: total,
      home: new V(x, 0, z),
      vel: new V(),
      respawn: 0,
      damage: 0,
      frozen: 0,
      id: i,
      cooldown: 1.4,
      windup: 0,
      aim: new V(),
      aggro: 0,
      impact: 0,
    }
  })

  const boss = enemies[6],
    tmp = new V()
  // A second row of fire-lit feathers unfolds when the dragon calls its attack.
  const corona = group(boss.g, 0, 0.85, -1.62)
  const flame = new T.MeshBasicMaterial({
    color: 0xff8726,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const feathers = new T.InstancedMesh(new T.OctahedronGeometry(1), flame, 42)
  const quill = new T.Object3D()
  for (let i = 0; i < 42; i++) {
    const a = (pi * 2 * i) / 42
    quill.position.set(4.53 * sin(a), 4.53 * cos(a), 0)
    quill.rotation.z = -a + 0.12
    quill.scale.set(0.086, i % 3 ? 0.5 : 1.29, 0.056)
    quill.updateMatrix()
    feathers.setMatrixAt(i, quill.matrix)
  }
  corona.add(feathers)
  const eyeLights = [-0.54, 0.54].map((x) => glow(boss.g, '#ff4910', 0.78, x, 1.82, 1.96))
  const info = document.getElementById('enemyInfo')
  let hits = 0,
    defeated = 0,
    incoming = 0
  function restore(e) {
    e.g.position.copy(e.home)
    e.g.position.y = land.height(e.home.x, e.home.z) + e.height
    e.g.visible = true
    e.mark.base.visible = e.shot.visible = false
    e.hp = e.total
    e.vel.setScalar(0)
    e.damage = e.respawn = e.windup = e.frozen = e.aggro = e.impact = 0
    e.cooldown = e.fly ? 1.62 : 0
    e.bite?.stop()
  }
  function reset() {
    hits = defeated = incoming = 0
    for (const e of enemies) restore(e)
    for (const [j, f] of groupFox.entries()) {
      const x = [-1.74, 5.1, -5][j],
        z = [12.6, 2.32, 7.26][j]
      f.model.position.set(x, land.height(x, z), z)
      f.escape = 0
    }
    for (const f of stags) {
      f.model.position.set(f.x, land.height(f.x, f.z), f.z)
      f.flee = 0
    }
    info.hidden = true
  }
  reset()
  const sight = new V(),
    origin = new V()
  function exposed(p, player) {
    sight.copy(player)
    sight.y += 1.1
    sight.sub(p)
    const distance = sight.length()
    return town.aim(p, sight.normalize(), Math.max(0.01, distance - 0.16)) === null
  }
  function pick(ray, dist, assist = false) {
    let best
    for (const e of enemies) {
      if (!e.hp || !e.g.visible) continue
      const p = e.g.position,
        d = tmp.subVectors(p, ray.origin).dot(ray.direction)
      const radius = e.boss ? 2.95 : e.fly ? 0.88 : 0.72
      if (
        d > 0 &&
        d <= Math.min(63, dist + radius * 0.45) &&
        ray.distanceToPoint(p) < radius + d * (assist ? 0.058 : 0.015)
      ) {
        best = e
        dist = d
      }
    }
    return best
  }
  function hurt(e, n, dir, frost = 0) {
    e.hp = Math.max(0, e.hp - n)
    e.frozen = frost * (e.boss ? 0.33 : 1)
    e.aggro = 8
    e.damage = 0.48
    e.vel
      .copy(dir)
      .setY(0)
      .normalize()
      .multiplyScalar(e.boss ? 0 : 2.7)
    hits++
    if (!e.hp) {
      e.respawn = e.boss ? Infinity : 15
      defeated++
      e.windup = 0
      e.mark.base.visible = e.shot.visible = false
      return '击破 ' + e.name
    }
    return e.name + '  −' + n
  }
  function hit(center, target, n, r) {
    let msg = ''
    for (const e of enemies)
      if (e.hp && e.g.visible) {
        const delta = tmp.subVectors(e.g.position, center)
        if (delta.length() <= r + (e.boss ? 2.9 : 0.26) || (target === e && delta.length() < r + 1.6))
          msg = hurt(e, n, delta)
      }
    return msg
  }
  function strike(center, id, forward) {
    let msg = ''
    for (const e of enemies)
      if (e.hp) {
        const delta = tmp.subVectors(e.g.position, center).setY(0)
        const v = Math.abs(delta.dot(forward)),
          u = Math.abs(-delta.x * forward.z + delta.z * forward.x)
        if (id === 1 ? u > 8 || v > 3 : id === 2 ? u > 3.2 || v > 11.4 : delta.length() > 8.1) continue
        msg = hurt(e, [120, 65, 87, 52][id], delta, id === 1 ? 3.6 : 0)
      }
    for (const f of groupFox) if (f.model.position.distanceTo(center) < 11) f.escape = 1.65
    for (const f of stags) if (f.model.position.distanceTo(center) < 11) f.flee = 2.2
    return msg
  }
  function update(t, dt, player, camera, damage, flying) {
    for (const f of stags) {
      const p = f.model.position
      f.model.visible = p.distanceTo(player) < 65
      if (!f.model.visible) continue
      if (p.distanceTo(player) < 3.1) f.flee = 1.32
      f.flee -= dt
      if (f.flee > 0) {
        const a = Math.atan2(p.x - player.x, p.z - player.z)
        const x = p.x + sin(a) * dt * 4.8,
          z = p.z + cos(a) * dt * 4.8
        f.model.rotation.y = a
        if (!land.flooded(x, z)) p.set(x, 0, z)
      }
      p.y = land.height(p.x, p.z)
      const w = clamp(f.flee * 4)
      f.run.weight = w
      f.eat.weight = 1 - w
      f.mixer.update(dt)
    }
    for (const [j, f] of groupFox.entries()) {
      const p = f.model.position,
        d = p.distanceTo(player)
      if (d > 58) {
        p.copy(player)
        p.x += sin(j + t) * 16
        p.z += cos(j + t) * 16
      }
      const alert = d < 2.74 || f.escape > 0
      f.escape -= dt
      const i = alert ? 2 : sin(t * 0.61 + j * 3) > 0.17 ? 1 : 0
      if (i) {
        const a = alert
          ? Math.atan2(p.x - player.x, p.z - player.z)
          : j * 2.42 + t * 0.47 + 0.64 * cos(0.85 * t + j)
        const v = f.model.rotation.y
        f.model.rotation.y += Math.atan2(sin(a - v), cos(a - v)) * Math.min(1, dt * 6)
        const speed = dt * (alert ? 3.6 : 1.02)
        p.x += sin(f.model.rotation.y) * speed
        p.z += cos(f.model.rotation.y) * speed
      }
      p.y = land.height(p.x, p.z)
      f.model.visible = !land.flooded(p.x, p.z)
      f.pose(dt,t,i)
    }
    let active,
      best = 99
    for (const e of enemies) {
      const p = e.g.position,
        j = e.id,
        d = p.distanceTo(player),
        far = e.boss ? 120 : 62
      if (!e.hp) {
        e.respawn -= dt
        e.damage -= dt
        e.g.visible = e.damage > 0
        e.g.scale.setScalar(clamp(e.damage * 2.1))
        if (e.respawn <= 0) restore(e)
        continue
      }
      e.g.scale.setScalar(1)
      e.g.visible = d < far
      if (!e.g.visible) {
        e.windup = 0
        e.mark.base.visible = e.shot.visible = false
        continue
      }
      e.damage = Math.max(0, e.damage - dt)
      e.frozen = Math.max(0, e.frozen - dt)
      e.aggro -= dt
      const horizontal = Math.hypot(p.x - player.x, p.z - player.z)
      const canBite = !flying && Math.abs(player.y - land.height(p.x, p.z)) < 0.73
      if (!e.fly && (!canBite || horizontal > 2.05)) {
        e.windup = 0
        e.bite?.stop()
      }
      const near = e.fly
        ? d < (e.boss ? 32 : 13) || e.aggro > 0
        : !flying && Math.abs(player.y - p.y) < 2.9 && (horizontal < 8.3 || e.aggro > 0)
      if (!e.fly && near && horizontal < 8.3) e.aggro = 3.25
      const range = e.boss ? 29 : e.fly ? 10 : 1.51
      const moving = near && !e.frozen && !e.windup && (e.fly ? d > range * 0.73 : horizontal > 1.04)
      if (near && (d < best || e.boss)) {
        active = e
        best = d
      }
      if (!e.frozen) {
        const dest = moving ? player : e.home
        const delta = tmp.subVectors(dest, p).setY(0)
        if ((moving || !near) && delta.length() > 0.8) {
          if (!moving) {
            delta.x += 0.81 * sin(t + j)
            delta.z += 0.86 * cos(t * 0.73 + j)
          }
          const step = dt * (moving ? (e.boss ? 4.6 : e.fly ? 3.71 : 6.35) : 1.92)
          delta.normalize()
          if (e.fly) p.addScaledVector(delta, step)
          else {
            origin.copy(p)
            origin.y = land.height(p.x, p.z)
            town.move(origin, delta, step)
            p.x = origin.x
            p.z = origin.z
          }
        }
        p.addScaledVector(e.vel, dt)
        e.vel.multiplyScalar(Math.exp(-dt * 4))
        if (!e.windup) e.cooldown -= dt
        if (
          near &&
          (e.fly ? d <= range : canBite && horizontal <= range) &&
          e.cooldown <= 0 &&
          !e.windup &&
          exposed(p, player)
        ) {
          if (e.bite) {
            e.bite.reset().setDuration(0.48).play()
            e.bite.weight = 1
          }
          e.windup = e.boss ? 1.4 : e.fly ? 0.93 : 0.155
          e.aim.copy(player)
          if (!e.fly) e.aim.y = land.height(player.x, player.z)
          e.cooldown = e.boss ? 2 : e.fly ? 2.82 : 0.97
        }
        if (e.windup > 0) {
          e.windup = Math.max(0, e.windup - dt)
          if (e.windup === 0) {
            const connected = e.fly
              ? e.aim.distanceTo(player) < (e.boss ? 4.7 : 2.64) && d < range + 4
              : canBite && Math.hypot(p.x - player.x, p.z - player.z) < 1.86
            if (connected && exposed(p, player)) {
              incoming++
              damage(e.boss ? 26 : e.fly ? 14 : 10, p, e.name)
            }
            e.impact = 0.36
          }
        }
      }
      const floor = land.height(p.x, p.z)
      p.y = floor + e.height + (e.fly ? (e.boss ? 2.16 : 0.73) + sin(t * 1.83 + j) * 0.43 : 0)
      e.shadow.position.y = floor + 0.043 - p.y
      const a = Math.atan2(player.x - p.x, player.z - p.z)
      e.g.rotation.y += Math.atan2(sin(a - e.g.rotation.y), cos(a - e.g.rotation.y)) * clamp(dt * 5)
      const k = moving ? 1 : 0
      const biteMix = e.bite?.isRunning() ? clamp((0.51 - e.bite.time / e.bite.timeScale) / 0.18) : 0
      if (e.bite) e.bite.weight = biteMix
      e.idle.weight = (1 - k) * (1 - biteMix)
      e.run.weight = k * (1 - biteMix)
      if (!e.fly) {
        e.run.timeScale = moving ? 1.25 : 0.62
        e.model.position.z = Math.max(0, 0.32 - Math.abs(e.impact - 0.27) * 1.7) * biteMix
      }
      e.mixer.update(e.frozen ? 0 : dt)
      for (const m of e.mats)
        m.emissive.set(
          e.frozen ? 0x4788ff : e.damage > 0.24 ? 0xbd3625 : m.name.includes('Eye') && e.boss ? 0xff6820 : 0,
        )
      if (e.boss) {
        const flare = e.windup > 0 ? 1 - clamp(e.windup / 1.68) : 0
        corona.rotation.z = t * 0.24
        corona.scale.setScalar(0.9 + flare * 0.25)
        flame.opacity = 0.32 + flare * 0.65
        for (const fire of eyeLights) fire.material.opacity = 0.36 + 0.16 * sin(t * 4) + flare * 0.47
      }
      e.flash.material.opacity = e.damage > 0 ? 0.68 * e.damage : e.windup > 0 ? 0.33 : 0
      e.impact = Math.max(0, e.impact - dt)
      e.mark.base.visible = e.fly && (e.windup > 0 || e.impact > 0)
      if (e.mark.base.visible) {
        e.mark.base.position.copy(e.aim)
        e.mark.base.position.y += 0.09
        e.mark.base.scale.setScalar(e.boss ? 4.7 : e.fly ? 2.64 : 1.82)
        e.mark.fill.scale.setScalar(1 - clamp(e.windup / (e.boss ? 1.4 : 0.93)))
        e.mark.flare.material.opacity = e.impact * 3 + 0.09
      }
      e.shot.visible = e.fly && e.windup > 0 && e.windup < 0.72
      if (e.shot.visible) e.shot.position.lerpVectors(e.aim, p, e.windup / 0.72)
    }
    info.hidden = !active
    if (active) {
      info.querySelector('span').textContent =
        active.name + '  ·  ' + active.hp + ' / ' + active.total + (active.windup ? '　闪避！' : '')
      info.querySelector('em').style.transform = 'scaleX(' + active.hp / active.total + ')'
    }
  }
  function audit(camera) {
    return {
      hits,
      incoming,
      bossHP: boss.hp,
      boss: boss.g.position.clone().project(camera).toArray(),
      bossAt: boss.g.position.toArray(),
      bossTimer: boss.windup,
      defeated,
      enemy: enemies[0].g.position.clone().project(camera).toArray(),
      hp: enemies[0].hp,
      wolf: enemies[0].g.position.toArray(),
      bite: enemies[0].windup,
    }
  }
  return {
    reset,
    update,
    strike,
    pick,
    audit,
    hit,
    enemies,
    get victory() {
      return !boss.hp
    },
  }
}
