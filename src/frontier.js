import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { step, lowDetailGrid } from './land'
import { sin, cos, tau, pi, V, C, instances, put, rng, group, clamp, smooth } from './util'

// World-space lattice. Both adjoining tiles sample the same vertices, including
// spells that straddle an edge. Only the changed samples survive tile eviction.
const width = 32,
  n = 72

export function frontiers(scene, world, land, kit, crown) {
  const tiles = new Map()
  const roofMat = kit.roof.material,
    wallMat = kit.stone.material
  const groundMat = land.ground.material
  const round = new T.CylinderGeometry(0.96, 1, 1, 14),
    box = new T.BoxGeometry(),
    spire = new T.ConeGeometry(1, 1, 14)
  const color = new C(),
    shade = new C(),
    light = new C(),
    sky = new C()
  const crownGeo = crown.geometry
  const pooled = new T.Group()
  function tile(i, j) {
    const g = group(pooled),
      colliders = []
    const add = (d) => colliders.push(world.createCollider(d))
    const X = i * width,
      Z = j * width
    const random = rng((Math.imul(i, 417377) ^ Math.imul(j, 1831243)) + 931872)
    const geo = new T.PlaneGeometry(width, width, n, n).rotateX(-pi / 2)
    const plane = new T.Mesh(geo, groundMat)
    const colors = new T.BufferAttribute(new Float32Array((n + 1) ** 2 * 3), 3)
    const heights = new Float32Array((n + 1) ** 2)
    plane.receiveShadow = true
    g.add(plane)
    const marks = [new C(0x3e2534), new C(0xb4eaff), new C(0x503863), new C(0x78ca67)]
    const soil = new C('#e4b582')
    const road = (x, z) => Math.abs(x - 4.7 * sin(z * 0.089) - 1.6 * cos(0.14 * z) - Math.round(x / 63) * 63)
    function tint(x, z) {
      const w = sin(x * 0.038 + z * 0.049) + cos(z * 0.034)
      shade.set(w < -0.41 ? 0x57784f : w > 0.81 ? 0xae7054 : 0x868749)
      light.set(w < -0.41 ? 0xbed971 : w > 0.81 ? 0xf8bd70 : 0xded16d)
      color
        .copy(shade)
        .lerp(light, 0.47 + sin(x * 0.72 + z * 0.46) * 0.13 + 0.17 * cos(z * 0.55) + 0.11 * sin(3 * x + z))
      color.lerp(soil, 1 - smooth(0.72, 1.64, road(x, z)))
    }
    for (let u = 0; u <= n; u++)
      for (let v = 0; v <= n; v++) {
        const a = i * n + u,
          b = j * n + v,
          x = a * step,
          z = b * step,
          k = v * (n + 1) + u
        const h = land.sample(a, b),
          mark = land.outside(a, b)
        heights[u * (n + 1) + v] = h
        geo.attributes.position.setXYZ(k, x, h, z)
        tint(x, z)
        if (mark) color.lerp(marks[mark.id], smooth(0, 0.34, mark.w))
        colors.setXYZ(k, color.r, color.g, color.b)
      }
    geo.setAttribute('color', colors)
    geo.computeVertexNormals()
    if (land.software) lowDetailGrid(geo, n)
    add(
      R.ColliderDesc.heightfield(n, n, heights, { x: width, y: 1, z: width }).setTranslation(
        X + 16,
        0,
        Z + 16,
      ),
    )
    const batch = (geom, mat, max, casts = true) => {
      const m = instances(g, geom, mat, max, casts)
      m.frustumCulled = true
      return m
    }
    const stalks = batch(land.blades.geometry, land.blades.material, 4800, false)
    const petals = batch(land.flowers.geometry, land.flowers.material, 1500, false)
    for (let k = 0; k < 4200; k++) {
      const x = X + random() * width,
        z = Z + random() * width,
        q = random(),
        v = random(),
        w = random(),
        r = random()
      if (land.software && k % 6 !== 0) continue
      const flag = land.outside(Math.round(x / step), Math.round(z / step))
      if ((flag && flag.w > 0.09 && flag.id !== 3) || (road(x, z) < 0.91 + 0.46 * v && flag?.id !== 3))
        continue
      let h = land.height(x, z)
      tint(x, z)
      put(stalks, x, h - 0.041, z, 0.09 + q * 0.061, 0.15 + 0.27 * v, 0.13, color, 0, r * tau)
      if ((w < 0.08 || (flag?.id === 3 && w < 0.59)) && petals.count < 1500)
        put(
          petals,
          x,
          h + 0.16 + v * 0.23,
          z,
          0.156,
          0.156,
          1,
          [0xffe5cf, 0xffbe3b, 0xff8773, 0xffbaca][k % 4],
          -0.74,
          r * 2 - 1,
          q * tau,
        )
    }
    const trunks = batch(kit.trunks.geometry, kit.trunks.material, 110),
      crowns = batch(crownGeo, crown.material, 260)
    crowns.receiveShadow = false
    const village = random() < 0.4 || (i === 1 && j === -3)
    const count = 8 + Math.floor(random() * 10)
    for (let q = 0; q < count; q++) {
      let x = X + 1 + random() * 30,
        z = Z + 1 + random() * 30,
        h = 3.4 + random() * 6.8,
        seed = random()
      const mark = land.outside(Math.round(x / step), Math.round(z / step))
      if (road(x, z) < 2 || (village && Math.hypot(x - X - 16, z - Z - 16) < 8) || (mark && mark.w > 0.21))
        continue
      const y = land.height(x, z) - 0.13
      add(R.ColliderDesc.cylinder(h * 0.279, h * 0.026).setTranslation(x, y + h * 0.28, z))
      put(trunks, x, y + h * 0.312, z, h * 0.034, h * 0.64, h * 0.034, 0x804a47)
      const hue = sky.set(seed < 0.28 ? 0xfba5be : seed < 0.69 ? 0xffefdb : 0xffd889)
      for (let k = 0; k < 4; k++) {
        let a = k * 2.4 + seed * 3,
          d = k === 3 ? 0 : h * 0.19,
          H = y + h * (0.589 + 0.097 * k)
        if (k < 3) {
          const dx = d * sin(a),
            dz = d * cos(a),
            dy = h * 0.34
          const e = new T.Euler().setFromQuaternion(
            new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), new V(dx, dy, dz).normalize()),
          )
          put(
            trunks,
            x + 0.5 * dx,
            H - 0.17 * h,
            z + 0.5 * dz,
            h * 0.016,
            h * 0.41,
            h * 0.016,
            0x864e42,
            e.x,
            e.y,
            e.z,
          )
        }
        for (let m = 0; m < 3; m++)
          put(
            crowns,
            x + d * sin(a),
            H,
            z + d * cos(a),
            h * 0.59,
            h * 0.36,
            h * 0.57,
            hue,
            m === 2 ? 1.21 : 0.1,
            m === 1 ? pi / 2 : 0,
            0.12 * sin(a),
          )
      }
    }
    if (village) {
      const tower = batch(round, wallMat, 9),
        roofs = batch(spire, kit.cones.material, 9)
      const window = batch(box, kit.windows.material, 160)
      const trim = batch(round, kit.timber.material, 38)
      const roof = batch(box, roofMat, 20)
      const walls = batch(box, kit.plaster.material, 8)
      const town = i === 1 && j === -3
      for (let k = 0; k < (town ? 7 : 3); k++) {
        const a = k * 2.4,
          r = k ? 4.5 + 1.1 * k : 0
        const x = X + 16 + sin(a) * r,
          z = Z + 16 + cos(a) * r,
          y = land.height(x, z) - 1.12
        const radius = k === 0 ? 2.27 : 1.52,
          h = (k === 0 ? 11 : 6) + random() * 3 + (town ? 4 : 0)
        const mark = land.outside(Math.round(x / step), Math.round(z / step))
        if ((mark && mark.w > 0.1) || road(x, z) < 2) continue
        if (k === 0 || town) {
          put(tower, x, y + h * 0.5, z, radius, h, radius, 0xffeacb)
          add(R.ColliderDesc.cylinder(h * 0.5, radius).setTranslation(x, y + h * 0.5, z))
          for (let level of [1.7, h - 0.34, h - 0.86, h - 3.4])
            put(trim, x, y + level, z, radius * 1.08, 0.26, radius * 1.08, 0xdb9c68)
          put(roofs, x, y + h + radius * 1.65, z, radius * 1.32, 3.53 * radius, radius * 1.32, 0x807aaa)
          for (let u = 0; u < 8; u++)
            for (let l = 0; l < 2; l++) {
              let angle = (u * pi) / 4
              put(
                window,
                x + radius * sin(angle),
                y + h - 2 - l * 2.94,
                z + radius * cos(angle),
                0.49,
                1.3,
                0.107,
                0xffdd93,
                0,
                angle,
              )
            }
        } else {
          put(walls, x, y + 2, z, 4.23, 4, 3.86, 0xffd5aa)
          add(R.ColliderDesc.cuboid(2.11, 2, 1.93).setTranslation(x, y + 2, z))
          for (let s of [-1, 1]) {
            put(roof, x + s * 1.17, y + 4.6, z, 3.1, 0.26, 4.77, 0xbb563c, 0, 0, -s * 0.61)
            for (let q of [-1, 1])
              put(window, x + s * 1.15, y + 2.64, z + q * 1.95, 0.71, 0.99, 0.1, 0xffecaa)
          }
        }
      }
    }
    scene.add(g)
    return {
      i,
      j,
      lod(near) {
        stalks.visible = petals.visible = near
        trunks.castShadow = crowns.castShadow = near
      },
      dispose() {
        for (const c of colliders) world.removeCollider(c, false)
        scene.remove(g)
        geo.dispose()
        g.children.forEach((m) => {
          if (m instanceof T.InstancedMesh) m.dispose()
        })
      },
    }
  }
  let lastX = Infinity,
    lastZ = Infinity,
    revision = 0,
    pending = false
  function stream(pos) {
    const cx = Math.round(pos.x / 32),
      cz = Math.round(pos.z / 32)
    const changed = revision !== land.bounds.revision
    if (!pending && !changed && lastX === cx && lastZ === cz) return
    let allowance =
      changed || !isFinite(lastX) || Math.abs(lastX - cx) > 1 || Math.abs(lastZ - cz) > 1 ? 36 : 1
    pending = false
    lastX = cx
    lastZ = cz
    revision = land.bounds.revision
    let touch = false
    for (const [key, area] of tiles) {
      const { i, j } = area
      if (
        i < cx - 3 ||
        i >= cx + 3 ||
        j < cz - 3 ||
        j >= cz + 3 ||
        (changed &&
          (!Number.isFinite(land.bounds.x) ||
            (Math.abs(land.bounds.x - 32 * i - 16) <= 29 && Math.abs(land.bounds.z - 32 * j - 16) <= 29)))
      ) {
        area.dispose()
        tiles.delete(key)
        touch = true
      }
    }
    for (let i = cx - 3; i < cx + 3; i++)
      for (let j = cz - 3; j < cz + 3; j++) {
        if (i >= -2 && i < 2 && j >= -2 && j < 2) continue
        const key = i + ',' + j
        if (!tiles.has(key)) {
          if (allowance-- <= 0) {
            pending = true
            continue
          }
          tiles.set(key, tile(i, j))
          touch = true
        }
      }
    for (const area of tiles.values())
      area.lod(Math.hypot(area.i * 32 + 16 - pos.x, area.j * 32 + 16 - pos.z) < 65)
    if (touch) world.step()
  }
  return {
    stream,
    get count() {
      return tiles.size
    },
  }
}
