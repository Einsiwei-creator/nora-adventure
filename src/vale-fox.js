// Einsiwei · The valley's fox. Local parametric meshes and a distance-matched gait.
// +Z is the snout. All dimensions are in world metres. No imported skeleton or clips.
import * as T from 'three'
const red = 0xdf581e,
  gold = 0xff9b35,
  chin = 0xffedd0,
  coal = 0x372131,
  brown = 0x6d2e20
const mat = new Map()
const sphere = new T.SphereGeometry(1, 16, 12)
function attach(parent, child, x, y, z) {
  child.position.set(x, y, z)
  parent.add(child)
  return child
}
function pivot(p, x, y, z) {
  return attach(p, new T.Group(), x, y, z)
}
function part(p, shape, col, x, y, z) {
  if (!mat.has(col)) mat.set(col, new T.MeshStandardMaterial({ color: col, roughness: 0.91 }))
  const obj = attach(p, new T.Mesh(shape, mat.get(col)), x, y, z)
  obj.castShadow = obj.receiveShadow = true
  return obj
}
function oval(p, c, x, y, z, w, h, d) {
  const obj = part(p, sphere, c, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
// Cross-sections along the tail. Bend through the centreline, taper to a brush tip.
function brush(p, sections, color) {
  const pos = [],
    faces = [],
    sides = 16
  sections.forEach(([z, y, w, h], i) => {
    for (let j = 0; j < sides; j++) {
      const t = (2 * Math.PI * j) / sides,
        k = i * sides + j,
        l = i * sides + ((j + 1) % sides)
      pos.push(Math.cos(t) * w, y + Math.sin(t) * h, z)
      if (i) faces.push(k - sides, k, l, l, l - sides, k - sides)
    }
  })
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  shape.setIndex(faces)
  shape.computeVertexNormals()
  return part(p, shape, color, 0, 0, 0)
}
export function valeFox(scene, index) {
  const model = pivot(scene, 0, 0, 0)
  model.name = 'ValeFox'
  const body = pivot(model, 0, 0.37, 0),
    head = pivot(body, 0, 0.155, 0.295),
    tail = pivot(body, 0, 0.02, -0.24)
  oval(body, red, 0, 0, -0.012, 0.146, 0.165, 0.35)
  oval(body, gold, 0, 0.042, 0.192, 0.157, 0.187, 0.173)
  oval(body, chin, 0, 0.024, 0.264, 0.114, 0.16, 0.126).rotation.x = -0.26
  oval(head, red, 0, 0.033, 0, 0.173, 0.152, 0.149)
  oval(head, chin, 0, -0.025, 0.102, 0.122, 0.072, 0.114)
  oval(head, coal, 0, -0.007, 0.207, 0.034, 0.023, 0.023)
  oval(head, gold, 0, 0.132, 0.104, 0.02, 0.04, 0.017)
  const limbs = [],
    ears = [],
    eyes = []
  for (const side of [-1, 1]) {
    const ear = pivot(head, side * 0.099, 0.125, -0.025)
    ears.push(ear)
    ear.rotation.z = -side * 0.31
    part(ear, new T.ConeGeometry(0.084, 0.212, 12), brown, 0, 0.061, 0).scale.z = 0.64
    part(ear, new T.ConeGeometry(0.062, 0.161, 12), red, 0, 0.043, 0.021).scale.z = 0.55
    part(ear, new T.ConeGeometry(0.044, 0.119, 12), 0xffc28b, 0, 0.044, 0.042).scale.z = 0.28
    oval(head, chin, side * 0.117, -0.017, 0.052, 0.089, 0.052, 0.065).rotation.z = side * 0.3
    const eye = pivot(head, side * 0.078, 0.049, 0.129)
    eyes.push(eye)
    oval(eye, coal, 0, 0, 0, 0.022, 0.031, 0.016)
    oval(eye, 0xffffff, -0.004, 0.011, 0.013, 0.006, 0.007, 0.005)
    oval(head, chin, side * 0.09, 0.092, 0.118, 0.021, 0.008, 0.006).rotation.z = -side * 0.19
    for (const front of [false, true]) {
      const hip = pivot(body, side * 0.084, -0.022, front ? 0.19 : -0.193)
      oval(hip, red, 0, -0.062, 0, 0.064, 0.132, front ? 0.057 : 0.087)
      const knee = pivot(hip, 0, -0.155, 0)
      oval(knee, brown, 0, -0.03, 0, 0.043, 0.091, 0.045)
      oval(knee, coal, 0, -0.106, 0, 0.037, 0.074, 0.039)
      oval(knee, coal, 0, -0.163, 0.021, 0.041, 0.033, 0.069)
      limbs.push({ hip, knee, side, front })
    }
  }
  brush(
    tail,
    [
      [0.045, 0, 0.03, 0.03],
      [-0.09, -0.01, 0.089, 0.089],
      [-0.2, -0.028, 0.124, 0.123],
      [-0.32, -0.005, 0.13, 0.136],
      [-0.42, 0.034, 0.107, 0.116],
    ],
    red,
  )
  brush(
    tail,
    [
      [-0.42, 0.034, 0.107, 0.116],
      [-0.5, 0.08, 0.072, 0.078],
      [-0.565, 0.136, 0.034, 0.043],
      [-0.61, 0.197, 0.001, 0.001],
    ],
    chin,
  )
  let phase = 0,
    pace = 0
  function pose(dt, t, mode) {
    const a = t + index * 2.7
    const target = [0, 1.02, 3.6][mode]
    pace += (target - pace) * (1 - Math.exp(-dt * 16))
    const stride = Math.min(1, pace * 1.8),
      run = Math.min(1, pace / 3.6)
    phase += (dt * pace * 2 * Math.PI) / (0.67 + 0.49 * run)
    body.position.y =
      0.37 + 0.004 * Math.sin(3 * a) + (0.019 + 0.021 * run) * stride * Math.pow(Math.sin(phase), 2)
    body.rotation.x = 0.064 * run * Math.cos(phase)
    head.rotation.x = 0.095 * Math.sin(2.2 * a) * (1 - run) + 0.075 * run
    head.rotation.y = 0.3 * Math.sin(1.48 * a) * (1 - run)
    tail.rotation.y = 0.4 * Math.sin(3 * a) + 0.1 * Math.sin(phase)
    tail.rotation.x = 0.23 + 0.16 * Math.sin(3.2 * a) - 0.14 * run
    ears[0].rotation.x = 0.14 * Math.pow(Math.max(0, Math.sin(a * 3.2)), 12)
    for (const eye of eyes) eye.scale.y = 1 - 0.94 * Math.pow(Math.max(0, Math.cos(1.8 * a)), 145)
    for (const { hip, knee, side, front } of limbs) {
      const q = phase + (front ? Math.PI : 0) + (side > 0 ? Math.PI - 2.4 * run : 0)
      const bend = (front ? 1 : -1) * (0.16 + Math.max(0, Math.cos(q)) * stride * (0.52 + 0.55 * run))
      hip.rotation.x = stride * (0.49 + 0.27 * run) * Math.sin(q) - 0.5 * bend
      knee.rotation.x = bend
    }
  }
  return { model, pose, escape: 0 }
}
