// Einsiwei · Unit meshes for the existing breakable prop system.
// Bake timber, brass and paint into one instanced draw per type.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { instances } from './util'
export async function loadProps(scene) {
  const parts = [],
    pi = Math.PI,
    brass = 0xf7ba51,
    iron = 0x403345,
    wood = 0x743924,
    blue = 0x19434c
  function color(geo, hex) {
    const attr = geo.attributes.position
    const rgb = new Float32Array(attr.count * 3)
    const c = new T.Color(hex)
    for (let i = 0; i < attr.count; i++) c.toArray(rgb, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(geo)
  }
  function board(x, y, z, w, h, d, c, spin = 0, turn = 0) {
    color(new T.BoxGeometry(w, h, d).rotateZ(spin).translate(x, y, z).rotateY(turn), c)
  }
  function ring(y, a, b, h, c, n = 20) {
    color(new T.CylinderGeometry(a, b, h, n).translate(0, y, 0), c)
  }
  function bake() {
    const g = mergeGeometries(parts)
    parts.length = 0
    return instances(scene, g, new T.MeshLambertMaterial({ vertexColors: true }), 32)
  }
  // Elliptical staves with thin recessed seams and raised bands.
  for (let i = 0; i < 18; i++) {
    const width = (2 * pi) / 18
    const shade = [0xb86532, 0x975027, 0xb16032, 0xa25728, 0x9d4924][i % 5]
    const profile = [
      [-0.49, 0.399],
      [-0.32, 0.453],
      [0, 0.484],
      [0.32, 0.453],
      [0.49, 0.399],
    ]
    const points = profile.map(([y, r]) => new T.Vector2(r, y))
    const plank = new T.LatheGeometry(points, 3, i * width, width * 0.99)
    color(plank, shade)
  }
  ring(0, 0.398, 0.398, 0.97, wood)
  for (const y of [-0.459, -0.299, 0, 0.299, 0.459]) {
    const r = Math.abs(y) > 0.4 ? 0.427 : y === 0 ? 0.5 : 0.477
    ring(y, r, r, 0.063, iron, 36)
    ring(y + 0.023, r + 0.002, r + 0.002, 0.009, brass, 36)
  }
  for (let i = -2; i <= 2; i++)
    board(0.143 * i, 0.488, 0, 0.139, 0.014, Math.sqrt(0.398 ** 2 - (0.143 * i) ** 2) * 1.94, 0xb46932)
  const keg = { solid: bake() }
  board(0, 0, 0, 0.88, 0.88, 0.88, wood)
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2
    for (let j = -2; j <= 2; j++)
      board(j * 0.158, 0, 0.435, 0.153, 0.78, 0.024, [0xcf8742, 0xbe7236, 0xd58b43][(j + 2) % 3], 0, a)
    for (const s of [-1, 1]) {
      board(s * 0.45, 0, 0.44, 0.1, 1, 0.115, wood, 0, a)
      board(0, s * 0.45, 0.445, 0.81, 0.1, 0.1, 0x91502e, 0, a)
      for (const t of [-1, 1]) board(0.45 * s, 0.45 * t, 0.499, 0.037, 0.037, 0.01, brass, pi / 4, a)
    }
    board(0, 0, 0.461, 1.03, 0.083, 0.055, 0x96502b, pi / 4, a)
  }
  for (let j = -2; j <= 2; j++) board(j * 0.156, 0.459, 0, 0.151, 0.04, 0.78, 0xbe7236)
  const box = { solid: bake() }
  ring(0.31, 0.093, 0.5, 0.2, blue, 8)
  ring(0.421, 0.074, 0.137, 0.072, brass, 8)
  ring(0.47, 0.042, 0.065, 0.059, blue, 8)
  ring(-0.31, 0.45, 0.129, 0.112, blue, 8)
  ring(-0.395, 0.083, 0.044, 0.118, brass, 8)
  ring(-0.46, 0.09, 0.01, 0.066, blue, 8)
  for (const s of [-1, 1]) {
    ring(0.249 * s, 0.433, 0.433, 0.065, blue, 8)
    ring(0.264 * s, 0.449, 0.449, 0.018, brass, 8)
  }
  for (let j = 0; j < 8; j++) {
    const a = (j * pi) / 4
    board(0, 0, 0.397, 0.057, 0.5, 0.062, blue, 0, a)
    board(0, 0, 0.425, 0.075, 0.075, 0.023, brass, pi / 4, a)
  }
  const lamp = {
    solid: bake(),
    light: instances(
      scene,
      new T.CylinderGeometry(0.385, 0.385, 0.45, 8),
      new T.MeshBasicMaterial({ color: 0xffe796 }),
      32,
      false,
    ),
  }
  return { keg, box, lamp }
}
