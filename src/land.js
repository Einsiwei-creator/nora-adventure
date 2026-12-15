import { maple } from './autumn'
import * as T from 'three'
import {
  mesh,
  C,
  V,
  sin,
  cos,
  pi,
  tau,
  min,
  max,
  abs,
  clamp,
  smooth,
  rng,
  put,
  instances,
  imageTex,
  surface,
} from './util'
export const N = 288,
  S = 128,
  step = S / N,
  sea = -1.15
const ind = (x, z) => x * (N + 1) + z
export const trail = (x, z) => Math.abs(x - 2.5 - Math.sin(z * 0.39) * 1.72)
export const hill = (x, z) => Math.exp(-x * x - z * z)
export const edge = (x, z) => Math.hypot(x, z)
export const houses = [
  [-8, 7.5],
  [11.3, -15],
  [16.8, -19.92],
  [-10.6, -16.22],
  [-7.9, 33],
  [29, 16],
]
function topo(x, z) {
  const raw = relief(x, z)
  for (const [hx, hz] of houses) {
    const d = Math.max(Math.abs(x - hx) / 3, Math.abs(z - hz) / 2.55)
    if (d < 1.65) return T.MathUtils.lerp(relief(hx, hz), raw, smooth(1, 1.65, d))
  }
  return raw
}
function relief(x, z) {
  const dist = Math.hypot(x, z)
  // Outside the meadow the relief gets broader. Fade to the same boundary samples
  // on all four sides of the original valley.
  const mix = smooth(62, 95, dist)
  const wild =
    4.9 +
    3.05 * sin(x * 0.045 + sin(z * 0.083)) +
    2.65 * cos(z * 0.064) +
    1.51 * sin(z * 0.165 + x * 0.112) +
    0.55 * cos(z * 0.39 - x * 0.08)
  if (mix >= 1) return wild
  const d = edge(x, z),
    valley = smooth(7, 30, d)
  const ridge = hill((x + 3) / 13, (z - 20) / 6.7) * 2.46
  const hills =
    valley * (0.73 * sin(x * 0.25 + z * 0.136) + 0.62 * cos(z * 0.29) + 0.27 * sin(x * 0.53 - z * 0.36))
  const lake = hill((x - 19) / 11, (z - 1) / 11)
  const plain = smooth(9, 16, Math.hypot(x - 1, z + 12))
  return (
    wild * mix +
    (1 - mix) *
      ((ridge + hills + sin(z * 0.67 + x * 0.81) * 0.043) * plain -
        4.45 * lake * smooth(5, 11, x) +
        smooth(29, 63, d) * (5.1 + 2.24 * cos(x * 0.15) + 1.97 * sin(z * 0.34)))
  )
}
// Reuse live height, normal and colour buffers for the lightweight display mesh.
// Physics, spell targeting and terrain edits always use the full sampling grid.
export function lowDetailGrid(geometry, n) {
  const indices = []
  for (let z = 0; z < n; z += 2) {
    for (let x = 0; x < n; x += 2) {
      const a = z * (n + 1) + x, b = a + 2 * (n + 1)
      indices.push(a, b, a + 2, b, b + 2, a + 2)
    }
  }
  geometry.setIndex(indices)
}

export function landscape(scene, time, software = false) {
  const heights = new Float32Array((N + 1) ** 2),
    original = heights.slice(),
    burn = heights.slice(),
    frost = heights.slice(),
    cleft = heights.slice(),
    bloom = heights.slice()
  const waterPixels = new Uint8Array(heights.length)
  const depthField = new T.DataTexture(waterPixels, N + 1, N + 1, T.RedFormat)
  // Only the basin connected to the spring can fill. Isolated craters stay dry.
  function flood() {
    waterPixels.fill(0)
    const size = N + 1,
      q = new Int32Array(heights.length),
      seed = ind(Math.round((64 + 19) / step), Math.round(65 / step))
    let n = 0
    function visit(k) {
      const row = k % size,
        col = Math.floor(k / size),
        texel = ind(row, col)
      if (!waterPixels[texel] && heights[k] < sea) {
        waterPixels[texel] = Math.round(clamp((sea - heights[k] + 0.65) / 4) * 255)
        q[n++] = k
      }
    }
    visit(seed)
    for (let i = 0; i < n; i++) {
      let k = q[i],
        j = k % size
      if (j > 0) visit(k - 1)
      if (j < N) visit(k + 1)
      if (k >= size) visit(k - size)
      if (k + size < q.length) visit(k + size)
    }
  }
  function flooded(x, z) {
    if (abs(x) > 64 || abs(z) > 64) return false
    return waterPixels[ind(Math.round((z + 64) / step), Math.round((x + 64) / step))] > 0
  }
  depthField.minFilter = depthField.magFilter = T.LinearFilter
  const g = new T.PlaneGeometry(S, S, N, N).rotateX(-pi / 2),
    color = new T.BufferAttribute(new Float32Array(heights.length * 3), 3)
  g.setAttribute('color', color)
  if (software) lowDetailGrid(g, N)
  const soil = software
    ? new T.MeshLambertMaterial({ vertexColors: true })
    : new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  const ground = mesh(scene, g, soil)
  ground.castShadow = false
  ground.material.onBeforeCompile = (sh) => {
    sh.vertexShader =
      'varying vec3 soilP;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsoilP=position;')
    sh.fragmentShader =
      `varying vec3 soilP;
    float grain(vec2 q){vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float spot(vec2 q){vec2 p=floor(q),f=smoothstep(vec2(0.),vec2(1.),fract(q));return mix(mix(grain(p),grain(p+vec2(1,0)),f.x),mix(grain(p+vec2(0,1)),grain(p+1.),f.x),f.y);}
  ` +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    vec2 p=soilP.xz;
    float dirt=smoothstep(.0,.09,diffuseColor.r-diffuseColor.g+.036);
    float s=.5*spot(p*3.)+.3*spot(p*8.)+.2*spot(p*34.);
    diffuseColor.rgb*=1.+(s-.5)*(.31+.86*dirt)+.086*dirt*sin(soilP.y*22.+s*7.);
  `,
      )
  }
  const a = new C('#afa444'),
    b = new C('#eed565'),
    moss = new C('#688047'),
    rock = new C('#695451'),
    earth = new C('#332632'),
    sand = new C('#e8b884'),
    ice = new C('#9bdcfa'),
    snow = new C('#ecfcff'),
    vio = new C('#493564'),
    spring = new C('#70b950'),
    tmp = new C()
  // Fixed grain per vertex avoids re-colouring the entire meadow when one
  // spell changes a few hundred samples. Leave a one-cell normal apron.
  const grain = new Float32Array(heights.length * 3)
  const seed = rng(381)
  for (let i = 0; i < grain.length; i++) grain[i] = seed()
  const normal = new V()
  const normals = g.getAttribute('normal')
  const positions = g.getAttribute('position')
  g.boundingSphere = new T.Sphere(new V(), 95)
  function refresh(init = false, ix = 144, iz = 144, radius = 144) {
    const x0 = max(0, ix - radius - 1),
      x1 = min(N, ix + radius + 1)
    const z0 = max(0, iz - radius - 1),
      z1 = min(N, iz + radius + 1)
    for (let i = x0; i <= x1; i++)
      for (let j = z0; j <= z1; j++) {
        const k = ind(i, j),
          p = ind(j, i),
          x = i * step - S / 2,
          z = j * step - S / 2
        if (init) original[k] = heights[k] = topo(x, z)
        let y = heights[k]
        g.attributes.position.setY(p, y)

        let v =
          0.54 +
          0.19 * sin(x * 0.78 + z * 0.27) +
          0.18 * cos(z * 0.65 - x * 0.18) +
          0.068 * sin(z * 3 + x) +
          0.12 * grain[k * 3]
        tmp
          .copy(moss)
          .lerp(a, smooth(0.08, 0.59, v))
          .lerp(b, smooth(0.45, 1, v) * 0.89)
        tmp.lerp(
          sand,
          Math.max(
            (1 - smooth(0.66, 1.46, trail(x, z) + grain[k * 3 + 1] * 0.4)) *
              smooth(-13, -6, z) *
              (1 - smooth(18, 26, z)),
            1 - smooth(-1.31, -0.74, y),
          ),
        )
        tmp
          .lerp(rock, smooth(0, 0.11, burn[k]))
          .lerp(earth, smooth(0.1, 0.58, burn[k]))
          .lerp(vio, smooth(0.04, 0.91, cleft[k]))
          .lerp(ice, smooth(0.03, 0.39, frost[k]))
          .lerp(snow, smooth(0.5, 1.04, frost[k]))
          .lerp(spring, smooth(0.12, 0.76, bloom[k]))
          .multiplyScalar(0.88 + grain[k * 3 + 2] * 0.18)
        color.setXYZ(p, tmp.r, tmp.g, tmp.b)
      }
    flood()
    depthField.needsUpdate = true
    for (let j = z0; j <= z1; j++) {
      for (let i = x0; i <= x1; i++) {
        const dx = heights[ind(max(0, i - 1), j)] - heights[ind(min(N, i + 1), j)]
        const dz = heights[ind(i, max(0, j - 1))] - heights[ind(i, min(N, j + 1))]
        normal.set(dx, 2 * step, dz).normalize()
        normals.setXYZ(ind(j, i), normal.x, normal.y, normal.z)
      }
    }
    for (const attr of [positions, color, normals]) {
      if (!init && z0 <= z1) attr.addUpdateRange(ind(z0, 0) * 3, (z1 - z0 + 1) * (N + 1) * 3)
      attr.needsUpdate = true
    }
  }
  refresh(true)

  const edits = new Map()
  const core = (i, j) => abs(i) <= 144 && abs(j) <= 144
  const key = (i, j) => i + ',' + j
  const outside = (i, j) => edits.get(key(i, j))
  function sample(i, j) {
    if (core(i, j)) return heights[ind(144 + i, 144 + j)]
    return outside(i, j)?.h ?? topo(i * step, j * step)
  }
  const bounds = { x: 0, z: 0, revision: 0 }
  function height(x, z) {
    if (abs(x) >= 64 || abs(z) >= 64) {
      let i = Math.floor(x / step),
        j = Math.floor(z / step),
        s = x / step - i,
        t = z / step - j
      return s + t <= 1
        ? sample(i, j) * (1 - s - t) + sample(i + 1, j) * s + sample(i, j + 1) * t
        : sample(i + 1, j + 1) * (s + t - 1) + sample(i + 1, j) * (1 - t) + sample(i, j + 1) * (1 - s)
    }
    const i = clamp((x + 64) / step, 0, N - 0.001),
      j = clamp((z + 64) / step, 0, N - 0.001)
    let u = Math.floor(i),
      v = Math.floor(j),
      s = i - u,
      t = j - v,
      k = ind(u, v),
      l = k + N + 1
    return s + t <= 1
      ? heights[k] * (1 - s - t) + heights[k + 1] * t + heights[l] * s
      : heights[l + 1] * (s + t - 1) + heights[l] * (1 - t) + heights[k + 1] * (1 - s)
  }
  // The same column-major data is used for WebGL, Rapier, walking and particle contacts.
  function deform(x, z, r) {
    shape(0, new V(x, 0, z), new V(0, 0, -1), r)
  }
  function shape(id, p, f, r = 7.8) {
    const ix = Math.round(p.x / step),
      iz = Math.round(p.z / step)
    for (let i = ix - 28; i <= ix + 28; i++)
      for (let j = iz - 28; j <= iz + 28; j++) {
        const u = i * step,
          v = j * step,
          dx = u - p.x,
          dz = v - p.z,
          k = ind(i + 144, j + 144)
        const x = -dx * f.z + dz * f.x,
          z = dx * f.x + dz * f.z,
          d = Math.hypot(x, z)
        let w = 0,
          h = sample(i, j)
        if (id === 0) {
          const q = d / r
          if (q > 1.1) continue
          const slope = 1 - smooth(0.05, 1, q),
            rim = Math.exp(-((q - 0.907) ** 2) * 85)
          h +=
            -r * 0.436 * slope +
            rim * 0.24 +
            (sin(u * 4 + v * 13) * 0.065 + cos(4 * v) * 0.074) * sin(pi * min(1, q))
          w = 1 - smooth(0.39, 1.102, q)
        } else if (id === 1) {
          w = (1 - smooth(0.26, 2.8, abs(z - 0.29 * sin(1.4 * x)))) * (1 - smooth(3.9, 8.7, abs(x)))
          h += w * (3.22 + 0.43 * cos(2.68 * x) + 0.34 * cos(x * 4 + z) + 0.23 * sin(z * 4))
        } else if (id === 2) {
          w =
            (1 - smooth(0.18, 2.54, abs(x - 0.46 * sin(z * 1.27) - 0.26 * sin(z * 2.84)))) *
            (1 - smooth(5.4, 11.6, abs(z)))
          h -= w * (3.06 + 0.32 * cos(2 * z))
        } else {
          w = 1 - smooth(0.82, 8.52, d)
          // First heal deep cuts, then raise an island. Repeated casts build it up.
          const raised = max(core(i, j) ? original[k] : topo(u, v), sea + 0.51)
          h += w * (max(raised - h, 0) + 1.57 + 0.18 * sin(x * 2) * cos(z * 1.8))
        }
        if (w < 0.001) continue
        h = clamp(h, -9, 19)
        if (!core(i, j)) {
          edits.set(key(i, j), { h, id, w })
          continue
        }
        heights[k] = h
        const cover = 1 - smooth(0.008, 0.23, w)
        burn[k] = id ? burn[k] * cover : max(w, burn[k])
        frost[k] *= cover
        cleft[k] *= cover
        bloom[k] *= cover
        if (id === 1) frost[k] = max(w, frost[k])
        if (id === 2) cleft[k] = max(w, cleft[k])
        if (id === 3) bloom[k] = max(w, bloom[k])
      }
    bounds.x = p.x
    bounds.z = p.z
    bounds.revision++
    if (abs(p.x) < 77 && abs(p.z) < 77) {
      refresh(false, ix + 144, iz + 144, 28)
      syncGrass(p.x, p.z)
    }
  }
  function reset() {
    if (edits.size) {
      edits.clear()
      bounds.x = bounds.z = NaN
      bounds.revision++
    }
    heights.set(original)
    burn.fill(0)
    frost.fill(0)
    cleft.fill(0)
    bloom.fill(0)
    refresh()
    syncGrass()
  }
  const blade = new T.BufferGeometry()
  blade.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.43, 1, 0.13], 3))
  blade.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2))
  blade.computeVertexNormals()
  // unlit tip color blended with the shadowed roots
  const blades = instances(scene, blade, new T.MeshLambertMaterial({ side: T.DoubleSide }), 116000, false)
  const petalTex = imageTex(128, 128, (c) => {
    c.fillStyle = '#fff'
    for (let n = 0; n < 6; n++) {
      c.save()
      c.translate(64, 64)
      c.rotate((tau * n) / 6)
      c.beginPath()
      c.ellipse(0, 26, 15, 29, 0, 0, tau)
      c.fill()
      c.restore()
    }
    c.fillStyle = '#ffbc1f'
    c.beginPath()
    c.arc(64, 64, 19, 0, tau)
    c.fill()
  })
  const flowers = instances(
    scene,
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ side: T.DoubleSide, map: petalTex, alphaTest: 0.4 }),
    12800,
    false,
  )
  for (let m of [blades, flowers]) {
    m.material.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time
      sh.vertexShader =
        'uniform float uTime;\n' +
        sh.vertexShader.replace(
          '#include <project_vertex>',
          `
    vec3 center=instanceMatrix[3].xyz;
    float sway=sin(center.x*1.7+center.z*.76+uTime*2.)*.048+sin(center.z*2.11+uTime*3.24)*.024;
    vec4 mvPosition = instanceMatrix*vec4(transformed,1.);
    mvPosition.x+=sway*` +
            (m === blades ? 'uv.y' : '1.') +
            `;
    mvPosition=modelViewMatrix*mvPosition;
    gl_Position=projectionMatrix*mvPosition;`,
        )
      if (m === blades) {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal = normalize(mat3(viewMatrix) * vec3(0.,1.,0.));',
        )
        sh.vertexShader = sh.vertexShader
          .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz*=mix(.63,1.57,uv.y);')
          .replace(
            '#include <beginnormal_vertex>',
            '#include <beginnormal_vertex>\nobjectNormal=vec3(0.,1.,0.);',
          )
      }
    }
  }
  function grass() {
    let rand = rng(32)
    blades.count = flowers.count = 0
    const colors = ['#fff8ce', '#ffce3b', '#ff7456', '#fafaff', '#e4c3e2', '#e76749']
    for (let i = 0; i < (software ? 20200 : 126000); i++) {
      const near = i < (software ? 6500 : 39000)
      const x = (rand() - 0.5) * (near ? 21 : 78),
        z = near ? 9 + rand() * 14 : rand() * 68 - 36,
        y = height(x, z),
        size = 0.08 + 0.21 * rand()
      const r = rand(),
        r1 = rand(),
        r2 = rand(),
        r3 = rand(),
        r4 = rand(),
        r5 = rand(),
        r6 = rand()
      const k = ind(Math.round((x + 64) / step), Math.round((z + 64) / step))
      if (houses.some(([hx, hz]) => abs(x - hx) < 2.45 && abs(z - hz) < 1.92)) continue
      if (y < -0.91 || burn[k] > 0.017 || (trail(x, z) < 0.8 + r5 * 0.65 && z > -10 && z < 24)) continue
      let index = ind(k % (N + 1), Math.floor(k / (N + 1)))
      tmp.fromBufferAttribute(color, index).multiplyScalar(0.74 + r1 * 0.52)
      if (blades.count < 116000)
        put(blades, x, y - 0.04, z, 0.059 + r4 * 0.046, size + 0.02, 0.09, tmp, 0, tau * r3)
      const f = sin(x * 2.3 + z * 1.73) + sin(z * 2.9 - x) + 0.6 * sin(x * 5)
      if (r < 0.053 + 0.17 * smooth(0.4, 1.6, f) && flowers.count < 12800) {
        let c =
          colors[
            (Math.floor(x * 0.6 + sin(z * 3) * 0.53) + Math.floor(z * 0.7) + 120 + (r2 > 0.78 ? 1 : 0)) % 6
          ]
        let w = 0.058 + 0.088 * r4
        put(flowers, x, y + size * 0.94, z, w, w, 1, c, -0.26 - r5 * 0.89, r6 * 2.4 - 1.2, r1 * 3)
      }
    }
    for (let m of [blades, flowers]) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor.needsUpdate = true
    }
  }
  grass()
  const litter = instances(
    scene,
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ side: T.DoubleSide, map: maple, alphaTest: 0.39 }),
    4500,
    false,
  )
  const randLeaf = rng(658)
  for (let i = 0; i < 4500; i++) {
    const x = (randLeaf() - 0.5) * 33,
      z = randLeaf() * 31 - 8,
      y = height(x, z),
      w = 0.063 + 0.155 * randLeaf()
    if (y < sea || (randLeaf() > 0.55 && trail(x, z) > 1.5)) continue
    const slopeX = Math.atan2(height(x + 0.1, z) - height(x - 0.1, z), 0.2),
      slopeZ = Math.atan2(height(x, z + 0.1) - height(x, z - 0.1), 0.2)
    put(
      litter,
      x,
      y + 0.017,
      z,
      w,
      w,
      1,
      [0xd63b27, 0xfca02a, 0xab3228, 0xfc762a][i % 4],
      -pi / 2 - slopeZ,
      -slopeX,
      randLeaf() * tau,
    )
  }
  // Group plants in 8 m cells once. This keeps each edited area contiguous
  // so a single impact doesn't re-upload the whole meadow to the GPU.
  const fields = [blades, flowers, litter].map((m) => {
    const indices = new Uint32Array(m.count)
    const ys = new Float32Array(m.count)
    const matrix = m.instanceMatrix.array
    const rgb = m.instanceColor.array
    const bins = Array.from({ length: 256 }, () => [])
    for (let i = 0; i < m.count; i++) {
      const x = Math.floor((matrix[i * 16 + 12] + 64) / 8)
      const z = Math.floor((matrix[i * 16 + 14] + 64) / 8)
      bins[x * 16 + z].push(i)
    }
    const source = matrix.slice(),
      tint = rgb.slice()
    const cells = []
    let next = 0
    bins.forEach((bin, k) => {
      if (!bin.length) return
      const first = next
      for (const i of bin) {
        for (let j = 0; j < 16; j++) matrix[next * 16 + j] = source[i * 16 + j]
        for (let j = 0; j < 3; j++) rgb[next * 3 + j] = tint[i * 3 + j]
        next++
      }
      cells.push({ x: Math.floor(k / 16) * 8 - 60, z: (k % 16) * 8 - 60, first, end: next })
    })
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for (let i = 0; i < m.count; i++) {
      const x = matrix[i * 16 + 12]
      const z = matrix[i * 16 + 14]
      indices[i] = ind(Math.round((x + 64) / step), Math.round((z + 64) / step))
      ys[i] = matrix[i * 16 + 13]
    }
    return { m, indices, ys, cells }
  })
  const buds = instances(scene, new T.PlaneGeometry(), flowers.material, 8800, false)
  function syncGrass(x = NaN, z = NaN) {
    for (const { m, indices, ys, cells } of fields) {
      const matrix = m.instanceMatrix.array
      for (const cell of cells) {
        if (Math.abs(cell.x - x) > 17 || Math.abs(cell.z - z) > 17) continue
        for (let i = cell.first; i < cell.end; i++) {
          const k = indices[i],
            off = i * 16
          matrix[off + 13] =
            burn[k] > 0.017 || frost[k] > 0.042 || cleft[k] > 0.044 || (m === litter && bloom[k] > 0.1)
              ? -42
              : ys[i] + heights[k] - original[k]
        }
        m.instanceMatrix.addUpdateRange(cell.first * 16, (cell.end - cell.first) * 16)
        m.instanceMatrix.needsUpdate = true
      }
    }
    buds.count = 0
    const rnd = rng(416)
    for (let k = 0; k < bloom.length && buds.count < 8800; k++) {
      const power = bloom[k]
      if (power < 0.12) continue
      for (let a = 0; a < 3 * power && buds.count < 8800; a++) {
        const x = (Math.floor(k / (N + 1)) + rnd() - 0.5) * step - 64,
          z = ((k % (N + 1)) + rnd() - 0.5) * step - 64,
          w = 0.11 + rnd() * 0.177
        put(
          buds,
          x,
          height(x, z) + 0.122 + rnd() * 0.19,
          z,
          w,
          w,
          1,
          [0xffbec9, 0xfff1b5, 0xff6395, 0xfffffa][k % 4],
          -rnd() * 1.27,
          rnd() * 2.45 - 1.22,
          rnd() * pi,
        )
      }
    }
    if (buds.count) {
      buds.instanceMatrix.needsUpdate = buds.instanceColor.needsUpdate = true
    }
  }
  const water = mesh(
    scene,
    new T.PlaneGeometry(S, S).rotateX(-pi / 2),
    new T.ShaderMaterial({
      uniforms: { time, depthField: { value: depthField }, shade: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec3 p;
   void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p;uniform float time,shade;uniform sampler2D depthField;
   void main(){
    vec2 q=p.xz;float f=sin(q.x*1.8+sin(q.y*4.1+time)*2.+time)+sin(q.y*19.+sin(q.x*1.3+time)*1.8+time*1.4);
    float level=texture2D(depthField,(q/128.)*.99654+.5).r;if(level<.064)discard;float depth=max(.0,level*4.-.65);
    vec3 col=mix(vec3(.53,.728,.653),vec3(.061,.281,.428),smoothstep(.0,2.54,depth));
    float fleck=sin(q.y*7.5+sin(q.x*1.71+time)*1.1+time*.99);
    float edge=depth+.05*f+.06*sin(time*2.2+q.y);
    col+=.022*f+.016*fleck;
    col+=smoothstep(1.75,1.976,f)*.49+smoothstep(1.32,1.82,f)*.19;
    col+=.57*(1.-smoothstep(.0,.14,edge))+.38*(1.-smoothstep(.0,.042,abs(edge-.235)));
    col+=vec3(.39,.194,.19)*(1.-smoothstep(.0,.3,abs(normalize(cameraPosition-p).y)));
    col*=1.-shade*.78;
    gl_FragColor=vec4(col,clamp(.49+depth*.57,.49,.97));
    #include <colorspace_fragment>
   }`,
    }),
    0,
    sea,
    0,
  )
  water.castShadow = false
  return {
    height,
    heights,
    flooded,
    ground,
    deform,
    sample,
    outside,
    bounds,
    shape,
    reset,
    software,
    blades,
    flowers,
    shade: (amount) => {
      water.material.uniforms.shade.value = amount
    },
  }
}
