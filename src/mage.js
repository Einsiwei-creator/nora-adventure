import * as T from 'three'
import { group, mesh, oval, tube, surface, bake, gem, glow, basic, pi, tau, sin, cos, pow } from './util'

const wine = 0x581531,
  red = 0xa02140,
  coral = 0xc73c4b,
  cream = 0xffeee6,
  ink = 0x311d33,
  plum = 0x4d253a,
  gold = 0xe7a351,
  pale = 0xffdb88,
  skin = 0xffcdb2,
  leather = 0x4e2836,
  aqua = 0xe22536
// A lathed, fluted profile. Rings are radius, height, depth, wave, x shift, z shift.
function cloth(root, color, rows, flutes = 10, segments = 48) {
  return mesh(
    root,
    surface(segments, rows.length - 1, (u, v) => {
      let [r, y, d = 1, f = 0, x = 0, z = 0] = rows[Math.round(v * (rows.length - 1))],
        a = u * tau
      return [x + (r + f * cos(a * flutes)) * sin(a), y, z + (r + f * cos(a * flutes)) * cos(a) * d]
    }),
    color,
  )
}
function star(root, x, y, z, r, color = gold) {
  gem(root, color, x, y, z, r * 0.25, r, 0.009)
  gem(root, color, x, y, z, r * 0.77, r * 0.27, 0.01)
}
function jewel(root, x, y, z, r) {
  gem(root, gold, x, y, z, r, r * 1.45, r * 0.46)
  gem(root, basic(aqua), x, y, z + 0.008 * Math.sign(z), r * 0.62, r, r * 0.55)
}
function crown(root) {
  const g = group(root, 0.1, 0.182, 0.036)
  g.scale.setScalar(0.94)
  g.rotation.z = -0.416
  g.rotation.x = 0.21
  cloth(g, gold, [
    [0.064, 0],
    [0.069, 0.022],
    [0.072, 0.051],
  ])
  for (let y of [0, 0.016, 0.045])
    cloth(g, pale, [
      [0.069 + y * 0.18, y],
      [0.07 + y * 0.18, y + 0.006],
    ])
  mesh(
    g,
    surface(128, 4, (u, v) => {
      let a = u * tau,
        h = pow(1 - Math.abs(((u * 8 + 0.5) % 1) * 2 - 1), 2),
        r = 0.071 + v * 0.017 * h
      return [sin(a) * r, 0.049 + v * (0.004 + 0.061 * h), cos(a) * r]
    }),
    gold,
  )
  for (let j = 0; j < 8; j++) {
    let f = group(g)
    f.rotation.y = (j * tau) / 8
    oval(f, pale, 0, 0.114, 0.089, 0.008)
    gem(f, pale, 0, 0.064, 0.077, 0.009, 0.027, 0.004)
    oval(f, wine, 0, 0.032, 0.072, 0.012, 0.014, 0.004)
    gem(f, coral, 0, 0.033, 0.076, 0.009, 0.011, 0.003)
    oval(f, cream, -0.003, 0.038, 0.078, 0.0028, 0.003, 0.0018)
    gem(f, red, 0, 0.067, 0.081, 0.004, 0.012, 0.002)
    for (let s of [-1, 1])
      tube(
        f,
        pale,
        [
          [0, 0.116, 0.091],
          [s * 0.008, 0.082, 0.084],
          [s * 0.018, 0.061, 0.075],
          [s * 0.029, 0.053, 0.068],
        ],
        0.0018,
        8,
      )
  }
}
function regalia(body) {
  cloth(body, 0x65203c, [
    [0.216, 0.31, 0.73],
    [0.25, 0.38, 0.58],
    [0.191, 0.436, 0.64],
    [0.081, 0.47],
  ])
  cloth(body, cream, [
    [0.083, 0.392, 0.79, 0, 0, 0.076],
    [0.078, 0.461, 0.83, 0, 0, 0.024],
    [0.06, 0.492, 0.92],
  ])
  for (const side of [-1, 1]) {
    const panel = (u, v, d = 0) => {
      const a = 0.275 - 0.128 * sin(pi * v) + u * 2.98
      const tuck = cos(16 * u + 1.8 * v) * 0.012 + cos(32 * u - v) * 0.004
      const width = 0.083 + 0.221 * (1 - (1 - v) ** 2) + tuck + d
      const depth = 0.09 + 0.089 * (1 - (1 - v) ** 3) + tuck + d
      return [
        side * width * sin(a),
        0.479 - 0.201 * v ** 1.5 - 0.024 * cos(a) - 0.046 * cos(a * 2.9) * v ** 3 + 0.012 * sin(u * 22) * v,
        depth * cos(a),
      ]
    }
    mesh(
      body,
      surface(52, 18, (u, v) => panel(u, v)),
      0x922139,
    )
    for (const [h, w, c] of [
      [0.937, 0.063, 0x581735],
      [0.94, 0.032, 0xefa84f],
      [0.907, 0.009, 0xffdc82],
    ]) {
      mesh(
        body,
        surface(52, 2, (u, v) => panel(u, h + w * v, 0.001 + (c === 0x581735 ? 0 : 0.001))),
        c,
      )
    }
    // Bias-cut upper layer and rolled selvedge.
    const over = (u, v, d = 0) => panel(u, v * (0.55 + 0.41 * sin(u * pi * 0.96)), 0.009 + d)
    mesh(
      body,
      surface(64, 18, (u, v) => over(u, v)),
      0x96213a,
    )
    mesh(
      body,
      surface(64, 2, (u, v) => over(u, 0.963 + 0.037 * v, 0.002)),
      0x701a38,
    )
    mesh(
      body,
      surface(64, 2, (u, v) => over(u, 0.918 + 0.046 * v, 0.002)),
      0xf5ac54,
    )
    for (const i of [0, 1, 2]) {
      mesh(
        body,
        surface(16, 1, (u, v) =>
          over(0.078 + 0.14 * i + 0.128 * u, 0.84 - 0.072 * sin(pi * u) + v * 0.014, 0.002),
        ),
        pale,
      )
      const [x, y, z] = over(0.143 + 0.14 * i, 0.744, 0.006)
      star(body, x, y, z, 0.013, pale)
    }
    const collar = (u, v, d = 0) => [
      side * (0.003 + 0.075 * u + 0.042 * v * u - 0.006 * sin(pi * v)),
      0.497 - 0.008 * u - v * (0.065 + 0.036 * u + 0.013 * sin(pi * u)),
      0.066 - 0.034 * u + 0.123 * v + 0.043 * sin(v * pi) + 0.021 * sin(pi * u) + d,
    ]
    mesh(
      body,
      surface(16, 8, (u, v) => collar(u, v)),
      cream,
    )
    mesh(
      body,
      surface(16, 2, (u, v) => collar(u, 0.92 + v * 0.023, 0.001)),
      0xddaa81,
    )
    mesh(
      body,
      surface(2, 14, (u, v) => collar(0.04 + 0.023 * u, v, 0.001)),
      0xb27973,
    )
    for (const x of [0.25, 0.38, 0.51])
      mesh(
        body,
        surface(2, 14, (u, v) => collar(x + 0.018 * u * sin(pi * v), v, 0.001)),
        0xe9cac4,
      )
    tube(
      body,
      gold,
      [
        [side * 0.062, 0.115, 0.153],
        [side * 0.089, 0.24, 0.17],
        [side * 0.086, 0.354, 0.156],
      ],
      0.003,
    )
    tube(
      body,
      gold,
      [
        [side * 0.084, 0.017, 0.154],
        [side * 0.108, 0.145, 0.116],
        [side * 0.127, 0.283, 0.119],
        [side * 0.154, 0.345, 0.104],
      ],
      0.006,
    )
    // Cloak clasps with a raised four-point star and scalloped frame.
    const pin = group(body, 0.15 * side, 0.353, 0.186)
    pin.rotation.y = side * 0.56
    pin.scale.setScalar(0.85)
    oval(pin, 0x763432, 0, 0, -0.009, 0.041, 0.041, 0.011)
    oval(pin, gold, 0, 0, 0, 0.036, 0.036, 0.01)
    oval(pin, 0xa85639, 0, 0, 0.006, 0.029, 0.029, 0.009)
    oval(pin, 0xf9bf66, 0, 0, 0.009, 0.026, 0.026, 0.009)
    star(pin, 0, 0, 0.019, 0.022, pale)
    gem(pin, wine, 0, 0, 0.027, 0.006, 0.009, 0.004)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      gem(pin, pale, 0.031 * sin(a), 0.031 * cos(a), 0.005, 0.0026, 0.003, 0.003)
    }
    for (const x of [0, 0.006]) {
      tube(
        body,
        x ? pale : gold,
        [
          [side * 0.154, 0.341, 0.186],
          [side * 0.19, 0.293 - x, 0.196],
          [side * 0.268, 0.224 - x, 0.158],
          [side * 0.307, 0.22 - x, 0.05],
          [side * 0.295, 0.248 - x, -0.021],
        ],
        x ? 0.0016 : 0.0048,
        22,
      )
    }
  }
  // Two gathered layers. Each pleat has an individual ridge and curved hem.
  for (const row of [0, 1]) {
    const frill = (u, v, d = 0) => {
      const f = u * 2 - 1
      const r = 0.039 + 0.049 * v + 0.012 * row
      const fold = cos(f * 4 * pi) * (0.003 + 0.006 * v)
      return [
        f * r,
        0.415 - 0.052 * row - v * (0.102 + 0.013 * row) + 0.021 * f * f * v + 0.004 * cos(f * 4 * pi) * v,
        0.207 + 0.014 * v + 0.014 * (1 - row) + fold - 0.021 * f * f + d,
      ]
    }
    mesh(
      body,
      surface(64, 10, (u, v) => frill(u, v)),
      row ? 0xffe0d7 : cream,
    )
    mesh(
      body,
      surface(64, 2, (u, v) => frill(u, 0.942 + 0.024 * v, 0.001)),
      0xe7b79d,
    )
    for (let i = 0; i < 8; i++)
      mesh(
        body,
        surface(8, 2, (u, v) => frill((i + u) / 8, 1 + 0.036 * sin(pi * u) * v)),
        cream,
      )
  }
  // Interlocking links rather than disconnected beads.
  const link = new T.TorusGeometry(0.0052, 0.00196, 5, 10)
  for (let i = -20; i <= 20; i++) {
    const k = i / 20
    const ring = mesh(
      body,
      link,
      i % 2 ? 0xfdb756 : 0xffdf90,
      0.15 * k,
      0.308 + 0.045 * k * k,
      0.252 - 0.059 * k * k,
    )
    ring.scale.x = 1.35
    ring.rotation.order = 'ZYX'
    ring.rotation.set(i % 2 ? 0.94 : -0.28, k * 0.51, Math.atan(0.6 * k), 'ZYX')
  }
  const gemRing = group(body, 0, 0.41, 0.224)
  gemRing.scale.setScalar(0.76)
  oval(gemRing, 0x67223b, 0, 0, -0.008, 0.036, 0.049, 0.01)
  oval(gemRing, 0xd37e3d, 0, 0, 0, 0.034, 0.048, 0.011)
  oval(gemRing, pale, 0, 0, 0.006, 0.03, 0.044, 0.01)
  oval(gemRing, 0x692039, 0, 0, 0.011, 0.024, 0.037, 0.009)
  oval(gemRing, 0xb7203b, 0, -0.004, 0.016, 0.022, 0.031, 0.009)
  oval(gemRing, 0xfc4e4a, 0, -0.016, 0.02, 0.018, 0.017, 0.004)
  gem(gemRing, 0xffab6e, 0.002, -0.024, 0.024, 0.012, 0.007, 0.002)
  oval(gemRing, 0xfffcdf, -0.008, 0.011, 0.024, 0.004, 0.008, 0.002).rotation.z = -0.36
  oval(gemRing, cream, -0.002, 0.018, 0.023, 0.002, 0.002, 0.002)
  for (const s of [-1, 1]) star(gemRing, 0, s * 0.048, 0.002, 0.009, pale)
}
function makeWand() {
  const g = new T.Group()
  cloth(g, leather, [
    [0.009, -0.626],
    [0.025, -0.581],
    [0.019, 0.19],
    [0.03, 0.57],
    [0.049, 0.68],
  ])
  for (const [r, y] of [
    [0.026, -0.577],
    [0.023, -0.135],
    [0.023, 0.11],
    [0.032, 0.44],
    [0.041, 0.54],
    [0.055, 0.619],
    [0.063, 0.66],
  ])
    cloth(g, gold, [
      [r, y],
      [r + 0.003, y + 0.018],
    ])
  gem(g, gold, 0, -0.626, 0, 0.026, 0.066, 0.026)
  for (const s of [-1, 1]) {
    tube(
      g,
      gold,
      [
        [0, 0.636, 0],
        [s * 0.11, 0.709, 0],
        [s * 0.156, 0.84, 0],
        [s * 0.125, 0.944, 0],
        [s * 0.071, 1.001, 0],
      ],
      0.015,
      18,
    )
    tube(
      g,
      pale,
      [
        [0, 0.56, 0],
        [s * 0.046, 0.696, 0],
        [s * 0.146, 0.74, 0],
        [s * 0.198, 0.78, 0],
      ],
      0.012,
    )
    gem(g, gold, s * 0.152, 0.853, 0, 0.03, 0.074, 0.03)
    gem(g, cream, s * 0.188, 0.782, 0, 0.024, 0.091, 0.014).rotation.z = -s * 0.56
  }
  gem(g, gold, 0, 0.681, 0, 0.044, 0.078, 0.041)
  star(g, 0, 1.016, 0, 0.057, pale)
  const orb = group(g, 0, 0.846, 0)
  const crystal = new T.MeshPhysicalMaterial({
    color: 0xff6821,
    emissive: 0xa21e0c,
    roughness: 0.15,
    metalness: 0.21,
    transparent: true,
    opacity: 0.98,
  })
  gem(orb, crystal, 0, 0, 0, 0.09, 0.14, 0.09)
  gem(orb, basic('#fff3a2'), 0, 0, 0, 0.052, 0.169, 0.054)
  for (let a = 0; a < 4; a++) {
    const facet = group(orb)
    facet.rotation.y = (a * pi) / 2
    star(facet, 0, 0, 0.087, 0.056, 0xfff9d8)
  }
  const light = glow(g, '#ff721b', 0.82, 0, 0.843, 0)
  return { g, orb, light, crystal }
}
export function regaliaKit(chest, head, hand, left) {
  const body = group(chest, 0, -0.248, 0.004)
  body.rotation.y = pi
  body.scale.set(0.768, 0.793, 0.643)
  const diadem = group(head, 0, 0.11, -0.009)
  diadem.rotation.y = pi
  diadem.scale.setScalar(0.513)
  crown(diadem)
  const cuffs = [hand, left].map((joint, i) => {
    const cuff = group(joint)
    cuff.name = i ? 'CuffL' : 'CuffR'
    cuff.rotation.z = i ? pi / 2 : -pi / 2
    cuff.scale.set(0.9, 0.77, 0.9)
    cloth(cuff, cream, [
      [0.058, -0.068],
      [0.054, -0.051],
      [0.047, -0.005],
      [0.046, 0.008],
      [0.026, 0.012],
    ])
    for (const [h, r] of [
      [-0.058, 0.057],
      [0.002, 0.047],
    ]) {
      cloth(cuff, gold, [
        [r + 0.001, h],
        [r, h + 0.005],
      ])
    }
    for (const s of [-1, 1]) {
      oval(cuff, gold, 0.046 * s, -0.024, 0, 0.007, 0.011, 0.009)
      oval(cuff, wine, 0.052 * s, -0.024, 0, 0.003, 0.007, 0.006)
    }
    return cuff
  })
  const comb = group(head, 0, 0.049, 0.16)
  comb.name = 'SunsetFiligree'
  comb.rotation.x = -0.28
  for (const s of [-1, 1]) {
    for (const q of [0, 0.009])
      tube(
        comb,
        q ? gold : pale,
        [
          [s * 0.104, 0.056, -0.062],
          [s * 0.082, 0.026 + q, -0.03],
          [s * 0.043, 0.004 + q, -0.007],
          [0, 0, 0],
        ],
        q ? 0.0012 : 0.002,
        20,
      )
    for (let j = 0; j < 3; j++) {
      const x = 0.02 + 0.024 * j
      star(comb, s * x, 0.003 + 0.005 * j * j, 0.003 - 0.0035 * j * j, 0.005 - j * 0.00045, pale)
    }
    const ribbon = group(comb)
    ribbon.rotation.z = s * 0.65
    oval(ribbon, wine, s * 0.022, 0, 0, 0.027, 0.012, 0.009)
    oval(ribbon, red, s * 0.022, 0, 0.006, 0.022, 0.009, 0.007)
  }
  star(comb, 0, 0, 0.008, 0.026, pale)
  oval(comb, gold, 0, 0, 0.014, 0.011, 0.013, 0.005)
  oval(comb, red, 0, 0, 0.018, 0.007, 0.009, 0.005)
  tube(
    comb,
    gold,
    [
      [0, 0, 0.003],
      [0, -0.024, 0.004],
      [0, -0.049, 0.006],
    ],
    0.0015,
  )
  jewel(comb, 0, -0.045, 0.006, 0.008)
  const cape = group(body, 0, 0.416, -0.05)
  const fall = (a, v, offset = 0) => {
    let q = (a - 0.5) * (4.4 - 1.59 * v),
      r = 0.21 + 0.297 * v + 0.046 * sin(7 * q + 0.81) * (0.15 + v) + offset
    return [
      r * sin(q) - 0.18 * v * v,
      -0.738 * v + 0.051 * cos(q * 5) * v ** 4 - 0.054 * absSin(q),
      -r * 0.75 * cos(q) - 0.05 * v * v,
    ]
  }
  function absSin(q) {
    return Math.abs(sin(q))
  }
  mesh(
    cape,
    surface(72, 22, (u, v) => fall(u, v)),
    0x8c1c38,
  )
  for (let v of [0.919, 0.965])
    mesh(
      cape,
      surface(72, 2, (u, t) => fall(u, v + t * 0.014, 0.004)),
      gold,
    )
  for (let u of [0, 0.985])
    mesh(
      cape,
      surface(2, 22, (t, v) => fall(u + t * 0.015, v, 0.004)),
      gold,
    )
  for (let i = 0; i < 11; i++) {
    let [x, y, z] = fall(0.055 + i * 0.089, 0.863, 0.009)
    star(cape, x, y, z, i % 2 ? 0.02 : 0.042, pale)
  }
  // The cape embroidery is sampled on the folded cloth itself.
  const line = (path, width = 0.004, color = gold) =>
    tube(
      cape,
      color,
      path.map(([u, v]) => fall(u, v, 0.009)),
      width,
      24,
    )
  for (let s of [-1, 1]) {
    const curve = (path, w = 0.004) =>
      line(
        path.map(([x, y]) => [0.5 + s * x, y]),
        w,
      )
    curve(
      [
        [0.483, 0.036],
        [0.371, 0.23],
        [0.211, 0.311],
        [0.082, 0.35],
        [0, 0.42],
      ],
      0.006,
    )
    curve(
      [
        [0.46, 0.062],
        [0.312, 0.274],
        [0.15, 0.36],
        [0.05, 0.41],
        [0, 0.48],
      ],
      0.003,
    )
    curve(
      [
        [0, 0.337],
        [0.028, 0.471],
        [0.124, 0.523],
        [0.031, 0.574],
        [0, 0.764],
      ],
      0.007,
    )
    curve(
      [
        [0, 0.407],
        [0.078, 0.394],
        [0.095, 0.486],
        [0.078, 0.61],
        [0, 0.677],
      ],
      0.003,
    )
    curve(
      [
        [0.467, 0.135],
        [0.437, 0.491],
        [0.386, 0.737],
        [0.232, 0.833],
        [0.153, 0.796],
      ],
      0.003,
    )
    for (let j = 0; j < 6; j++) {
      const [x, y, z] = fall(0.5 + s * (0.046 + j * 0.038), 0.349 - j * 0.007, 0.016)
      oval(cape, pale, x, y, z, 0.008)
    }
    const tail = group(cape, 0, 0, 0)
    for (let [a, b, col] of [
      [-1, 1, wine],
      [-0.95, -0.79, pale],
      [0.79, 0.95, gold],
    ]) {
      mesh(
        tail,
        surface(4, 26, (u, v) => {
          let d = a + u * (b - a)
          return [
            s * (0.103 + 0.216 * v + 0.046 * d + 0.096 * sin(4 * v)) - 0.12 * v,
            -0.111 - v * 0.559 + 0.031 * d,
            -0.119 - v * 0.342 - 0.12 * sin(v * 4) + d * 0.018 - (col === wine ? 0 : 0.003),
          ]
        }),
        col,
      )
    }
  }
  const [ex, ey, ez] = fall(0.5, 0.526, 0.024)
  star(cape, ex, ey, ez, 0.071, pale)
  jewel(cape, ex, ey, ez - 0.022, 0.026)
  regalia(body)
  const wand = makeWand()
  hand.add(wand.g)
  wand.g.position.set(0.062, -0.034, -0.003)
  wand.g.scale.setScalar(0.795)
  const fp = makeWand()
  const grip = group(fp.g, 0, 0.245, 0)
  oval(grip, cream, 0.037, -0.012, 0.006, 0.044, 0.079, 0.055)
  for (let j = 0; j < 4; j++) {
    const y = 0.052 - j * 0.033
    tube(
      grip,
      cream,
      [
        [0.061, y, -0.018],
        [0.029, y, -0.048],
        [-0.018, y, -0.043],
        [-0.035, y, -0.008],
        [-0.028, y - 0.009, 0.018],
      ],
      0.016,
      12,
    )
  }
  tube(
    grip,
    cream,
    [
      [0.048, 0.008, 0.033],
      [0.025, 0.037, 0.047],
      [-0.011, 0.058, 0.038],
      [-0.033, 0.054, 0.009],
    ],
    0.02,
    14,
  )
  const wrist = group(grip, 0.039, -0.048, 0.025)
  wrist.rotation.set(-0.98, 0, 0.41)
  cloth(wrist, cream, [
    [0.067, -0.13],
    [0.05, -0.06],
    [0.041, 0.026],
  ])
  cloth(wrist, 0x983047, [
    [0.119, -0.52],
    [0.085, -0.19],
    [0.069, -0.136],
  ])
  for (let y of [-0.16, -0.098]) {
    cloth(wrist, gold, [
      [0.084, y],
      [0.078, y + 0.017],
    ])
  }
  cloth(wrist, cream, [
    [0.083, -0.154],
    [0.076, -0.111],
    [0.079, -0.095],
  ])
  gem(wrist, gold, 0, -0.119, 0.081, 0.023, 0.036, 0.008)
  gem(wrist, wine, 0, -0.119, 0.087, 0.014, 0.025, 0.006)
  fp.g.scale.setScalar(0.53)
  fp.g.position.set(0.32, -0.49, -0.67)
  fp.g.rotation.z = -0.15
  fp.g.rotation.x = -0.18
  body.name = 'Regalia'
  diadem.name = 'Diadem'
  cape.name = 'Mantle'
  wand.g.name = 'Staff'
  wand.orb.name = 'Star'
  const parts = [body, diadem, wand.g, fp.g, comb, ...cuffs]
  for (const g of parts) bake(g)
  const cel = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `varying vec3 tint,n;
 void main(){n=normalMatrix*normal;tint=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 tint,n;
 void main(){
 vec3 N=normalize(n);if(N.z<0.)N=-N;
 float l=dot(N,normalize(vec3(.68,.73,.28)));
 vec3 value=tint*mix(vec3(.56,.385,.53),vec3(1.04,.96,.95),smoothstep(-.07,.008,l));
 value*=.89+.16*smoothstep(-.31,.72,l);
 value+=vec3(.027,.008,.012)*max(0.,1.-N.z);
 value=mix(value,tint*vec3(1.37,1.14,1.04)+vec3(.024,.009,.004),smoothstep(.79,.84,l));
 value=mix(value,vec3(1.,.56,.28),(1.-smoothstep(.1,.33,N.z))*max(0.,l)*.78);
 value=mix(vec3(.065,.012,.032),value,smoothstep(.024,.155,N.z));
 gl_FragColor=vec4(value,1.);
 #include <colorspace_fragment>
 }`,
  })
  for (const part of parts)
    part.traverse((o) => {
      if (o instanceof T.Mesh && o.material.vertexColors) o.material = cel
      if (o instanceof T.Mesh) o.receiveShadow = false
    })
  fp.g.traverse((o) => {
    if (o instanceof T.Mesh) {
      if (o.material.vertexColors) o.material = cel
      o.receiveShadow = false
      o.castShadow = false
    }
  })
  function pulse(t, charge, impact) {
    fp.g.rotation.x = -0.18 + 0.33 * charge - 0.48 * impact + 0.02 * cos(t * 3)
    for (let w of [wand, fp]) {
      w.orb.rotation.y = t * 1.5 + charge * 4
      w.light.scale.setScalar(0.76 + 0.105 * sin(3 * t) + 1.13 * charge)
    }
  }
  function tint(color) {
    for (const w of [wand, fp]) {
      w.crystal.color.set(color)
      w.crystal.emissive.set(color).multiplyScalar(0.44)
      w.light.material.color.set(color)
    }
  }
  return { fp: fp.g, staff: wand.g, pulse, tint, cape }
}
