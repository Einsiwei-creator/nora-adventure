import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, group, cos, sin, pi, surface, rng, clamp } from './util'

// Tapered locks swept along curves in the head's bind space. Each lock
// carries a broad painted highlight, narrow strands and a darker lower layer.
export function tresses(head) {
  const mass = group(head, 0, 0.11, 0.012)
  mass.name = 'LooseCurls'
  const random = rng(317)
  const locks = []
  function lock(points, r, angle, tone) {
    const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new V(x, y - 0.11, z - 0.012)))
    const colors = []
    const tangent = new V(),
      front = new V(),
      axis = new V()
    const shine = random() * 0.065
    const g = surface(10, 26, (u, v) => {
      const p = curve.getPoint(v)
      curve.getTangent(v, tangent)
      const a = angle + 0.28 * sin(v * 6)
      front.set(sin(a), 0, cos(a))
      axis.crossVectors(tangent, front).normalize()
      front.crossVectors(axis, tangent).normalize()
      const k = clamp((1 - v) * 2.3)
      const width = r * (0.21 + 0.82 * Math.pow(sin(pi * v), 0.55)) * Math.pow(k, 0.72)
      const q = u * pi * 2
      p.addScaledVector(axis, width * cos(q)).addScaledVector(front, width * 0.47 * sin(q))
      const hit = clamp(1 - Math.abs(v - 0.217 - shine + 0.03 * sin(q * 4)) * 11)
      const gloss = hit * hit * 0.16 + 0.011 * Math.sin(9 * q + v * 2)
      const color = tone * (0.63 + 0.37 * sin(q)) * (1 - v * 0.28)
      colors.push(0.53 * color + gloss, 0.031 * color + gloss * 0.2, 0.051 * color + gloss * 0.14)
      return p.toArray()
    })
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    locks.push(g)
  }
  // Back of the bob, growing from just below the part, fanned over the cape.
  for (let i = -8; i <= 8; i++) {
    const a = i * 0.194,
      r = 0.025 + random() * 0.013
    const offset = 0.01 * random(),
      length = random() * 0.069,
      k = i * 0.95
    lock(
      [
        [0.024 * sin(a), 0.208, 0.035 * cos(a)],
        [0.09 * sin(a), 0.166, 0.022 + 0.092 * cos(a)],
        [(0.107 + offset) * sin(a), 0.087, 0.021 + 0.113 * cos(a)],
        [(0.116 + offset) * sin(a + 0.08), 0.016, 0.043 + 0.098 * cos(a)],
        [(0.108 + 0.01 * cos(k)) * sin(a - 0.075), -0.058, 0.065 + 0.088 * cos(a)],
        [0.134 * sin(a - 0.1), -0.106 - length * 0.54, 0.099 + 0.11 * cos(a)],
        [0.122 * sin(a + 0.1) + 0.022 * sin(k), -0.171 - length, 0.121 + 0.087 * cos(a)],
      ],
      r,
      a,
      0.62 + 0.39 * random(),
    )
  }
  for (const s of [-1, 1]) {
    // Small independent waves frame the cheeks and fall in front of the collar.
    const curl = (pts, w, tone, angle = 2.24) =>
      lock(
        pts.map(([x, y, z]) => [s * x, y, z]),
        w,
        angle * s,
        tone,
      )
    curl(
      [
        [0.032, 0.196, -0.007],
        [0.091, 0.16, -0.03],
        [0.113, 0.097, -0.021],
        [0.111, 0.038, -0.033],
        [0.142, -0.009, -0.067],
        [0.119, -0.055, -0.096],
        [0.091, -0.089, -0.135],
        [0.107, -0.139, -0.157],
      ],
      0.031,
      0.95,
    )
    curl(
      [
        [0.037, 0.198, -0.016],
        [0.091, 0.152, -0.051],
        [0.094, 0.064, -0.051],
        [0.108, 0.023, -0.073],
        [0.098, -0.022, -0.091],
        [0.077, -0.049, -0.123],
        [0.085, -0.089, -0.154],
      ],
      0.021,
      1.06,
      2.7,
    )
    curl(
      [
        [0.039, 0.184, -0.026],
        [0.103, 0.155, -0.044],
        [0.111, 0.092, -0.03],
        [0.142, 0.037, -0.046],
        [0.158, 0.004, -0.052],
        [0.151, -0.022, -0.08],
        [0.136, -0.038, -0.11],
      ],
      0.008,
      0.96,
    )
    curl(
      [
        [0.089, 0.116, -0.026],
        [0.124, 0.065, -0.046],
        [0.137, 0.028, -0.065],
        [0.174, 0.004, -0.056],
        [0.189, 0.024, -0.046],
      ],
      0.0042,
      1.22,
    )
    curl(
      [
        [0.08, 0.141, -0.051],
        [0.093, 0.068, -0.053],
        [0.091, 0.017, -0.084],
        [0.118, -0.019, -0.115],
        [0.099, -0.049, -0.155],
      ],
      0.0044,
      1.24,
      2.9,
    )
  }
  lock(
    [
      [0.016, 0.21, -0.028],
      [0.016, 0.174, -0.085],
      [0.003, 0.134, -0.111],
      [-0.005, 0.089, -0.125],
      [-0.022, 0.063, -0.121],
    ],
    0.013,
    3.12,
    1.09,
  )
  lock(
    [
      [0.024, 0.209, -0.016],
      [0.004, 0.169, -0.096],
      [-0.025, 0.125, -0.112],
      [-0.051, 0.103, -0.106],
      [-0.064, 0.068, -0.102],
    ],
    0.004,
    3.2,
    1.12,
  )
  lock(
    [
      [0.027, 0.204, -0.039],
      [0.046, 0.175, -0.085],
      [0.056, 0.129, -0.103],
      [0.074, 0.081, -0.093],
      [0.088, 0.043, -0.086],
    ],
    0.006,
    3.02,
    0.96,
  )
  const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 lockNormal;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   lockNormal=normalMatrix*normal;`,
      )
    s.fragmentShader =
      'varying vec3 lockNormal;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec3 n=normalize(lockNormal);if(n.z<0.)n=-n;
   float light=dot(n,normalize(vec3(.68,.73,.35)));
   vec3 base=diffuseColor.rgb;
   base*=mix(vec3(.61,.35,.48),vec3(1.15,1.,1.),smoothstep(-.25,-.14,light));
   base+=vec3(.086,.016,.012)*smoothstep(.65,.74,light);
   base=mix(base,vec3(1.,.37,.23),.34*(1.-smoothstep(.03,.3,n.z))*max(light,0.));
   diffuseColor.rgb=mix(vec3(.075,.009,.022),base,smoothstep(.016,.128,n.z));`,
      )
  }
  const curls = new T.Mesh(mergeGeometries(locks), mat)
  mass.add(curls)
  return mass
}
