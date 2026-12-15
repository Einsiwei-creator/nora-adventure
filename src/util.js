import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const V = T.Vector3,
  C = T.Color,
  pi = Math.PI,
  tau = Math.PI * 2,
  { cos, sin, pow, sqrt, max, min, abs } = Math
export const clamp = (x, a = 0, b = 1) => max(a, min(x, b))
export const smooth = (a, b, x) => {
  let t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const rng = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

export const basic = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide })
export function mesh(root, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(
    geo,
    mat instanceof T.Material
      ? mat
      : new T.MeshStandardMaterial({ color: mat, side: T.DoubleSide, roughness: 0.82 }),
  )
  m.position.set(x, y, z)
  root.add(m)
  m.castShadow = m.receiveShadow = true
  return m
}
const sphere = new T.SphereGeometry(1, 20, 14),
  cube = new T.BoxGeometry(),
  oct = new T.OctahedronGeometry()
export function oval(root, mat, x, y, z, w, h = w, d = w) {
  const m = mesh(root, sphere, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function gem(root, mat, x, y, z, w, h = w, d = w) {
  const m = mesh(root, oct, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function box(root, mat, x, y, z, w, h, d) {
  const m = mesh(root, cube, mat, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function tube(root, mat, pts, r, n = 8) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new V(...p)))
  return mesh(root, new T.TubeGeometry(curve, n, r, 7, false), mat)
}
export function surface(u, v, fn) {
  const g = new T.BufferGeometry(),
    p = [],
    tex = [],
    idx = []
  for (let j = 0; j <= v; j++)
    for (let i = 0; i <= u; i++) {
      p.push(...fn(i / u, j / v))
      tex.push(i / u, j / v)
      if (i < u && j < v) {
        let a = (u + 1) * j + i,
          b = a + 1,
          c = a + u + 1
        idx.push(a, b, c, b, c + 1, c)
      }
    }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
// Bake the opaque parts of a joint into a single draw call. Animated subgroups stay separate.
export function bake(node) {
  const parts = []
  for (const m of node.children.slice()) {
    if (m instanceof T.Group) {
      bake(m)
      continue
    }
    if (
      !(m instanceof T.Mesh) ||
      !m.material.isMeshStandardMaterial ||
      m.material.map ||
      m.material.transparent
    )
      continue
    m.updateMatrix()
    // Retain the shared vertices and smooth normals of curved surfaces.
    const g = m.geometry.clone()
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    g.applyMatrix4(m.matrix)
    g.deleteAttribute('uv')
    const c = m.material.color,
      col = new Float32Array(g.attributes.position.count * 3)
    for (let j = 0; j < col.length; j += 3) c.toArray(col, j)
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    parts.push(g)
    node.remove(m)
  }
  if (parts.length)
    mesh(
      node,
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.8 }),
    )
}
export function imageTex(w, h, draw) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d'))
  const t = new T.CanvasTexture(el)
  t.colorSpace = T.SRGBColorSpace
  return t
}
export const soft = imageTex(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [t, a] of [
    [0, 1],
    [0.11, 0.75],
    [0.32, 0.32],
    [0.7, 0.075],
    [1, 0],
  ])
    g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function glow(node, color, size, x = 0, y = 0, z = 0) {
  let s = new T.Sprite(
    new T.SpriteMaterial({
      map: soft,
      color,
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
      fog: false,
    }),
  )
  s.scale.setScalar(size)
  s.position.set(x, y, z)
  node.add(s)
  return s
}
export function instances(root, geo, mat, n, shadow = true) {
  let m = new T.InstancedMesh(geo, mat, n)
  root.add(m)
  m.count = 0
  m.frustumCulled = false
  m.receiveShadow = true
  m.castShadow = shadow
  return m
}
const obj = new T.Object3D()
export function put(m, x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z)
  obj.rotation.set(rx, ry, rz)
  obj.scale.set(w, h, d)
  obj.updateMatrix()
  m.setMatrixAt(m.count, obj.matrix)
  m.setColorAt(m.count++, new C(color))
}
