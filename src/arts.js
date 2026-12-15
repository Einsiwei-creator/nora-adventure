import * as T from 'three'
import { V, group, mesh, surface, glow, pi, tau, clamp, sin, cos, rng } from './util'
import { palette } from './elements'
function shine(color, opacity = 1) {
  return new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
  })
}
export function arts(scene) {
  const random = rng(3241)
  const effects = Array.from({ length: 6 }, () => {
    const g = group(scene),
      run = group(g),
      hit = group(g)
    const mat = shine(0xffffff),
      hot = shine(0xfffdf3)
    const halo = glow(run, 'white', 1.25)
    const plume = mesh(run, new T.OctahedronGeometry(0.12), hot)
    plume.scale.set(0.64, 0.64, 4)
    const trail = mesh(run, new T.CylinderGeometry(0.018, 0.005, 1, 7), mat, 0, 0, 0.55)
    trail.rotation.x = pi / 2
    const flash = glow(hit, 'white', 1.9)
    const shock = mesh(hit, new T.RingGeometry(0.956, 1, 56), mat)
    const shards = mesh(hit, new T.OctahedronGeometry(0.1), hot)
    const scatter = new T.InstancedMesh(shards.geometry, hot, 28)
    hit.add(scatter)
    g.visible = false
    g.traverse((o) => {
      o.castShadow = false
      o.receiveShadow = false
    })
    return {
      g,
      run,
      hit,
      mat,
      hot,
      halo,
      flash,
      shock,
      scatter,
      trail,
      plume,
      start: new V(),
      end: new V(),
      time: 0,
      duration: 0,
      level: 0,
      impact: false,
      apply: () => {},
    }
  })
  let next = 0
  const dummy = new T.Object3D()
  const dirs = Array.from({ length: 28 }, () =>
    new V(random() - 0.5, random() - 0.4, random() - 0.5).normalize().multiplyScalar(0.38 + random()),
  )
  function shoot(start, end, id, level, apply) {
    const x = effects[next++ % effects.length]
    if (x.g.visible && !x.impact) x.apply()
    x.time = 0
    x.level = level
    x.impact = false
    x.apply = apply
    x.start.copy(start)
    x.end.copy(end)
    x.duration = clamp(start.distanceTo(end) / (level === 2 ? 128 : 90), 0.065, 0.36)
    x.g.visible = x.run.visible = true
    x.hit.visible = false
    const col = palette[id]
    x.mat.color.set(col)
    x.halo.material.color.set(col)
    x.flash.material.color.set(col)
    x.run.position.copy(start)
    x.run.lookAt(start.clone().multiplyScalar(2).sub(end))
    x.hit.position.copy(end)
    x.hit.position.y += 0.11
    x.shock.rotation.x = -pi * 0.5
    x.scatter.count = [10, 18, 28][level]
  }
  const wind = group(scene)
  const airMat = shine(0x9ff8ff)
  const arcs = group(wind)
  for (let i = 0; i < 4; i++) {
    const a = mesh(arcs, new T.RingGeometry(0.972, 1, 48, 1, i * 1.57, 1.19), airMat)
    a.rotation.x = -pi * 0.5
    a.position.y = 0.1 * (i % 2)
  }
  const stream = group(wind)
  for (let j = 0; j < 5; j++) {
    mesh(
      stream,
      surface(24, 1, (u, v) => [
        (j - 2) * (0.048 + 0.24 * u) + sin(u * 5 + j) * 0.052,
        0.05 * sin(u * 5 + j) + v * 0.066 * (1 - u),
        -0.13 - u * (2.1 + j * 0.39),
      ]),
      airMat,
    )
  }
  const dust = new T.BufferGeometry()
  const buf = new T.Float32BufferAttribute(new Float32Array(108), 3)
  dust.setAttribute('position', buf)
  const particles = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xfef8d7,
      size: 0.035,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  particles.frustumCulled = false
  wind.add(particles)
  wind.traverse((o) => (o.castShadow = false))
  function update(t, dt, root, flight, walk) {
    wind.visible = flight > 0.04 && root.visible
    if (wind.visible) {
      wind.position.copy(root.position)
      wind.rotation.y = root.rotation.y
      wind.scale.setScalar(flight)
      arcs.rotation.y = -t * 5
      arcs.scale.setScalar(0.65 + 0.085 * sin(t * 5.3))
      airMat.color.set(0xb6f7e2)
      airMat.opacity = 0.44 + 0.21 * sin(t * 3)
      stream.scale.z = 0.16 + walk
      for (let i = 0; i < 36; i++) {
        const u = (i * 0.618 + t * 0.76) % 1,
          a = i * 2.4 + t * 3.65
        buf.setXYZ(i, cos(a) * (0.37 + 0.44 * u), u * 0.51, sin(a) * 0.58 - u * walk * 2.9)
      }
      buf.needsUpdate = true
    }
    for (const x of effects)
      if (x.g.visible) {
        x.time += dt
        const k = clamp(x.time / x.duration),
          p = clamp((x.time - x.duration) / (0.29 + 0.16 * x.level))
        const size = [0.9, 1.65, 3.55][x.level]
        x.run.position.lerpVectors(x.start, x.end, k)
        x.run.scale.setScalar(size * (0.6 + 0.48 * k))
        x.mat.opacity = x.hot.opacity = 1 - p
        x.halo.scale.setScalar(1.35)
        if (k >= 1 && !x.impact) {
          x.impact = true
          x.apply()
          x.hit.visible = true
          x.run.visible = false
        }
        if (x.impact) {
          x.shock.scale.setScalar(0.08 + (1 - (1 - p) ** 3) * size * 1.3)
          x.flash.scale.setScalar(3.1 * size * (1 - p) ** 3)
          for (let i = 0; i < x.scatter.count; i++) {
            dummy.position.copy(dirs[i]).multiplyScalar(size * (1 - (1 - p) ** 2))
            dummy.position.y -= p * p * size * 0.4
            dummy.scale.set(0.19, 0.19, 1.7).multiplyScalar((1 - p) * size)
            dummy.quaternion.setFromUnitVectors(new V(0, 0, 1), dirs[i].clone().normalize())
            dummy.updateMatrix()
            x.scatter.setMatrixAt(i, dummy.matrix)
          }
          x.scatter.instanceMatrix.needsUpdate = true
        }
        if (p === 1) x.g.visible = false
      }
  }
  return {
    update,
    shoot,
    reset() {
      for (const x of effects) x.g.visible = false
      wind.visible = false
    },
  }
}
