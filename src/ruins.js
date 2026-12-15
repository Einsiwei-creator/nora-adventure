import * as T from 'three'
import { frontiers } from './frontier'

import R from '@dimforge/rapier3d-compat'
import { boughs, finishes } from './autumn'
import { N, S, houses } from './land'
import { V, C, clamp, pi, tau, sin, cos, rng, put, instances, abs, max, min } from './util'

export function village(scene, land, props) {
  const world = new R.World({ x: 0, y: -16, z: 0 })
  world.timestep = 1 / 50
  world.numSolverIterations = 3
  let floor
  function earth() {
    if (floor) world.removeCollider(floor, false)
    floor = world.createCollider(
      R.ColliderDesc.heightfield(N, N, land.heights.slice(), { x: S, y: 1, z: S }).setFriction(0.88),
    )
  }
  earth()
  const blocks = [],
    moving = new Set()
  const rand = rng(8325),
    lit = new T.MeshStandardMaterial({ flatShading: true, roughness: 0.87 })
  const cubes = instances(scene, new T.BoxGeometry(), lit, 3400)
  const art = finishes(scene, land.software),
    { cones, trunks } = art,
    leaves = boughs(scene, land.software)
  const stones = instances(scene, new T.DodecahedronGeometry(1, 0), lit, 600)
  const timber = 0x83554e,
    gold = 0xffc554
  const quartz = () => new C([0xe3d3cb, 0xf6ebdd, 0xeadfdc, 0xe6d7cd, 0xf1e6dd][Math.floor(rand() * 5)])
  function finish(m, c) {
    if (m !== cubes) return m
    if (c instanceof C || c === 0xc59e76 || c === 0xc99269) return art.stone
    if (c === 0xb74128 || c === 0xd15232) return art.roof
    if (c === timber || c === 0x743926 || c === 0xb67142 || c === 0xd48c51) return art.timber
    if (c === 0xffe4b1 || c === 0xe8ba88 || c === 0xf2c794) return art.plaster
    return m
  }
  function piece(x, y, z, w, h, d, c, support = [], ry = 0, rz = 0, m = cubes, rx = 0) {
    m = finish(m, c)
    let i = m.count
    put(m, x, y, z, w, h, d, c, rx, ry, rz)
    const p = new V(x, y, z),
      q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz))
    const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(q))
    const shape =
      m === cones
        ? R.ColliderDesc.cone(h * 0.49, w * 0.94)
        : m === trunks
          ? R.ColliderDesc.cylinder(h * 0.494, w * 0.86)
          : R.ColliderDesc.cuboid(w * 0.49, h * 0.49, d * 0.49)
    world.createCollider(shape.setFriction(0.86).setRestitution(0.1), b)
    const item = {
      p,
      q,
      scale: new V(w, h, d),
      b,
      mesh: m,
      i,
      alive: true,
      base: land.height(x, z),
      support,
    }
    blocks.push(item)
    return item
  }
  // Submeshes share one physical body with their parent.
  function attach(item, m, x, y, z, w, h, d, c, ry = 0, rz = 0, rx = 0) {
    m = finish(m, c)
    let i = m.count
    put(m, x, y, z, w, h, d, c, rx, ry, rz)
    const matrix = new T.Matrix4()
    m.getMatrixAt(i, matrix)
    const inv = new T.Matrix4().compose(item.p, item.q, new V(1, 1, 1)).invert()
    ;(item.parts ??= []).push({ mesh: m, i, m: matrix.premultiply(inv) })
  }
  function pendant(b, x, y, z, size) {
    attach(b, cubes, x, y + 0.7 * size, z, 0.05 * size, 1.8 * size, 0.05 * size, timber)
    attach(b, stones, x, y + 1.58 * size, z, 0.093 * size, 0.16 * size, 0.093 * size, gold)
    for (let i = 0; i < 8; i++)
      attach(
        b,
        cubes,
        x + (0.08 + 0.15 * i) * size,
        y + (1.18 + sin(i * 0.72) * 0.06) * size,
        z,
        0.16 * size,
        (0.54 - 0.052 * i) * size,
        0.04 * size,
        0xe73143,
        0,
        i * 0.02,
      )
  }
  function turret(x, z, r, H, roof = true) {
    const y = land.height(x, z) - 0.26,
      layers = Math.ceil(H / 0.77),
      h = H / layers,
      count = r > 1.65 ? 12 : 8
    let row = []
    for (let j = 0; j < layers; j++) {
      let next = []
      for (let i = 0; i < count; i++) {
        let a = (tau * (i + (j % 2) * 0.5)) / count
        let ledge = j === 0 || j === layers - 1 || j === layers - 3 || j === 4
        let thick = ledge ? 0.65 : 0.45
        let down = row.length ? [row[i], row[(i + count + (j % 2 ? 1 : -1)) % count]] : []
        let Y = y + (j + 0.5) * h
        const b = piece(
          x + r * sin(a),
          Y,
          z + r * cos(a),
          2 * (r + 0.147) * Math.tan(pi / count),
          h - 0.015,
          thick,
          ledge ? 0xc59e76 : quartz(),
          down,
          a,
        )
        next.push(b)
        if ((j === layers - 5 || j === 3 || j === 7) && i % 2 === 0) {
          const trim = (d, s, w, h, c) =>
            attach(b, cubes, x + (r + d) * sin(a), Y + s, z + (r + d) * cos(a), w, h, 0.064, c, a)
          trim(0.25, 0, 0.34, 0.9, 0x433945)
          attach(
            b,
            art.windows,
            x + (r + 0.29) * sin(a),
            Y,
            z + (r + 0.29) * cos(a),
            0.282,
            0.8,
            0.085,
            0xffffff,
            a,
          )
          trim(0.333, -0.45, 0.58, 0.14, 0xc98b56)
          trim(0.333, 0.42, 0.54, 0.12, 0xc98b56)
        }
        if (j === layers - 2 && i % 3 === 0) {
          const pos = (d, y, w, h, c, rz = 0) =>
            attach(b, cubes, x + (r + d) * sin(a), y, z + (r + d) * cos(a), w, h, 0.056, c, a, rz)
          attach(
            b,
            art.flags,
            x + (r + 0.38) * sin(a),
            Y - 0.515,
            z + (r + 0.38) * cos(a),
            0.72,
            1.76,
            0.058,
            0xffffff,
            a,
          )
          pos(0.426, Y + 0.26, 0.74, 0.082, gold)
        }
      }
      row = next
    }
    if (roof) {
      let top = y + H
      const b = piece(x, top + r * 1.21, z, r * 1.42, r * 2.48, r * 1.42, 0x5e6998, row, 0, 0, cones)
      for (let j = 0; j < 3; j++)
        attach(
          b,
          cones,
          x,
          top + r * (1.26 + 0.312 * j),
          z,
          r * (1.39 - 0.332 * j),
          r * (2.4 - 0.59 * j),
          r * (1.39 - 0.332 * j),
          j === 2 ? 0x9099cb : 0x727dac,
        )
      attach(b, trunks, x, top, z, r * 1.44, 0.18, r * 1.44, gold)
      pendant(b, x, top + 2.38 * r, z, 0.68 * r)
    } else
      row.forEach((b, i) =>
        piece(
          b.p.x,
          y + H + 0.34,
          b.p.z,
          r * 0.47,
          0.696,
          0.51,
          quartz(),
          [b],
          b.b.rotation().y ? 2 * Math.atan2(b.q.y, b.q.w) : 0,
        ),
      )
  }
  function rampart(x, z, n, base) {
    let prev = []
    for (let j = 0; j < 6; j++) {
      let row = []
      for (let i = 0; i < n; i++) {
        if (j === 5 && i % 2 === 1) continue
        let gate = n === 9 && j < 4 && abs(i - 4) < (j === 3 ? 1 : 2)
        if (gate) continue
        let under = [prev[i], prev[i - 1], prev[i + 1]].filter(Boolean)
        let b = piece(
          x + i * 0.91,
          base + j * 0.66 + 0.33,
          z,
          0.906,
          0.652,
          1.06,
          j === 4 ? 0xc99269 : quartz(),
          under,
        )
        row[i] = b
        if (j === 4) attach(b, cubes, b.p.x, base + 3.16, z, 0.93, 0.115, 1.18, 0x765040)
        if (j === 3 && (i === 3 || i === 5))
          attach(
            b,
            cubes,
            b.p.x,
            base + 2.03,
            z + 0.012,
            0.587,
            0.597,
            1.03,
            0xc58c66,
            0,
            i === 3 ? pi / 4 : -pi / 4,
          )
      }
      prev = row
    }
  }
  turret(0.5, -15, 2.12, 10.3)
  turret(-3.72, -13, 1.27, 7.6)
  turret(4, -16.21, 1.16, 8.48)
  turret(-3.82, -8.94, 1.42, 5.77, false)
  turret(6.12, -8.94, 1.42, 6.48)
  rampart(-2.46, -9, 9, -0.22)
  const rooms = []
  function lodge(x, z, mill = false) {
    let y = land.height(x, z) - 0.32,
      w = mill ? 3.53 : 4.86,
      h = mill ? 5.96 : 3.46
    let posts = []
    for (const s of [-1, 1])
      for (const k of [-1, 1])
        posts.push(piece(x + s * w * 0.48, y + h * 0.5, z + k * 1.83, 0.23, h, 0.23, timber))
    for (let j = 0; j < (mill ? 4 : 2); j++)
      for (const s of [-1, 1]) {
        let Y = y + ((j + 0.5) * h) / (mill ? 4 : 2)
        for (let i = 0; i < 3; i++) {
          let X = x + (i - 1) * w * 0.305,
            Z = z + s * 1.83
          if (!mill && s === 1 && i === 1) {
            if (j === 1) piece(X, y + 2.98, Z, w * 0.304, 0.94, 0.21, 0xffe4b1, posts)
            continue
          }
          let b = piece(X, Y, Z, w * 0.304, h / (mill ? 4 : 2) - 0.03, 0.179, 0xffe4b1, [
            posts[i === 2 ? 3 : 1],
            posts[i === 0 ? 0 : 2],
          ])
          attach(b, cubes, X, Y + (mill ? 0.707 : 0.828), Z, w * 0.32, 0.126, 0.24, timber)
          if (i !== 2) attach(b, cubes, X + w * 0.1525, Y, Z, 0.093, mill ? 1.48 : 1.71, 0.256, timber)
          if (i === 1 && !j) {
            attach(b, cubes, X, Y, Z + s * 0.11, 0.871, 1.87, 0.11, 0x743926)
          } else if (!mill || i === 1) {
            attach(b, cubes, X, Y, Z + s * 0.11, 0.619, 0.87, 0.09, timber)
            attach(b, art.windows, X, Y, Z + s * 0.16, 0.56, 0.8, 0.061, 0xffffff)
            attach(b, cubes, X, Y - 0.46, Z + s * 0.16, 0.85, 0.076, 0.33, timber)
            for (let k of [-1, 1])
              attach(b, cubes, X + k * 0.413, Y, Z + s * 0.124, 0.15, 0.835, 0.052, timber)
          }
        }
        const side = piece(x + s * w * 0.48, Y, z, 0.192, h / (mill ? 4 : 2) - 0.03, 3.47, 0xffe4b1, posts)
        for (let k of [-1, 1]) {
          attach(side, art.windows, x + s * (w * 0.48 + 0.115), Y, z + k * 0.9, 0.064, 0.85, 0.51, 0xffffff)
          attach(side, cubes, x + s * w * 0.48, Y + 0.74, z + 0.81 * k, 0.23, 0.12, 1.87, timber)
          attach(side, cubes, x + s * w * 0.48, Y, z + k * 0.11, 0.26, 1.57, 0.12, timber, 0, 0, k * 0.73)
        }
      }
    let roof = []
    for (let s of [-1, 1])
      for (let k = 0; k < 7; k++) {
        const b = piece(
          x + s * w * 0.282,
          y + h + 0.65,
          z + (k - 3) * 0.68,
          w * 0.69,
          0.214,
          0.67,
          k % 2 ? 0xb74128 : 0xd15232,
          posts,
          0,
          -s * 0.62,
        )
        attach(b, cubes, b.p.x, b.p.y - 0.14, b.p.z, w * 0.72, 0.138, 0.153, timber, 0, -s * 0.62)
        roof.push(b)
      }
    let ridge = piece(x, y + h + 1.55, z, 0.28, 0.385, 4.81, 0x822c22, roof)
    for (let k of [-1, 1]) attach(ridge, cubes, x, y + h + 0.45, z + k * 1.83, w * 0.57, 1, 0.2, timber)
    for (let s of [-1, 1])
      for (let j = 0; j < 6; j++) {
        let a = j * 0.23 + 0.14
        attach(ridge, cubes, x, y + h + a, z + 1.814 * s, w * (0.97 - j * 0.15), 0.239, 0.176, 0xf2c794)
        if (j % 2 === 0)
          attach(ridge, cubes, x + (j - 2) * 0.21, y + h + 0.36, z + 1.939 * s, 0.109, 1.17, 0.139, timber)
      }
    if (!mill) {
      rooms.push({ x, z, y: y + 0.32, roof: ridge })
      piece(x + 1.61, y + h + 1.31, z - 0.92, 0.47, 2, 0.47, quartz(), roof)
      return
    }
    let Y = y + h - 0.34
    const hub = piece(x, Y, z + 2.38, 0.6, 0.6, 0.69, 0xc8863d, posts)
    for (let i = 0; i < 4; i++) {
      const a = i * pi * 0.5 + 0.61
      attach(hub, cubes, x + 2.1 * sin(a), Y + 2.1 * cos(a), z + 2.8, 0.139, 4.39, 0.127, timber, 0, -a)
      for (let j = 0; j < 6; j++)
        attach(
          hub,
          cubes,
          x + (1.3 + j * 0.51) * sin(a) + 0.42 * cos(a),
          Y + (1.3 + j * 0.51) * cos(a) - 0.42 * sin(a),
          z + 2.8,
          0.734,
          0.481,
          0.068,
          0xffefc8,
          0,
          -a,
        )
    }
    return hub
  }
  const mill = lodge(-15, -5.4, true)
  for (const [x, z] of houses) lodge(x, z)
  turret(23, 29, 1.72, 8.7, false)
  const forestRand = rng(2678)
  function tree(x, z, h, slim, hue) {
    let y = land.height(x, z) - 0.17
    if (y < -0.98) return
    let r = h * 0.032
    const bark = 0x764145
    const stump = piece(x, y + h * 0.093, z, r * 1.28, h * 0.186, r * 1.28, bark, [], 0, 0, trunks)
    const b = piece(x, y + h * 0.387, z, r * 0.93, h * 0.41, r * 0.93, bark, [stump], 0, 0, trunks)
    b.tree = true
    const color = new C([0xffb0ba, 0xfff3b6, 0xfff188, 0xe886af][hue])
    const scale = slim ? 0.73 : 1
    function branch(start, end, width) {
      let v = new V().subVectors(end, start),
        length = v.length()
      let e = new T.Euler().setFromQuaternion(
        new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), v.normalize()),
      )
      let mid = new V().lerpVectors(start, end, 0.5)
      attach(b, trunks, mid.x, mid.y, mid.z, width, length * 1.08, width, bark, e.y, e.z, e.x)
    }
    for (let i = 0; i < 8; i++) {
      let a = i * 2.4 + forestRand() * 1.5,
        d = h * (0.32 - i * 0.036) * scale
      let base = new V(x, y + h * (0.265 + 0.04 * i), z),
        end = new V(x + d * sin(a), y + h * (0.574 + 0.057 * i + 0.067 * forestRand()), z + d * cos(a))
      let joint = new V().lerpVectors(base, end, 0.54)
      joint.x += 0.048 * h * cos(a)
      joint.z -= 0.048 * h * sin(a)
      if (land.software) branch(base, end, r * 0.45)
      else {
        branch(base, joint, r * 0.53)
        branch(joint, end, r * 0.34)
      }
      let w = h * (0.373 + forestRand() * 0.23) * scale
      if (i < 6 && !land.software)
        branch(
          joint,
          new V().copy(end).add(new V(0.112 * h * cos(a), -0.094 * h, -0.112 * h * sin(a))),
          r * 0.23,
        )
      for (let j = 0; j < 3; j++) {
        let angle = j === 2 ? 0 : j * pi * 0.5 + forestRand() * 0.36
        let col = color.clone().multiplyScalar(0.64 + i * 0.089 + forestRand() * 0.18)
        attach(
          b,
          leaves[(i + j) % 2],
          end.x,
          end.y + (j - 1) * 0.034 * h,
          end.z,
          w,
          w * (j === 2 ? 0.83 : 0.59),
          w,
          col,
          angle,
          (forestRand() - 0.5) * 0.46,
          j === 2 ? pi * 0.42 : (forestRand() - 0.5) * 0.62,
        )
      }
    }
  }
  tree(-5.67, 16.5, 8.68, false, 0)
  tree(8.94, 16.33, 9.38, false, 1)
  for (let [x, z, h] of [
    [-11.25, 11.6, 4.62],
    [-10.2, 11, 4.1],
    [-9.2, 3, 4.1],
    [10.2, 10, 5.42],
    [13.9, 11, 4.45],
    [8.9, -2.93, 3.54],
    [-6.5, -6, 4.52],
    [-12, 16, 5],
    [8.24, 22.5, 4.24],
    [1, 27, 5],
  ])
    tree(x, z, h, false, rand() > 0.68 ? 1 : 0)
  for (let i = 0; i < 327; i++) {
    const a = rand() * tau,
      r = 18 + 32 * rand(),
      x = sin(a) * r,
      z = cos(a) * r
    if (
      Math.hypot(x + 23, z + 31) < 11 ||
      houses.some(([hx, hz]) => abs(x - hx) < 3.6 && abs(z - hz) < 4.6) ||
      (z > 0 && z < 24 && abs(x) < 16) ||
      (z < -7 && z > -24 && abs(x) < 20) ||
      (z < 38 && z > 21 && abs(x + 8) < 4) ||
      (abs(x - 23) < 4 && abs(z - 29) < 4)
    )
      continue
    tree(x, z, 2.4 + rand() * 6.26, rand() > 0.36, Math.floor(rand() * 4))
  }
  for (let i = 0; i < 136; i++) {
    let x = rand() * 74 - 37,
      z = rand() * 68 - 34,
      r = 0.15 + 0.53 * rand()
    if (houses.some(([hx, hz]) => abs(x - hx) < 3.4 && abs(z - hz) < 4.8)) continue
    if (abs(x) < 6 && z < 23 && z > -19) continue
    piece(
      x,
      land.height(x, z),
      z,
      r,
      r * 0.784,
      r * 0.81,
      rand() > 0.5 ? 0x91857c : 0x74736e,
      [],
      rand() * pi,
      0,
      stones,
    )
  }
  // A landing stage by the western edge of the lake
  const footings = []
  for (const i of [0, 2, 4])
    for (const j of [-1, 1]) {
      let x = 8.42 + i * 1.82,
        z = 3.3 + j * 1.12,
        h = land.height(x, z)
      footings.push(
        piece(x, (h + 0.11) * 0.5, z, 0.112, Math.max(0.5, 0.46 - h), 0.11, 0x89442c, [], 0, 0, trunks),
      )
    }
  for (let i = 0; i < 19; i++) {
    piece(
      8.36 + i * 0.41,
      -0.406,
      3.3,
      0.396,
      0.187,
      2.12,
      i % 2 ? 0xd48c51 : 0xb67142,
      footings.slice(i < 5 ? 0 : i < 14 ? 2 : 4, i < 5 ? 2 : i < 14 ? 4 : 6),
    )
  }
  // Fine details remain attached when their parent falls.
  for (let [x, z, side] of [
    [5.87, 13.52, -1],
    [-1.64, 7.63, 1],
    [4.74, -2.73, -1],
    [-2.14, -6.9, 1],
    [9.3, 4.56, -1],
    [-9, 1.72, 1],
    [5.94, 25.7, -1],
  ]) {
    const y = land.height(x, z)
    const post = piece(x, y + 1.363, z, 0.17, 2.92, 0.17, timber)
    attach(post, art.stone, x, y + 0.307, z, 0.41, 0.74, 0.41, 0xcbbabe)
    for (let a of [0.67, 2.38, 2.74]) attach(post, cubes, x, y + a, z, 0.204, 0.07, 0.204, gold)
    attach(post, cubes, x + 0.324 * side, y + 2.615, z, 0.991, 0.106, 0.114, timber)
    attach(post, cubes, x + 0.177 * side, y + 2.392, z, 0.585, 0.087, 0.083, timber, 0, side * 0.78)
    attach(post, cubes, x + side * 0.64, y + 2.455, z, 0.022, 0.26, 0.021, 0x483240)
    for (let m of [props.lamp.solid, props.lamp.light])
      attach(post, m, x + side * 0.64, y + 1.923, z, 0.45, 0.864, 0.45, 0xffffff, 0.33)
  }
  for (let [x, z] of [
    [8.62, 2.58],
    [12.5, 4.1],
    [-10.36, -13.48],
    [10.48, -12.32],
    [-7.93, 5.37],
    [5.96, 12.62],
  ]) {
    const y = land.height(x, z)
    piece(x, y + 0.483, z, 0.822, 1.023, 0.822, 0xffffff, [], 0.41, 0, props.keg.solid)
    piece(
      x + 0.91,
      land.height(x + 0.91, z) + 0.201,
      z,
      0.935,
      0.443,
      0.449,
      0xffffff,
      [],
      -0.32,
      0,
      props.box.solid,
    )
  }
  for (let [x, z, count] of [
    [-4.52, 13, 7],
    [6.77, 12.13, 5],
    [6.87, 1.45, 6],
    [-5.75, 4, 4],
  ]) {
    let prior = null
    for (let j = 0; j < count; j++) {
      const Z = z - j * 1.31,
        X = x + sin(Z * 0.45) * 0.48
      const post = piece(X, land.height(X, Z) + 0.516, Z, 0.14, 1.144, 0.148, timber)
      attach(post, cubes, X, post.p.y + 0.53, Z, 0.185, 0.102, 0.187, 0xd39566)
      if (prior) {
        let d = new V().subVectors(prior.p, post.p)
        for (let h of [0.29, -0.126])
          attach(
            post,
            cubes,
            X + d.x * 0.5,
            post.p.y + d.y * 0.5 + h,
            Z + d.z * 0.5,
            0.093,
            0.12,
            d.length(),
            timber,
            Math.atan2(d.x, d.z),
            0,
            -Math.atan2(d.y, d.z),
          )
      }
      prior = post
    }
  }
  const coreMeshes = scene.children.filter((m) => m instanceof T.InstancedMesh)
  const terrain = frontiers(scene, world, land, art, leaves[0])
  const start = blocks.length
  const matrix = new T.Matrix4(),
    m2 = new T.Matrix4(),
    pos = new V(),
    rot = new T.Quaternion(),
    one = new V(1, 1, 1)
  function sync(b) {
    pos.copy(b.b.translation())
    rot.copy(b.b.rotation())
    matrix.compose(pos, rot, b.scale)
    b.mesh.setMatrixAt(b.i, matrix)
    b.mesh.instanceMatrix.needsUpdate = true
    if (b.parts) {
      matrix.compose(pos, rot, one)
      for (let p of b.parts) {
        m2.multiplyMatrices(matrix, p.m)
        p.mesh.setMatrixAt(p.i, m2)
        p.mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
  const clods = []
  for (let i = 0; i < 62; i++) {
    let d = 0.088 + rand() * 0.266
    let b = piece(0, -50, 0, d, d * 0.82, d * 0.96, i % 3 ? 0x6b483d : 0x403234, [], 0, 0, stones)
    b.b.setEnabled(false)
    b.alive = false
    clods.push(b)
  }
  let count = 0
  function blast(x, z, y, r, id = 0) {
    if (Math.abs(x) < 77 && Math.abs(z) < 77) earth()
    function wake(b, scale) {
      b.alive = false
      b.b.setBodyType(R.RigidBodyType.Dynamic, true)
      let p = b.b.translation(),
        dir = new V(p.x - x, p.y - y, p.z - z)
      let dist = dir.length()
      dir.y = max(0.45, dir.y * 0.58) + rand() * 2
      dir.normalize().multiplyScalar(scale * clamp(1 - dist / (r * 1.68)) * (0.71 + rand() * 0.54))
      const w = scale > 5 ? 5 : 1
      b.b.setLinvel(dir, true)
      b.b.setAngvel({ x: (rand() - 0.5) * w, y: (rand() - 0.5) * w, z: (rand() - 0.5) * w }, true)
      b.b.setAngularDamping(0.55)
      b.b.setLinearDamping(0.113)
      moving.add(b)
    }
    for (let i = 0; i < start; i++) {
      const b = blocks[i],
        p = b.alive ? b.p : b.b.translation(),
        d = Math.hypot(p.x - x, p.z - z)
      if (id !== 0) {
        if (d > r + 1) continue
        const level = land.height(p.x, p.z)
        if (b.alive) {
          if (!b.support.length && Math.abs(b.base - level) > 0.18) wake(b, id === 2 ? 7 : 3)
        } else if (p.y < level + 1 || b.b.isSleeping()) wake(b, 1)
        continue
      }
      const hit = Math.hypot(d, (p.y - y) * 0.76) < r * (b.tree ? 1.22 : 0.964)
      if (hit || (b.alive && d < r * 1.12 && b.base > land.height(p.x, p.z) + 0.16 && !b.support.length))
        wake(b, b.tree ? 12 : 16)
      else if (!b.alive && d < r * 1.35) wake(b, 4)
    }
    // Remove load paths from the base upwards, including cantilevers that lost both neighbors.
    for (let i = 0; i < start; i++) {
      let b = blocks[i]
      if (b.alive && b.support.length && b.support.every((it) => !it.alive)) wake(b, b.tree ? 9 : 1.21)
    }
    count = start - blocks.slice(0, start).filter((it) => it.alive).length
    if (id !== 0) {
      // Move loose bodies out of newly raised soil before the solver runs.
      for (const b of moving) {
        const p = b.b.translation(),
          level = land.height(p.x, p.z)
        if (p.y < level + b.scale.y * 0.45)
          b.b.setTranslation({ x: p.x, y: level + b.scale.y * 0.46, z: p.z }, true)
      }
      world.step()
      return
    }
    for (const b of clods) {
      let a = rand() * tau,
        d = rand() * r * 0.784,
        X = x + sin(a) * d,
        Z = z + cos(a) * d
      b.b.setEnabled(true)
      b.b.setTranslation({ x: X, y: max(y + 0.27, land.height(X, Z) + 0.22) + rand() * 0.72, z: Z }, true)
      wake(b, 10 + rand() * 11)
    }
  }
  let acc = 0
  function update(dt, t, player) {
    terrain.stream(player)
    const near = Math.hypot(player.x, player.z) < 174
    for (let m of coreMeshes) m.visible = near
    if (mill.alive) {
      rot.setFromAxisAngle(new V(0, 0, 1), t * 0.31)
      mill.b.setRotation(rot, false)
      sync(mill)
    }
    if (!moving.size) return
    // Capped catch-up prevents a slow frame forcing another five full
    // debris solves and starving input for the following frames.
    const heavy = moving.size > 185
    world.timestep = heavy ? 1 / 40 : 1 / 50
    world.numSolverIterations = heavy ? 2 : 3
    acc = min(world.timestep * 2, acc + dt)
    if (acc < world.timestep) return
    const startStep = performance.now()
    while (acc >= world.timestep) {
      world.step()
      acc -= world.timestep
      if (performance.now() - startStep > 5) break
    }
    for (let b of moving) {
      sync(b)
      if (b.b.isSleeping()) moving.delete(b)
    }
  }
  function reset() {
    moving.clear()
    acc = 0
    earth()
    count = 0
    for (let [i, b] of blocks.entries()) {
      b.b.setBodyType(R.RigidBodyType.Fixed, false)
      b.b.setTranslation(b.p, false)
      b.b.setRotation(b.q, false)
      b.alive = i < start
      b.b.setEnabled(b.alive)
      sync(b)
    }
    world.step()
  }
  world.step()
  // Sweep at hip and shoulder height. Ignore walkable terrain and low rubble.
  // Project the remaining displacement onto the tangent of a wall instead of freezing.
  const moveOrigin = new V(),
    travel = new V(),
    wallNormal = new V()
  function move(at, direction, step) {
    travel.copy(direction)
    for (let attempt = 0; attempt < 2 && step > 0.00001; attempt++) {
      let distance = step + 0.215
      wallNormal.setScalar(0)
      for (const dy of [0.63, 1.27]) {
        moveOrigin.copy(at)
        moveOrigin.y += dy
        const hit = world.castRayAndGetNormal(
          new R.Ray(moveOrigin, travel),
          distance,
          false,
          R.QueryFilterFlags.EXCLUDE_DYNAMIC,
          undefined,
          floor,
          undefined,
          (c) => c.shapeType() !== R.ShapeType.HeightField,
        )
        if (hit && hit.normal.y < 0.67 && hit.normal.x * travel.x + hit.normal.z * travel.z < -0.002) {
          distance = hit.timeOfImpact
          wallNormal.set(hit.normal.x, 0, hit.normal.z).normalize()
        }
      }
      const advance = max(0, distance - 0.215)
      at.addScaledVector(travel, advance)
      if (!wallNormal.lengthSq()) break
      travel.addScaledVector(wallNormal, -travel.dot(wallNormal))
      step = (step - advance) * travel.length()
      travel.normalize()
    }
  }
  function aim(o, d, length = 80) {
    const hit = world.castRay(new R.Ray(o, d), length, true)
    return hit ? hit.timeOfImpact : null
  }
  // Loose fragments may cross the lens for a frame. Never attach the camera to them.
  function cameraBlock(o, d, length) {
    const hit = world.castRay(new R.Ray(o, d), length, true, R.QueryFilterFlags.EXCLUDE_DYNAMIC)
    return hit ? hit.timeOfImpact : null
  }
  return {
    move,
    cameraBlock,
    rooms,
    blast,
    update,
    reset,
    world,
    aim,
    get count() {
      return count
    },
    start,
    get tiles() {
      return terrain.count
    },
  }
}
