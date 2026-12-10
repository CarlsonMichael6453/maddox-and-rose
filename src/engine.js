'use strict';
/* =====================================================================
   Tiny WebGL2 engine: math, procedural geometry, glossy toy renderer
   ===================================================================== */
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angWrap = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
function lin(h) { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)]; }
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
function h3(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  return lerp(lerp(lerp(h3(X, Y, Z), h3(X + 1, Y, Z), u), lerp(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v),
    lerp(lerp(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), lerp(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w);
}
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vlen = a => Math.hypot(a[0], a[1], a[2]);
const vnorm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const M4 = {
  I: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return o;
  },
  T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  S: (x, y, z) => [x, 0, 0, 0, 0, y === undefined ? x : y, 0, 0, 0, 0, z === undefined ? x : z, 0, 0, 0, 0, 1],
  RX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  RY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  RZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  trs(p, r, s) {
    let m = M4.T(p[0], p[1], p[2]);
    if (r[1]) m = M4.mul(m, M4.RY(r[1]));
    if (r[0]) m = M4.mul(m, M4.RX(r[0]));
    if (r[2]) m = M4.mul(m, M4.RZ(r[2]));
    if (s && (s[0] !== 1 || s[1] !== 1 || s[2] !== 1)) m = M4.mul(m, M4.S(s[0], s[1], s[2]));
    return m;
  },
  ch(...ms) { let m = ms[0]; for (let i = 1; i < ms.length; i++) m = M4.mul(m, ms[i]); return m; },
  persp(f, a, n, fa) { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]; },
  ortho(l, r, b, t, n, f) { return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]; },
  look(e, t, u) {
    const z = vnorm(vsub(e, t)), x = vnorm(vcross(u, z)), y = vcross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -vdot(x, e), -vdot(y, e), -vdot(z, e), 1];
  },
  inv(a) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7],
      a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11,
      b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30,
      b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return M4.I(); d = 1 / d;
    return [(a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
      (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
      (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
      (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d];
  },
  pt(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
  dir(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; },
  nrm(m) {
    const a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]];
    const bc = vcross(b, c), ca = vcross(c, a), ab = vcross(a, b), s = vdot(a, bc) < 0 ? -1 : 1;
    return [bc[0] * s, bc[1] * s, bc[2] * s, ca[0] * s, ca[1] * s, ca[2] * s, ab[0] * s, ab[1] * s, ab[2] * s];
  },
  proj(vp, p) { const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13], w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; return [x / w, y / w, w]; },
};

/* ---------------------------- geometry ---------------------------- */
function P() { return { p: [], n: [], uv: [], i: [] }; }
function sphere(ws = 24, hs = 16) {
  const g = P();
  for (let y = 0; y <= hs; y++) {
    const th = y / hs * PI;
    for (let x = 0; x <= ws; x++) {
      const ph = x / ws * TAU, sx = -Math.cos(ph) * Math.sin(th), sy = Math.cos(th), sz = Math.sin(ph) * Math.sin(th);
      g.p.push(sx, sy, sz); g.n.push(sx, sy, sz); g.uv.push(x / ws, 1 - y / hs);
    }
  }
  for (let y = 0; y < hs; y++) for (let x = 0; x < ws; x++) { const a = y * (ws + 1) + x, b = a + ws + 1; g.i.push(a, b, a + 1, b, b + 1, a + 1); }
  return g;
}
// profile: [[r,y]] or [[r,y,nr,ny]] ascending; opt.jag(angle) offsets the first ring's y; opt.rm(angle,k) radius multiplier
function lathe(prof, seg = 24, a0 = 0, a1 = TAU, opt = {}) {
  const g = P(), n = prof.length, nr = [];
  for (let k = 0; k < n; k++) {
    const q = prof[k];
    if (q.length >= 4) { const l = Math.hypot(q[2], q[3]) || 1; nr.push([q[2] / l, q[3] / l]); continue; }
    const A = prof[Math.max(0, k - 1)], B = prof[Math.min(n - 1, k + 1)], tx = B[0] - A[0], ty = B[1] - A[1], l = Math.hypot(tx, ty) || 1;
    nr.push([ty / l, -tx / l]);
  }
  for (let k = 0; k < n; k++) {
    const r0 = prof[k][0], y0 = prof[k][1], nx = nr[k][0], ny = nr[k][1];
    for (let j = 0; j <= seg; j++) {
      const a = a0 + (a1 - a0) * j / seg, s = Math.sin(a), c = Math.cos(a);
      let r = r0, y = y0;
      if (opt.rm) r *= opt.rm(a, k);
      if (opt.jag && k === 0) y += opt.jag(a);
      g.p.push(r * s, y, r * c); g.n.push(nx * s, ny, nx * c); g.uv.push(j / seg, k / (n - 1));
    }
  }
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < seg; j++) { const a = k * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1; g.i.push(a, b, c, b, d, c); }
  return g;
}
function capsule(r, h, seg = 16, rs = 6) {
  const pr = [];
  for (let i = 0; i <= rs; i++) { const a = -PI / 2 + i / rs * PI / 2; pr.push([r * Math.cos(a), -h / 2 + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  for (let i = 0; i <= rs; i++) { const a = i / rs * PI / 2; pr.push([r * Math.cos(a), h / 2 + r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  return lathe(pr, seg);
}
function cyl(rb, rt, h, seg = 16, caps = true) {
  const y0 = -h / 2, y1 = h / 2, sl = Math.atan2(rb - rt, h), nr = Math.cos(sl), ny = Math.sin(sl), pr = [];
  if (caps) pr.push([0, y0, 0, -1], [rb, y0, 0, -1]);
  pr.push([rb, y0, nr, ny], [rt, y1, nr, ny]);
  if (caps) pr.push([rt, y1, 0, 1], [0, y1, 0, 1]);
  return lathe(pr, seg);
}
function rbox(w, h, d, r = 0.02, seg = 0) {
  const H = [w / 2, h / 2, d / 2]; r = Math.max(0.0005, Math.min(r, H[0], H[1], H[2]) * 0.999);
  if (!seg) seg = r > 0.06 ? 3 : r > 0.02 ? 2 : 1;
  const I = H.map(v => v - r);
  const coords = ax => { const c = [], ii = I[ax]; for (let s = 0; s <= seg; s++) c.push(-ii - r * Math.sin((1 - s / seg) * PI / 2)); for (let s = 0; s <= seg; s++) c.push(ii + r * Math.sin(s / seg * PI / 2)); return c; };
  const C = [coords(0), coords(1), coords(2)], g = P();
  const faces = [[0, 1, 1, 2], [0, -1, 2, 1], [1, 1, 2, 0], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 1, 0]];
  for (const [A, s, U, Vv] of faces) {
    const cu = C[U], cv = C[Vv], base = g.p.length / 3, nu = cu.length;
    for (let j = 0; j < cv.length; j++) for (let i = 0; i < nu; i++) {
      const q = [0, 0, 0]; q[A] = s * H[A]; q[U] = cu[i]; q[Vv] = cv[j];
      const cl = [clamp(q[0], -I[0], I[0]), clamp(q[1], -I[1], I[1]), clamp(q[2], -I[2], I[2])];
      let dx = q[0] - cl[0], dy = q[1] - cl[1], dz = q[2] - cl[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      g.p.push(cl[0] + dx * r, cl[1] + dy * r, cl[2] + dz * r); g.n.push(dx, dy, dz); g.uv.push(i / (nu - 1), j / (cv.length - 1));
    }
    for (let j = 0; j < cv.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = base + j * nu + i, b = a + 1, c = a + nu, d = c + 1; g.i.push(a, b, c, b, d, c); }
  }
  return g;
}
function torus(R, r, seg = 24, ts = 10, arc = TAU) {
  const g = P();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg * arc, cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= ts; j++) { const v = j / ts * TAU, cv = Math.cos(v), sv = Math.sin(v); g.p.push((R + r * cv) * cu, r * sv, (R + r * cv) * su); g.n.push(cv * cu, sv, cv * su); g.uv.push(i / seg, j / ts); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < ts; j++) { const a = i * (ts + 1) + j, b = a + ts + 1; g.i.push(a, a + 1, b, b, a + 1, b + 1); }
  return g;
}
function bez(p0, p1, p2, p3, n = 10) {
  const o = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; o.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1], a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2]]); }
  return o;
}
// tube along points; rad(t); elliptical cross-section (flat) oriented by up(k,p)
function tube(pts, rad, o = {}) {
  const seg = o.seg || 8, flat = o.flat ?? 1, g = P(), n = pts.length, T = [], N = [], B = [];
  for (let k = 0; k < n; k++) T.push(vnorm(vsub(pts[Math.min(n - 1, k + 1)], pts[Math.max(0, k - 1)])));
  let prev = null;
  for (let k = 0; k < n; k++) {
    let u = o.up ? o.up(k, pts[k]) : (prev || (Math.abs(T[k][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    let nn = vsub(u, vmul(T[k], vdot(u, T[k]))); if (vlen(nn) < 1e-6) nn = prev || [1, 0, 0]; nn = vnorm(nn); prev = nn;
    N.push(nn); B.push(vcross(T[k], nn));
  }
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), r = rad(t), p = pts[k];
    for (let j = 0; j <= seg; j++) {
      const a = j / seg * TAU, c = Math.cos(a), s = Math.sin(a);
      const off = vadd(vmul(B[k], c * r), vmul(N[k], s * r * flat)), nm = vnorm(vadd(vmul(B[k], c * flat), vmul(N[k], s)));
      g.p.push(p[0] + off[0], p[1] + off[1], p[2] + off[2]); g.n.push(nm[0], nm[1], nm[2]); g.uv.push(j / seg, t);
    }
  }
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < seg; j++) { const a = k * (seg + 1) + j, b = a + seg + 1, c = a + 1, d = b + 1; g.i.push(a, b, c, b, d, c); }
  const r0 = rad(0);
  if (o.cap0 !== false && r0 > 1e-4) {
    const ap = vsub(pts[0], vmul(T[0], r0 * 0.6)), ai = g.p.length / 3;
    g.p.push(...ap); g.n.push(-T[0][0], -T[0][1], -T[0][2]); g.uv.push(0.5, 0);
    for (let j = 0; j < seg; j++) g.i.push(ai, j, j + 1);
  }
  const r1 = rad(1);
  if (o.cap1 && r1 > 1e-4) {
    const L = n - 1, ap = vadd(pts[L], vmul(T[L], r1 * 0.6)), ai = g.p.length / 3, base = L * (seg + 1);
    g.p.push(...ap); g.n.push(...T[L]); g.uv.push(0.5, 1);
    for (let j = 0; j < seg; j++) g.i.push(ai, base + j + 1, base + j);
  }
  return g;
}
function ico(sub = 1) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(vnorm);
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const cache = {}, nf = [];
    const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (cache[k] !== undefined) return cache[k]; v.push(vnorm(vmul(vadd(v[a], v[b]), 0.5))); return cache[k] = v.length - 1; };
    for (const [a, b, c] of f) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    f = nf;
  }
  const g = P(); for (const q of v) { g.p.push(...q); g.n.push(...q); g.uv.push(0, 0); } for (const q of f) g.i.push(...q); return g;
}
function mapP(g, fn) { const o = { p: g.p.slice(), n: g.n.slice(), uv: g.uv.slice(), i: g.i.slice() }; for (let k = 0; k < o.p.length; k += 3) { const r = fn(o.p[k], o.p[k + 1], o.p[k + 2]); o.p[k] = r[0]; o.p[k + 1] = r[1]; o.p[k + 2] = r[2]; } return o; }
function flatG(g) {
  const o = P();
  for (let k = 0; k < g.i.length; k += 3) {
    const a = g.i[k] * 3, b = g.i[k + 1] * 3, c = g.i[k + 2] * 3;
    const A = [g.p[a], g.p[a + 1], g.p[a + 2]], B = [g.p[b], g.p[b + 1], g.p[b + 2]], C = [g.p[c], g.p[c + 1], g.p[c + 2]];
    const nn = vnorm(vcross(vsub(B, A), vsub(C, A)));
    for (const q of [A, B, C]) { o.p.push(...q); o.n.push(...nn); o.uv.push(0, 0); }
    o.i.push(k, k + 1, k + 2);
  }
  return o;
}
function cull(g, keep) {
  const o = { p: g.p, n: g.n, uv: g.uv, i: [] };
  for (let k = 0; k < g.i.length; k += 3) {
    const a = g.i[k] * 3, b = g.i[k + 1] * 3, c = g.i[k + 2] * 3;
    if (keep((g.p[a] + g.p[b] + g.p[c]) / 3, (g.p[a + 1] + g.p[b + 1] + g.p[c + 1]) / 3, (g.p[a + 2] + g.p[b + 2] + g.p[c + 2]) / 3)) o.i.push(g.i[k], g.i[k + 1], g.i[k + 2]);
  }
  return o;
}
function flipG(g) { const o = { p: g.p.slice(), n: g.n.map(v => -v), uv: g.uv.slice(), i: [] }; for (let k = 0; k < g.i.length; k += 3) o.i.push(g.i[k], g.i[k + 2], g.i[k + 1]); return o; }
function disc(r, seg = 48) {
  const g = P(); g.p.push(0, 0, 0); g.n.push(0, 1, 0); g.uv.push(0.5, 0.5);
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; g.p.push(x, 0, z); g.n.push(0, 1, 0); g.uv.push(x / r * 0.5 + 0.5, -z / r * 0.5 + 0.5); }
  for (let i = 0; i < seg; i++) g.i.push(0, i + 1, i + 2);
  return g;
}
// adds a quad a,b,c,d (3D points) with normal n, choosing winding so the face looks along n
function quadN(g, a, b, c, d, n, uvs) {
  const base = g.p.length / 3;
  for (const q of [a, b, c, d]) { g.p.push(q[0], q[1], q[2]); g.n.push(n[0], n[1], n[2]); }
  const U = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const q of U) g.uv.push(q[0], q[1]);
  const f = vdot(vcross(vsub(b, a), vsub(c, a)), n) >= 0;
  if (f) g.i.push(base, base + 1, base + 2, base, base + 2, base + 3); else g.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
  return g;
}
function shoelace(pts) { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
// convex polygon [[x,z]] -> flat face at y
function polyFace(pts, y, up = true) {
  const g = P(); let cx = 0, cz = 0; for (const q of pts) { cx += q[0]; cz += q[1]; } cx /= pts.length; cz /= pts.length;
  const ny = up ? 1 : -1; g.p.push(cx, y, cz); g.n.push(0, ny, 0); g.uv.push(0.5, 0.5);
  for (const q of pts) { g.p.push(q[0], y, q[1]); g.n.push(0, ny, 0); g.uv.push(0, 0); }
  const S = shoelace(pts), n = pts.length;
  for (let k = 0; k < n; k++) { const a = 1 + k, b = 1 + (k + 1) % n; if ((S > 0) === up) g.i.push(0, b, a); else g.i.push(0, a, b); }
  return g;
}
function polyNormals(pts) { const S = shoelace(pts), o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; o.push(S > 0 ? [dz / l, -dx / l] : [-dz / l, dx / l]); } return o; }
function polySides(pts, y0, y1) {
  const g = P(), ns = polyNormals(pts);
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], n = [ns[i][0], 0, ns[i][1]]; quadN(g, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n); }
  return g;
}
// gear ring in XY plane (axis z)
function gear(Rb, Rt, teeth, th, hole) {
  const g = P(), pts = [], Pd = TAU / teeth;
  for (let t = 0; t < teeth; t++) { const a = t * Pd; for (const [f, r] of [[0, Rb], [0.12, Rt], [0.42, Rt], [0.54, Rb], [0.77, Rb]]) pts.push([a + f * Pd, r]); }
  const n = pts.length, z0 = -th / 2, z1 = th / 2;
  const add = (x, y, z, nx, ny, nz) => { g.p.push(x, y, z); g.n.push(nx, ny, nz); g.uv.push(0, 0); return g.p.length / 3 - 1; };
  for (const [z, nz] of [[z1, 1], [z0, -1]]) {
    const base = g.p.length / 3;
    for (let i = 0; i < n; i++) { const [a, r] = pts[i]; add(Math.cos(a) * r, Math.sin(a) * r, z, 0, 0, nz); add(Math.cos(a) * hole, Math.sin(a) * hole, z, 0, 0, nz); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, o0 = base + i * 2, i0 = o0 + 1, o1 = base + j * 2, i1 = o1 + 1; if (nz > 0) g.i.push(o0, o1, i0, o1, i1, i0); else g.i.push(o0, i0, o1, o1, i0, i1); }
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [a0, r0] = pts[i], [a1, r1] = pts[j];
    const A = [Math.cos(a0) * r0, Math.sin(a0) * r0], B = [Math.cos(a1) * r1, Math.sin(a1) * r1];
    let nx = B[1] - A[1], ny = -(B[0] - A[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const q0 = add(A[0], A[1], z0, nx, ny, 0), q1 = add(B[0], B[1], z0, nx, ny, 0), q2 = add(B[0], B[1], z1, nx, ny, 0), q3 = add(A[0], A[1], z1, nx, ny, 0);
    g.i.push(q0, q1, q2, q0, q2, q3);
    const H0 = [Math.cos(a0) * hole, Math.sin(a0) * hole], H1 = [Math.cos(a1) * hole, Math.sin(a1) * hole];
    const h0 = add(H0[0], H0[1], z0, -Math.cos(a0), -Math.sin(a0), 0), h1 = add(H1[0], H1[1], z0, -Math.cos(a1), -Math.sin(a1), 0), h2 = add(H1[0], H1[1], z1, -Math.cos(a1), -Math.sin(a1), 0), h3_ = add(H0[0], H0[1], z1, -Math.cos(a0), -Math.sin(a0), 0);
    g.i.push(h0, h3_, h2, h0, h2, h1);
  }
  return g;
}
// crescent strip in XZ plane (for slash fx). u along arc, v across (0 inner -> 1 outer)
function crescent(r0, r1, a0, a1, seg = 32) {
  const g = P();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = lerp(a0, a1, t), s = Math.sin(a), c = Math.cos(a);
    const w = Math.sin(PI * t) ** 0.7, ri = lerp(r1, r0, w);
    g.p.push(s * ri, 0, c * ri); g.n.push(0, 1, 0); g.uv.push(t, 0);
    g.p.push(s * r1, 0, c * r1); g.n.push(0, 1, 0); g.uv.push(t, 1);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; g.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return g;
}

/* --------------------------- mesh builder --------------------------- */
// vertex: pos3 nrm3 col4(rgb,gloss) mat4(emis,sss,metal,sway) uvk3(u,v,kind)  = 17 floats
const mat = (hex, o = {}) => ({ c: Array.isArray(hex) ? hex : lin(hex), g: o.g ?? 0.35, e: o.e ?? 0, s: o.s ?? 0, m: o.m ?? 0, w: o.w ?? 0, k: o.k ?? 0 });
class MB {
  constructor() { this.v = []; this.ix = []; this.n = 0; }
  add(g, m, mt, cf) {
    m = m || M4.I(); mt = mt || mat('#888888');
    const nm = M4.nrm(m), det = vdot([m[0], m[1], m[2]], vcross([m[4], m[5], m[6]], [m[8], m[9], m[10]]));
    const base = this.n, cnt = g.p.length / 3, v = this.v, P_ = g.p, N_ = g.n, U = g.uv;
    const sw = mt.w, swf = typeof sw === 'function';
    for (let q = 0; q < cnt; q++) {
      const x = P_[q * 3], y = P_[q * 3 + 1], z = P_[q * 3 + 2];
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12], wy = m[1] * x + m[5] * y + m[9] * z + m[13], wz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const ax = N_[q * 3], ay = N_[q * 3 + 1], az = N_[q * 3 + 2];
      let nx = nm[0] * ax + nm[3] * ay + nm[6] * az, ny = nm[1] * ax + nm[4] * ay + nm[7] * az, nz = nm[2] * ax + nm[5] * ay + nm[8] * az;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const u = U[q * 2] || 0, vv = U[q * 2 + 1] || 0;
      let col = mt.c; if (cf) { const r = cf(wx, wy, wz, nx, ny, nz, x, y, z, u, vv); if (r) col = r; }
      v.push(wx, wy, wz, nx, ny, nz, col[0], col[1], col[2], mt.g, mt.e, mt.s, mt.m, swf ? sw(wx, wy, wz, x, y, z, vv) : sw, u, vv, mt.k);
    }
    const ix = this.ix, I = g.i;
    if (det >= 0) for (let q = 0; q < I.length; q++) ix.push(base + I[q]);
    else for (let q = 0; q < I.length; q += 3) ix.push(base + I[q], base + I[q + 2], base + I[q + 1]);
    this.n += cnt; return this;
  }
}

/* ------------------------------ node graph ------------------------------ */
class Node {
  constructor(par, p) { this.p = p ? p.slice() : [0, 0, 0]; this.r = [0, 0, 0]; this.s = [1, 1, 1]; this.ch = []; this.items = []; this.w = M4.I(); this.vis = true; if (par) par.ch.push(this); }
  add(mesh, o = {}) { const it = Object.assign({ mesh }, o); this.items.push(it); return it; }
}
function nodeUpdate(n, pw) { const l = M4.trs(n.p, n.r, n.s); n.w = pw ? M4.mul(pw, l) : l; for (const c of n.ch) nodeUpdate(c, n.w); }
function nodeCollect(n, F, extra) {
  if (!n.vis) return;
  for (const it of n.items) {
    const d = { mesh: it.mesh, m: n.w, decal: it.decal, dxf: it.dxf, ds: it.ds, tint: it.tint || (extra && extra.tint), flash: (extra && extra.flash) || 0, cast: it.cast };
    if (it.fx) { d.mode = 1; F.fx.push(d); } else F.opaque.push(d);
  }
  for (const c of n.ch) nodeCollect(c, F, extra);
}

/* ------------------------------- renderer ------------------------------- */
const SKY_GLSL = `
uniform vec3 uMoonDir;
vec3 skyCol(vec3 d){
  float y=d.y;
  vec3 hor=vec3(0.215,0.22,0.265), zen=vec3(0.07,0.075,0.1), aby=vec3(0.022,0.02,0.03);
  vec3 c=y>0.0?mix(hor,zen,pow(clamp(y,0.0,1.0),0.55)):mix(hor,aby,pow(clamp(-y,0.0,1.0),0.42));
  c+=vec3(0.16,0.03,0.05)*pow(clamp(-y,0.0,1.0),1.6)*0.32;
  float m=max(dot(d,uMoonDir),0.0);
  c+=vec3(0.75,0.8,0.95)*pow(m,180.0)*2.0+vec3(0.22,0.24,0.32)*pow(m,8.0)*0.6;
  return c;
}`;
const LIT_GLSL = `
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
float shadowF(float ndl){
  vec3 p=vS.xyz/vS.w*0.5+0.5;
  if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z>1.0) return 1.0;
  float b=0.0006+0.0014*(1.0-clamp(ndl,0.0,1.0)); float s=0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s+=texture(uShadow,vec3(p.xy+vec2(float(x),float(y))*uSTex*1.3,p.z-b));
  return s/9.0;
}
vec3 shade(vec3 N,vec3 V,vec3 base,float gloss,float emis,float sss,float metal){
  float ndl=dot(N,uSunDir); float sh=shadowF(ndl);
  float wrap=sss*0.5; float diff=clamp((ndl+wrap)/(1.0+wrap),0.0,1.0); diff=diff*diff*(3.0-2.0*diff);
  vec3 kd=base*(1.0-metal); float nv=max(dot(N,V),0.0);
  vec3 F0=mix(vec3(0.05),base,metal); vec3 Fr=F0+(1.0-F0)*pow(1.0-nv,5.0);
  float shin=exp2(2.0+gloss*9.0); float nrmz=(shin+2.0)/8.0;
  vec3 amb=mix(uGndCol,uSkyCol,N.y*0.5+0.5);
  vec3 col=kd*amb*(1.0+sss*0.25);
  vec3 sunC=uSunCol*sh;
  col+=kd*sunC*diff;
  if(sss>0.0){ float t=1.0-abs(ndl); col+=base*vec3(1.0,0.32,0.22)*t*t*sss*0.2*sunC; }
  vec3 H=normalize(uSunDir+V);
  col+=Fr*pow(max(dot(N,H),0.0),shin)*nrmz*sunC*step(0.0,ndl)*gloss;
  vec3 R=reflect(-V,N);
  vec3 env=skyCol(R)*1.6+vec3(0.9,0.95,1.05)*smoothstep(0.72,0.95,R.y)*1.1+vec3(1.0,0.75,0.55)*smoothstep(0.85,0.98,dot(R,normalize(vec3(-0.7,0.35,0.6))))*0.9;
  col+=env*Fr*gloss*gloss*1.25;
  for(int i=0;i<8;i++){
    if(i>=uNL) break;
    vec3 Lv=uLP[i].xyz-vW; float d=length(Lv); vec3 L=Lv/max(d,1e-4);
    float att=clamp(1.0-d/uLP[i].w,0.0,1.0); att*=att;
    vec3 lc=uLC[i].rgb*uLC[i].a*att;
    float nl=clamp((dot(N,L)+wrap)/(1.0+wrap),0.0,1.0);
    col+=kd*lc*nl;
    vec3 Hl=normalize(L+V);
    col+=Fr*pow(max(dot(N,Hl),0.0),shin)*nrmz*lc*gloss*step(0.0,dot(N,L))*1.2;
  }
  float rim=pow(1.0-nv,3.0);
  col+=uRimCol*rim*(0.35+0.65*clamp(N.y*0.5+0.5,0.0,1.0))*(0.45+gloss*0.55)*(1.0-metal*0.5);
  col+=base*emis;
  return col;
}
vec4 finish(vec3 col,vec3 V){
  col=mix(col,vec3(2.4,2.2,2.0),uFlash);
  float dist=length(vW-uCam);
  float fog=1.0-exp(-max(dist-uFog.x,0.0)*uFog.y);
  fog=max(fog,smoothstep(-2.0,-30.0,vW.y)*0.97);
  col=mix(col,skyCol(-V),clamp(fog,0.0,1.0));
  return vec4(pow(aces(col*uExpo),vec3(1.0/2.2)),1.0);
}`;
const MAIN_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol; layout(location=3) in vec4 aMat; layout(location=4) in vec3 aUVK;
uniform mat4 uModel, uVP, uSVP; uniform mat3 uNM; uniform float uTime;
out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vM; out vec3 vL; out vec2 vUV; flat out float vK; out vec4 vS;
void main(){
  vec4 w=uModel*vec4(aPos,1.0);
  if(aMat.w>0.0){ float ph=uTime*1.7+w.x*0.45+w.z*0.35; w.x+=sin(ph)*aMat.w*0.05; w.z+=cos(ph*0.83)*aMat.w*0.04; w.y+=sin(ph*1.3)*aMat.w*0.012; }
  vW=w.xyz; vN=uNM*aNrm; vC=aCol; vM=aMat; vL=aPos; vUV=aUVK.xy; vK=aUVK.z; vS=uSVP*w;
  gl_Position=uVP*w;
}`;
const MAIN_FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec4 vC; in vec4 vM; in vec3 vL; in vec2 vUV; flat in float vK; in vec4 vS;
uniform vec3 uCam, uSunDir, uSunCol, uSkyCol, uGndCol, uRimCol;
uniform float uTime, uExpo, uSTex; uniform vec2 uFog;
uniform sampler2DShadow uShadow; uniform sampler2D uDecal; uniform vec4 uDecalXf;
uniform int uNL; uniform vec4 uLP[8]; uniform vec4 uLC[8];
uniform vec4 uTint; uniform float uFlash; uniform int uMode; uniform vec3 uGhost;
out vec4 o;
${SKY_GLSL}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
${LIT_GLSL}
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(uCam-vW);
  vec3 base=vC.rgb; float gloss=vC.a, emis=vM.x, sss=vM.y, metal=vM.z;
  int k=int(vK+0.5);
  if(k==1){
    vec2 fuv=vL.xy*uDecalXf.xy+uDecalXf.zw;
    float m=smoothstep(0.1,0.36,normalize(vL).z);
    vec4 d=texture(uDecal,fuv);
    base=mix(base,pow(d.rgb,vec3(2.2)),d.a*m);
    gloss=mix(gloss,0.9,d.a*m*0.6);
  } else if(k==2){
    float a=atan(vL.z,vL.x);
    float t=sin(vL.y*50.0+sin(a*3.0+vL.y*26.0)*2.4)*cos(a*4.0-vL.y*24.0);
    float t2=sin(a*7.0+vL.y*95.0+sin(a*2.0)*3.0);
    float t3=vn(vec2(a*3.0,vL.y*60.0));
    float ink=smoothstep(0.18,0.4,t)+smoothstep(0.78,0.95,t2)*0.7+smoothstep(0.62,0.75,t3)*0.5;
    base=mix(base,vec3(0.03,0.034,0.045),clamp(ink,0.0,0.86));
  } else if(k==3){
    float a=atan(vL.z,vL.x)*0.052;
    vec2 q=vec2(a+vL.y,a-vL.y)*44.0; vec2 w=fwidth(q); vec2 f=abs(fract(q)-0.5);
    float line=max(1.0-smoothstep(0.0,0.1+w.x,0.5-f.x),1.0-smoothstep(0.0,0.1+w.y,0.5-f.y));
    line=mix(line,0.45,clamp(max(w.x,w.y)*1.1,0.0,1.0));
    base=mix(base,vec3(0.012,0.008,0.012),line*0.93);
  } else if(k==8){
    float pw=0.34; float row=floor(vW.z/pw); float xx=vW.x+hash(vec2(row,7.13))*3.0; float pl=2.2;
    float col=floor(xx/pl); float fx=fract(xx/pl), fz=fract(vW.z/pw); float id=hash(vec2(row,col));
    vec2 w=fwidth(vec2(xx/pl,vW.z/pw));
    float sz=smoothstep(0.0,0.035+w.y,fz)*smoothstep(1.0,0.965-w.y,fz);
    float sx=smoothstep(0.0,0.008+w.x,fx)*smoothstep(1.0,0.992-w.x,fx);
    float g=vn(vec2(xx*1.3,vW.z*14.0+id*31.0));
    float grain=0.78+0.34*g+0.1*sin(xx*7.0+g*5.0+id*10.0)+0.06*sin(vW.z*90.0+xx*2.0);
    base*=(0.7+0.55*id)*grain; base*=mix(0.22,1.0,sz*sx);
    float ex=min(fx,1.0-fx)*pl; float nl=length(vec2(ex-0.07,abs(fz-0.5)*pw-0.085));
    base=mix(base,vec3(0.05,0.045,0.05),(1.0-smoothstep(0.012,0.02,nl))*0.85);
    float wear=vn(vW.xz*0.7); base*=0.85+0.3*wear;
    gloss*=mix(0.55,1.0,id)*(0.7+0.3*wear);
  } else if(k==9){
    vec2 uv=abs(N.y)>0.6?vW.xz:(abs(N.x)>0.6?vW.zy:vW.xy); uv*=vec2(2.0,2.6);
    float r=floor(uv.y); uv.x+=mod(r,2.0)*0.5; vec2 f=fract(uv), id=floor(uv); float h=hash(id);
    vec2 w=fwidth(uv);
    float e=min(min(f.x,1.0-f.x)/(1.0+w.x*6.0),min(f.y,1.0-f.y)/(1.0+w.y*6.0));
    float mortar=smoothstep(0.02,0.07,e);
    base=base*(0.72+0.45*h)*(0.82+0.36*vn(uv*5.0)); base=mix(base*0.28,base,mortar);
  } else if(k==6){
    vec2 p=(vUV-0.5)*2.0; float r=length(p); float a=atan(p.x,p.y);
    float a12=abs(fract(a/6.28318*12.0+0.5)-0.5)*12.0; float a60=abs(fract(a/6.28318*60.0+0.5)-0.5)*60.0;
    float tick=(1.0-smoothstep(0.035,0.06,a12/12.0*6.28318*r))*step(0.64,r)*step(r,0.84);
    tick=max(tick,(1.0-smoothstep(0.012,0.022,a60/60.0*6.28318*r))*step(0.77,r)*step(r,0.84));
    float ring=smoothstep(0.86,0.875,r)*(1.0-smoothstep(0.955,0.97,r))+smoothstep(0.585,0.6,r)*(1.0-smoothstep(0.615,0.63,r));
    float hub=1.0-smoothstep(0.07,0.09,r);
    float rose=smoothstep(0.35,0.36,r)*(1.0-smoothstep(0.37,0.38,r))+(1.0-smoothstep(0.0,0.02,abs(sin(a*4.0))*r))*step(r,0.5)*0.6;
    float ink=clamp(tick+ring+hub+rose*0.7,0.0,1.0);
    float lum=dot(base,vec3(0.3,0.6,0.1));
    vec3 inkC=lum>0.08?vec3(0.03,0.025,0.02):vec3(0.55,0.4,0.16);
    base=mix(base,inkC,ink); emis*=(1.0-ink*0.9); metal=mix(metal,lum>0.08?0.0:1.0,ink); gloss=mix(gloss,0.85,ink);
  } else if(k==10){
    vec2 p=(vUV-vec2(0.5,0.35))*vec2(2.0,1.4); float r=length(p); float a=atan(p.y,p.x);
    float s=sin(a*3.0+r*9.0-uTime*2.4)*0.5+0.5; float n=vn(vec2(a*2.0+uTime*0.3,r*5.0-uTime*1.1));
    base=base*(0.45+1.0*s*n)+vec3(1.0,0.6,0.45)*pow(clamp(1.0-r,0.0,1.0),3.0)*1.5;
  } else if(k==11){
    float n=vn(vec2(vL.x*9.0+vL.z*7.0,vL.y*9.0-uTime*0.6));
    emis*=0.75+0.5*n;
  }
  base*=uTint.rgb;
  if(uMode==1){
    vec3 c=base*emis;
    if(k==4){
      vec2 g=abs(fract(vUV*vec2(9.0,6.0))-0.5); float grid=smoothstep(0.4,0.5,max(g.x,g.y));
      float scan=0.5+0.5*sin(vUV.y*70.0-uTime*7.0); vec2 e2=abs(vUV-0.5); float edge=smoothstep(0.43,0.5,max(e2.x,e2.y));
      float circ=vn(floor(vUV*vec2(18.0,12.0))+floor(uTime*3.0)); circ=step(0.72,circ)*0.8;
      c=base*(0.22+grid*0.6+edge*1.6+scan*0.12+circ)*emis;
    } else if(k==7){
      float u=vUV.x, v=vUV.y;
      float a=smoothstep(0.0,0.5,v)*(0.3+0.7*smoothstep(0.0,0.9,u))*(1.0-smoothstep(0.92,1.0,u));
      a+=smoothstep(0.82,0.97,v)*(1.0-smoothstep(0.97,1.0,v))*1.5*smoothstep(0.0,0.6,u);
      c=base*a*emis;
    } else if(k==12){
      float r=length(vUV-0.5)*2.0; c=base*emis*(smoothstep(1.0,0.6,r)*0.6+smoothstep(0.7,0.95,r)*(1.0-smoothstep(0.95,1.0,r))*1.5);
    }
    o=vec4(c*uTint.a,0.0); return;
  }
  if(uMode==2){ float r=pow(1.0-abs(dot(N,V)),1.6); o=vec4(uGhost*(0.1+r*1.3)*uTint.a,0.0); return; }
  o=finish(shade(N,V,base,gloss,emis,sss,metal),V);
}`;
const DEPTH_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=3) in vec4 aMat;
uniform mat4 uModel, uLVP; uniform float uTime;
void main(){ vec4 w=uModel*vec4(aPos,1.0);
  if(aMat.w>0.0){ float ph=uTime*1.7+w.x*0.45+w.z*0.35; w.x+=sin(ph)*aMat.w*0.05; w.z+=cos(ph*0.83)*aMat.w*0.04; }
  gl_Position=uLVP*w; }`;
const DEPTH_FS = `#version 300 es
precision mediump float; void main(){}`;
const SKY_VS = `#version 300 es
uniform mat4 uInvVP; uniform vec3 uCam; out vec3 vD;
void main(){ vec2 p=vec2(gl_VertexID==1?3.0:-1.0, gl_VertexID==2?3.0:-1.0);
  vec4 w=uInvVP*vec4(p,1.0,1.0); vD=w.xyz/w.w-uCam; gl_Position=vec4(p,0.0,1.0); }`;
const SKY_FS = `#version 300 es
precision highp float; in vec3 vD; out vec4 o; uniform float uExpo, uTime;
${SKY_GLSL}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d);
  vec2 q=d.xz/(abs(d.y)+0.25)*2.0; float n=vn(q+uTime*0.02)*0.6+vn(q*2.3-uTime*0.03)*0.4;
  c*=0.85+0.3*n*smoothstep(0.0,-0.5,d.y)+0.2*n*smoothstep(0.0,0.4,d.y);
  o=vec4(pow(aces(c*uExpo),vec3(1.0/2.2)),1.0); }`;
const SP_VS = `#version 300 es
layout(location=0) in vec3 aC; layout(location=1) in vec2 aQ; layout(location=2) in vec4 aCol; layout(location=3) in vec3 aP;
uniform mat4 uVP; uniform vec3 uR, uU;
out vec2 vQ; out vec4 vCol; flat out float vMd;
void main(){ float c=cos(aP.y), s=sin(aP.y); vec2 q=vec2(aQ.x*c-aQ.y*s,aQ.x*s+aQ.y*c)*aP.x; int m=int(aP.z+0.5);
  vec3 p=(m==1||m==3||m==5)?aC+vec3(q.x,0.0,q.y):aC+uR*q.x+uU*q.y;
  gl_Position=uVP*vec4(p,1.0); vQ=aQ; vCol=aCol; vMd=aP.z; }`;
const SP_FS = `#version 300 es
precision mediump float; in vec2 vQ; in vec4 vCol; flat in float vMd; out vec4 o;
void main(){ int m=int(vMd+0.5); float d=length(vQ); float a;
  if(m==2){ a=1.0-smoothstep(0.15,1.0,d); a*=a; o=vec4(vCol.rgb*a*vCol.a,a*vCol.a); return; }
  if(m==3){ vec2 q=vQ; float so=length((q-vec2(0.0,0.3))/vec2(0.4,0.58)); float he=length((q-vec2(0.0,-0.6))/vec2(0.3,0.3));
    float t1=length((q-vec2(-0.2,0.95))/vec2(0.09,0.09)), t2=length((q-vec2(0.02,1.0))/vec2(0.09,0.09)), t3=length((q-vec2(0.22,0.9))/vec2(0.08,0.08));
    float sh=min(min(so,he),min(min(t1,t2),t3)); a=(1.0-smoothstep(0.7,1.0,sh))*0.85+(1.0-smoothstep(0.0,1.4,sh))*0.3; }
  else if(m==4){ a=1.0-smoothstep(0.0,1.0,d); a=a*a*a; }
  else if(m==5){ a=exp(-pow((d-0.78)/0.09,2.0)); }
  else { a=exp(-d*d*3.2)*(1.0-smoothstep(0.75,1.0,d)); }
  o=vec4(vCol.rgb*a*vCol.a,0.0); }`;

const GLB_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aOct; layout(location=2) in vec4 aCol; layout(location=4) in vec2 aUV; layout(location=5) in vec4 aMt;
uniform mat4 uModel, uVP, uSVP; uniform mat3 uNM; uniform vec4 uUVQ;
out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vM; out vec2 vUV; out vec4 vS;
vec3 octDec(vec2 e){ vec3 v=vec3(e,1.0-abs(e.x)-abs(e.y)); float t=max(-v.z,0.0); v.x+=v.x>=0.0?-t:t; v.y+=v.y>=0.0?-t:t; return normalize(v); }
void main(){
  vec4 w=uModel*vec4(aPos,1.0);
  vW=w.xyz; vN=uNM*octDec(aOct); vC=vec4(pow(aCol.rgb,vec3(2.2)),aCol.a); vM=aMt; vUV=aUV*uUVQ.xy+uUVQ.zw; vS=uSVP*w;
  gl_Position=uVP*w;
}`;
const GLB_FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW; in vec3 vN; in vec4 vC; in vec4 vM; in vec2 vUV; in vec4 vS;
uniform vec3 uCam, uSunDir, uSunCol, uSkyCol, uGndCol, uRimCol;
uniform float uTime, uExpo, uSTex; uniform vec2 uFog;
uniform sampler2DShadow uShadow; uniform sampler2D uAlb, uNrm; uniform float uNS; uniform int uHasN;
uniform int uNL; uniform vec4 uLP[8]; uniform vec4 uLC[8];
uniform vec4 uTint; uniform float uFlash; uniform int uMode; uniform vec3 uGhost; uniform vec2 uGloss;
out vec4 o;
${SKY_GLSL}
${LIT_GLSL}
vec3 perturb(vec3 N,vec3 m){
  vec3 p1=dFdx(vW), p2=dFdy(vW); vec2 t1=dFdx(vUV), t2=dFdy(vUV);
  vec3 a=cross(p2,N), b=cross(N,p1);
  vec3 T=a*t1.x+b*t2.x, B=a*t1.y+b*t2.y;
  float d=max(dot(T,T),dot(B,B)); if(d<1e-24) return N;
  return normalize(mat3(T*inversesqrt(d),B*inversesqrt(d),N)*m);
}
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 V=normalize(uCam-vW);
  if(uMode==2){ float r=pow(1.0-abs(dot(N,V)),1.6); o=vec4(uGhost*(0.1+r*1.3)*uTint.a,0.0); return; }
  vec4 a=texture(uAlb,vUV);
  vec3 base=a.rgb*vC.rgb*uTint.rgb; float alpha=a.a*vC.a;
  if(uHasN==1){ vec3 t=texture(uNrm,vUV).xyz*2.0-1.0; t.xy*=uNS; t.y=-t.y; N=perturb(N,t); }
  float gloss=clamp(uGloss.x-vM.y*uGloss.y,0.0,1.0);
  vec4 c=finish(shade(N,V,base,gloss,vM.z*16.0,vM.w,vM.x),V);
  if(uMode==3){ float k=alpha*uTint.a; o=vec4(c.rgb*k,k); return; }
  o=c;
}`;

function makeRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const shd = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); console.error(log); throw new Error('Shader compile failed: ' + log); } return s; };
  const prog = (vs, fs) => {
    const p = gl.createProgram(); gl.attachShader(p, shd(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shd(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link failed: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p, u: new Proxy(u, { get: (t, k) => t[k] || null }) };
  };
  const PM = prog(MAIN_VS, MAIN_FS), PD = prog(DEPTH_VS, DEPTH_FS), PS = prog(SKY_VS, SKY_FS), PSp = prog(SP_VS, SP_FS), PG = prog(GLB_VS, GLB_FS);
  gl.useProgram(PM.p); gl.uniform1i(PM.u.uShadow, 0); gl.uniform1i(PM.u.uDecal, 1);
  gl.useProgram(PG.p); gl.uniform1i(PG.u.uShadow, 0); gl.uniform1i(PG.u.uAlb, 2); gl.uniform1i(PG.u.uNrm, 3);
  // model meshes have no material attribute at location 3: its constant value must give "no sway" in the depth pass
  gl.vertexAttrib4f(3, 0, 0, 0, 0);
  const gloss = [1.0, 1.0];
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  function mesh(mb) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mb.v), gl.STATIC_DRAW);
    const at = (l, n, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 68, o); };
    at(0, 3, 0); at(1, 3, 12); at(2, 4, 24); at(3, 4, 40); at(4, 3, 56);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mb.ix), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: mb.ix.length };
  }
  function tex(src) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); return t;
  }
  // v4 character models: interleaved int16 position, int16x2 octahedral normal, uint16x2 uv, rgba8 colour, rgba8 material (24 bytes)
  function glbMesh(buf, vo, nv, io, ni) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, vo, nv * 24), gl.STATIC_DRAW);
    const at = (l, n, t, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, true, 24, o); };
    at(0, 3, gl.SHORT, 0); at(1, 2, gl.SHORT, 8); at(4, 2, gl.UNSIGNED_SHORT, 12); at(2, 4, gl.UNSIGNED_BYTE, 16); at(5, 4, gl.UNSIGNED_BYTE, 20);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(buf, io, ni), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: ni, it: gl.UNSIGNED_SHORT };
  }
  function glbTex(src, srgb) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    return t;
  }
  const white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, white);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
  // shadow map
  const SM = 2048, stex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, stex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, sfb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, stex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const emptyVao = gl.createVertexArray();
  // sprites
  const SPN = 3000, spArr = new Float32Array(SPN * 4 * 12), spVao = gl.createVertexArray(); gl.bindVertexArray(spVao);
  const spVb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, spVb); gl.bufferData(gl.ARRAY_BUFFER, spArr.byteLength, gl.DYNAMIC_DRAW);
  const sat = (l, n, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 48, o); };
  sat(0, 3, 0); sat(1, 2, 12); sat(2, 4, 20); sat(3, 3, 36);
  const spI = new Uint32Array(SPN * 6); for (let i = 0; i < SPN; i++) { const b = i * 4, o = i * 6; spI[o] = b; spI[o + 1] = b + 1; spI[o + 2] = b + 2; spI[o + 3] = b; spI[o + 4] = b + 2; spI[o + 5] = b + 3; }
  const spIb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, spIb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, spI, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const CORN = [-1, -1, 1, -1, 1, 1, -1, 1];
  const lp = new Float32Array(32), lc = new Float32Array(32);

  function drawItem(it, F) {
    const u = PM.u;
    gl.uniformMatrix4fv(u.uModel, false, it.m);
    gl.uniformMatrix3fv(u.uNM, false, it.nm || M4.nrm(it.m));
    const t = it.tint || [1, 1, 1, 1]; gl.uniform4f(u.uTint, t[0], t[1], t[2], t[3] === undefined ? 1 : t[3]);
    gl.uniform1f(u.uFlash, it.flash || 0);
    if (it.decal) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, it.decal); const x = it.dxf; gl.uniform4f(u.uDecalXf, x[0], x[1], x[2], x[3]); }
    else if (F._dec !== blank) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blank); }
    F._dec = it.decal || blank;
    if (it.ds) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_INT, 0);
  }
  function drawG(it, F) {
    const u = PG.u, d = it.d;
    gl.uniformMatrix4fv(u.uModel, false, it.m); gl.uniformMatrix3fv(u.uNM, false, it.nm);
    gl.uniform4fv(u.uUVQ, d.uq);
    const t = it.tint || [1, 1, 1, 1]; gl.uniform4f(u.uTint, t[0], t[1], t[2], t[3] === undefined ? 1 : t[3]); gl.uniform1f(u.uFlash, it.flash || 0);
    if (F._ga !== d.albT) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, d.albT || white); F._ga = d.albT; }
    if (F._gn !== d.nrmT) { gl.uniform1i(u.uHasN, d.nrmT ? 1 : 0); if (d.nrmT) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, d.nrmT); } F._gn = d.nrmT; }
    gl.uniform1f(u.uNS, d.ns || 1);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
  }
  const stats = { tris: 0, draws: 0 };
  function render(F) {
    const W = canvas.width, H = canvas.height;
    stats.tris = 0; stats.draws = 0;
    // shadow pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, sfb); gl.viewport(0, 0, SM, SM);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3.0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(PD.p); gl.uniformMatrix4fv(PD.u.uLVP, false, F.lvp); gl.uniform1f(PD.u.uTime, F.time);
    for (const it of F.opaque) { if (it.cast === false) continue; gl.uniformMatrix4fv(PD.u.uModel, false, it.m); gl.bindVertexArray(it.mesh.vao); gl.drawElements(gl.TRIANGLES, it.mesh.n, it.mesh.it || gl.UNSIGNED_INT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // main pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.uInvVP, false, F.invVP); gl.uniform3fv(PS.u.uCam, F.cam); gl.uniform1f(PS.u.uExpo, F.expo); gl.uniform1f(PS.u.uTime, F.time); gl.uniform3fv(PS.u.uMoonDir, F.moon);
    gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    const nl = Math.min(8, F.lights.length); lp.fill(0); lc.fill(0);
    for (let i = 0; i < nl; i++) { const L = F.lights[i]; lp.set([L.p[0], L.p[1], L.p[2], L.r], i * 4); lc.set([L.c[0], L.c[1], L.c[2], L.i], i * 4); }
    const frameUni = u => {
      gl.uniformMatrix4fv(u.uVP, false, F.vp); gl.uniformMatrix4fv(u.uSVP, false, F.svp);
      gl.uniform3fv(u.uCam, F.cam); gl.uniform3fv(u.uSunDir, F.sunDir); gl.uniform3fv(u.uSunCol, F.sunCol); gl.uniform3fv(u.uSkyCol, F.skyCol); gl.uniform3fv(u.uGndCol, F.gndCol); gl.uniform3fv(u.uRimCol, F.rimCol); gl.uniform3fv(u.uMoonDir, F.moon);
      gl.uniform1f(u.uTime, F.time); gl.uniform1f(u.uExpo, F.expo); gl.uniform1f(u.uSTex, 1 / SM); gl.uniform2f(u.uFog, F.fog[0], F.fog[1]);
      gl.uniform1i(u.uNL, nl); gl.uniform4fv(u.uLP, lp); gl.uniform4fv(u.uLC, lc); gl.uniform1i(u.uMode, 0);
    };
    const u = PM.u; gl.useProgram(PM.p); frameUni(u);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, stex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blank); F._dec = blank;
    gl.cullFace(gl.BACK);
    let nG = 0;
    for (const it of F.opaque) { if (it.g) { nG++; continue; } drawItem(it, F); stats.draws++; stats.tris += it.mesh.n / 3; }
    // v4 character models
    const gq = (F.glass || []), gx = (F.gfx || []);
    if (nG || gq.length || gx.length) { gl.useProgram(PG.p); frameUni(PG.u); gl.uniform2f(PG.u.uGloss, gloss[0], gloss[1]); F._ga = F._gn = null; }
    if (nG) for (const it of F.opaque) { if (!it.g) continue; drawG(it, F); stats.draws++; stats.tris += it.mesh.n / 3; }
    // fx meshes (additive / ghosts), premultiplied blending
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (gx.length) { gl.uniform1i(PG.u.uMode, 2); for (const it of gx) { const g = it.ghost; gl.uniform3f(PG.u.uGhost, g[0], g[1], g[2]); drawG(it, F); } }
    if (gq.length) {
      const cp = F.cam; for (const it of gq) it._d = (it.m[12] - cp[0]) ** 2 + (it.m[13] - cp[1]) ** 2 + (it.m[14] - cp[2]) ** 2;
      gq.sort((a, b) => b._d - a._d); gl.uniform1i(PG.u.uMode, 3); for (const it of gq) { drawG(it, F); stats.draws++; }
    }
    gl.useProgram(PM.p);
    for (const it of F.fx) { gl.uniform1i(u.uMode, it.mode || 1); if (it.mode === 2) { const g = it.ghost; gl.uniform3f(u.uGhost, g[0], g[1], g[2]); } drawItem(it, F); }
    gl.uniform1i(u.uMode, 0);
    // sprites
    const sp = F.sprites, n = Math.min(SPN, sp.length);
    if (n) {
      const cp = F.cam; for (const s of sp) s._d = (s.x - cp[0]) ** 2 + (s.y - cp[1]) ** 2 + (s.z - cp[2]) ** 2;
      sp.sort((a, b) => b._d - a._d);
      let o = 0;
      for (let i = 0; i < n; i++) {
        const s = sp[i];
        for (let c = 0; c < 4; c++) { spArr[o++] = s.x; spArr[o++] = s.y; spArr[o++] = s.z; spArr[o++] = CORN[c * 2]; spArr[o++] = CORN[c * 2 + 1]; spArr[o++] = s.r; spArr[o++] = s.g; spArr[o++] = s.b; spArr[o++] = s.a; spArr[o++] = s.size; spArr[o++] = s.rot || 0; spArr[o++] = s.mode || 0; }
      }
      gl.useProgram(PSp.p); gl.uniformMatrix4fv(PSp.u.uVP, false, F.vp); gl.uniform3fv(PSp.u.uR, F.camR); gl.uniform3fv(PSp.u.uU, F.camU);
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(spVao); gl.bindBuffer(gl.ARRAY_BUFFER, spVb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, spArr, 0, n * 48);
      gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, 0);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  return { gl, mesh, tex, render, stats, SM, glbMesh, glbTex, white, gloss };
}
