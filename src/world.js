'use strict';
/* =====================================================================
   Clockwork Hub: floating gothic platform above a misty city
   ===================================================================== */
function buildWorld(R) {
  const W = { stat: [], dyn: [], col: [], walk: [], lights: [], trig: [], glows: [], fog: [], foot: [], dummies: [], gears: [], debris: [], steam: [] };
  const T = M4.T, S = M4.S, RY = M4.RY, RX = M4.RX, RZ = M4.RZ, ch = M4.ch, rr = rng(42);
  const mb = new MB(), far = new MB();
  const wood = mat('#5d4535', { g: 0.58, k: 8 }), woodS = mat('#3a2b21', { g: 0.35 }), woodD = mat('#241a14', { g: 0.3 }), woodL = mat('#6a4c36', { g: 0.42 });
  const iron = mat('#1c1e22', { g: 0.74, m: 0.6 }), ironL = mat('#3a3d44', { g: 0.82, m: 0.75 }), brass = mat('#a07636', { g: 0.88, m: 1 }), brassD = mat('#5e4520', { g: 0.72, m: 1 });
  const stone = mat('#55525c', { g: 0.24, k: 9 }), stoneD = mat('#34333a', { g: 0.2, k: 9 }), stoneF = mat('#2d2d36', { g: 0.18 }), roofF = mat('#1f2028', { g: 0.35 });
  const wax = mat('#e8dcc4', { g: 0.45, s: 0.6 }), warmGlass = mat('#ffc47a', { g: 0.9, e: 2.4 }), steel = mat('#9aa2ad', { g: 0.9, m: 1 });
  const light = (p, c, i, r, f) => { const L = { p, c, i, r, base: i, f }; W.lights.push(L); return L; };
  const glow = (p, col, size, a, mode, fl) => { const g = { p, col, size, a, mode: mode || 0, fl }; W.glows.push(g); return g; };
  const boxCol = (x0, z0, x1, z1) => W.col.push({ t: 'b', x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) });
  const cirCol = (x, z, r) => W.col.push({ t: 'c', x, z, r });

  function slab(poly, y0, y1, top, side, bot) { mb.add(polyFace(poly, y0, true), null, top); mb.add(polySides(poly, y1, y0), null, side); mb.add(polyFace(poly, y1, false), null, bot); }
  function rim(poly, y) {
    const ns = polyNormals(poly);
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ang = Math.atan2(dx, dz), ox = ns[i][0], oz = ns[i][1];
      mb.add(rbox(0.18, 0.24, L + 0.1, 0.05), ch(T((a[0] + b[0]) / 2 + ox * 0.04, y, (a[1] + b[1]) / 2 + oz * 0.04), RY(ang)), iron);
      for (let t = 0.35; t < L - 0.2; t += 0.62) mb.add(sphere(8, 6), ch(T(a[0] + dx / L * t + ox * 0.135, y + 0.03, a[1] + dz / L * t + oz * 0.135), S(0.03)), ironL);
      mb.add(rbox(0.28, 0.34, 0.28, 0.05), T(a[0] + ox * 0.02, y - 0.02, a[1] + oz * 0.02), ironL);
      mb.add(sphere(10, 8), ch(T(a[0] + ox * 0.02, y + 0.17, a[1] + oz * 0.02), S(0.07)), brass);
    }
  }
  function chainDown(x, z, y0, len) { const n = Math.floor(len / 0.16); for (let i = 0; i < n; i++) mb.add(torus(0.065, 0.016, 10, 5), ch(T(x, y0 - i * 0.16, z), RY(i % 2 ? PI / 2 : 0), RX(PI / 2), S(1, 1, 1.5)), ironL); }
  function chainSag(a, b, sag, n) {
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t), y = lerp(a[1], b[1], t) - Math.sin(PI * t) * sag;
      const ang = Math.atan2(b[0] - a[0], b[2] - a[2]);
      mb.add(torus(0.05, 0.012, 8, 4), ch(T(x, y, z), RY(ang), RZ(i % 2 ? PI / 2 : 0), S(1, 1, 1.5)), ironL);
    }
  }
  function railing(a, b, inset) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ang = Math.atan2(dx, dz);
    const ox = -uz * inset, oz = ux * inset;
    for (let t = 0.2; t <= L - 0.15; t += 0.42) {
      const x = a[0] + ux * t + ox, z = a[1] + uz * t + oz;
      mb.add(cyl(0.022, 0.022, 0.95, 8), T(x, 0.475, z), iron);
      mb.add(cyl(0.045, 0.0, 0.14, 4), T(x, 1.0, z), ironL);
      mb.add(sphere(8, 6), ch(T(x, 0.93, z), S(0.035)), ironL);
    }
    for (const y of [0.35, 0.88]) mb.add(rbox(0.05, 0.05, L - 0.1, 0.02), ch(T((a[0] + b[0]) / 2 + ox, y, (a[1] + b[1]) / 2 + oz), RY(ang)), iron);
    for (let t = 0.41; t <= L - 0.3; t += 0.42) { const x = a[0] + ux * t + ox, z = a[1] + uz * t + oz; mb.add(torus(0.12, 0.01, 14, 4), ch(T(x, 0.615, z), RY(ang + PI / 2), RX(PI / 2)), iron); }
  }
  function lampPost(x, z) {
    const m = mb;
    m.add(lathe([[0, 0], [0.2, 0], [0.2, 0.08], [0.14, 0.16], [0.1, 0.35], [0, 0.36]], 12), T(x, 0, z), iron);
    m.add(cyl(0.045, 0.05, 2.1, 10), T(x, 1.35, z), iron);
    m.add(torus(0.07, 0.02, 12, 5), T(x, 1.2, z), brass);
    m.add(torus(0.07, 0.02, 12, 5), T(x, 2.2, z), brass);
    m.add(cyl(0.05, 0.12, 0.1, 4), ch(T(x, 2.34, z), RY(PI / 4)), iron);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; m.add(cyl(0.012, 0.012, 0.36, 6), T(x + Math.sin(a) * 0.12, 2.56, z + Math.cos(a) * 0.12), iron); }
    m.add(cyl(0.1, 0.1, 0.32, 4), ch(T(x, 2.56, z), RY(PI / 4)), warmGlass);
    m.add(flatG(cyl(0.2, 0.0, 0.24, 4)), ch(T(x, 2.86, z), RY(PI / 4)), iron);
    m.add(sphere(8, 6), ch(T(x, 3.0, z), S(0.04)), brass);
    light([x, 2.55, z], [1.0, 0.64, 0.32], 1.9, 6.5, 'flick');
    glow([x, 2.56, z], [1.0, 0.62, 0.3], 1.1, 0.55, 0, 1);
    glow([x, 0.02, z], [1.0, 0.55, 0.28], 2.2, 0.18, 1);
    cirCol(x, z, 0.26);
  }
  function crate(x, z, s, yaw, y = 0) {
    const m = mb, M = ch(T(x, y + s / 2, z), RY(yaw)), cw = mat('#6c4a30', { g: 0.35 }), cf = mat('#4a3020', { g: 0.4 });
    m.add(rbox(s, s, s, 0.02), M, cw, (wx, wy, wz, nx, ny, nz, lx, ly, lz) => mulc(cw.c, 0.8 + 0.4 * h3(Math.floor(ly * 7 / s), 3, 1)));
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      m.add(rbox(0.07 * s, s * 1.01, 0.07 * s, 0.01), ch(M, T(a * s * 0.47, 0, b * s * 0.47)), cf);
      m.add(rbox(s * 1.01, 0.07 * s, 0.07 * s, 0.01), ch(M, T(0, a * s * 0.47, b * s * 0.47)), cf);
      m.add(rbox(0.07 * s, 0.07 * s, s * 1.01, 0.01), ch(M, T(a * s * 0.47, b * s * 0.47, 0)), cf);
    }
    m.add(rbox(0.06 * s, s * 1.3, 0.03, 0.01), ch(M, T(0, 0, s * 0.505), RZ(0.785)), cf);
  }
  function barrel(x, z, s = 1) {
    const M = ch(T(x, 0, z), S(s)), bw = mat('#5a3d27', { g: 0.4 });
    mb.add(lathe([[0, 0], [0.27, 0], [0.31, 0.15], [0.33, 0.4], [0.31, 0.65], [0.27, 0.8], [0, 0.8]], 18), M, bw, (wx, wy, wz, nx, ny, nz, lx, ly, lz) => mulc(bw.c, 0.75 + 0.45 * h3(Math.floor(Math.atan2(lx, lz) * 18 / TAU + 20), 1, 1)));
    for (const [y, r] of [[0.14, 0.31], [0.66, 0.31]]) mb.add(torus(r, 0.018, 22, 5), ch(M, T(0, y, 0)), iron);
    mb.add(torus(0.27, 0.02, 22, 5), ch(M, T(0, 0.79, 0)), iron);
  }
  function candle(x, z, h) {
    mb.add(cyl(0.09, 0.08, 0.03, 10), T(x, 0.015, z), iron);
    mb.add(cyl(0.045, 0.05, h, 10), T(x, 0.03 + h / 2, z), wax);
    mb.add(sphere(8, 6), ch(T(x + 0.03, 0.03 + h * 0.75, z + 0.02), S(0.018, 0.04, 0.018)), wax);
    mb.add(cyl(0.004, 0.004, 0.03, 4), T(x, 0.045 + h, z), iron);
    mb.add(sphere(8, 6), ch(T(x, 0.085 + h, z), S(0.016, 0.03, 0.016)), mat('#ffd59a', { e: 5 }));
    glow([x, 0.09 + h, z], [1.0, 0.6, 0.25], 0.32, 0.8, 0, 2);
  }

  /* ---------------- main platform ---------------- */
  const MAIN = [[-9, -5.5], [-6, -8.5], [6, -8.5], [9, -5.5], [9, 5.5], [6, 8.5], [-6, 8.5], [-9, 5.5]];
  slab(MAIN, 0, -0.34, wood, woodS, woodD); rim(MAIN, -0.07); W.walk.push(MAIN);
  for (const x of [-6, -2, 2, 6]) mb.add(rbox(0.26, 0.3, 16.2, 0.04), T(x, -0.5, 0), iron);
  for (const z of [-6, -2, 2, 6]) mb.add(rbox(17.2, 0.3, 0.26, 0.04), T(0, -0.52, z), iron);
  mb.add(cyl(2.4, 1.8, 1.3, 28), T(0, -1.3, 0), ironL);
  mb.add(cyl(1.5, 0.25, 3.0, 24), T(0, -3.4, 0), iron);
  mb.add(torus(2.4, 0.09, 56, 8), T(0, -0.68, 0), brass);
  mb.add(torus(1.9, 0.07, 48, 8), T(0, -1.94, 0), brass);
  for (const [x, z] of MAIN) chainDown(x * 0.92, z * 0.92, -0.45, 4 + rr() * 4);
  for (let i = 0; i < 6; i++) { const a = rr() * TAU, r = 3 + rr() * 4; chainDown(Math.cos(a) * r, Math.sin(a) * r, -0.62, 1 + rr() * 2.5); }
  // broken plank ends sticking out of the edges
  for (const [x, z, a] of [[-9.2, -2.2, 0.1], [-9.15, 1.6, -0.2], [2.5, 8.7, 1.5], [-3.6, 8.65, 1.7], [9.15, -3.3, 0.15], [-2.5, -8.7, 1.45]]) mb.add(rbox(0.9, 0.06, 0.28, 0.02), ch(T(x, -0.12, z), RY(a), RZ(0.12)), woodL);

  /* ---------------- floor clock dial (center) ---------------- */
  const DC = [0, 0.6];
  mb.add(disc(3.0, 120), T(DC[0], 0.014, DC[1]), mat('#28211d', { g: 0.62, k: 6 }));
  mb.add(torus(3.08, 0.075, 120, 8), T(DC[0], 0.02, DC[1]), brass);
  mb.add(torus(3.27, 0.04, 120, 6), T(DC[0], 0.012, DC[1]), brassD);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; mb.add(sphere(10, 6), ch(T(DC[0] + Math.sin(a) * 3.18, 0.02, DC[1] - Math.cos(a) * 3.18), S(0.07, 0.035, 0.07)), brass); }
  mb.add(cyl(0.26, 0.3, 0.07, 24), T(DC[0], 0.035, DC[1]), brass);
  {
    const hh = new MB(); hh.add(rbox(0.17, 0.03, 1.5, 0.012), T(0, 0, -0.65), brass); hh.add(rbox(0.26, 0.03, 0.26, 0.012), ch(T(0, 0, -1.42), RY(PI / 4)), brass); hh.add(cyl(0.18, 0.18, 0.03, 16), T(0, 0, 0.25), brass);
    const mh = new MB(); mh.add(rbox(0.1, 0.03, 2.3, 0.012), T(0, 0, -1.05), brass); mh.add(rbox(0.2, 0.03, 0.2, 0.01), ch(T(0, 0, -2.2), RY(PI / 4)), brass); mh.add(cyl(0.13, 0.13, 0.03, 16), T(0, 0, 0.3), brass);
    W.handH = { mesh: R.mesh(hh), y: 0.05 }; W.handM = { mesh: R.mesh(mh), y: 0.07 }; W.dial = DC;
  }
  // glowing footprints leading to the door
  for (let i = 0; i < 9; i++) { const z = DC[1] - 3.4 - i * 0.42, sd = i % 2 ? 1 : -1, x = Math.sin(z * 0.9) * 0.25 + sd * 0.11; W.foot.push({ x, z, rot: PI + Math.cos(z * 0.9) * 0.2, i }); }

  /* ---------------- the door ---------------- */
  const DZ = -7.45, archC = 0.5, archR = 1.62, ycap = 3.18;
  for (const sd of [1, -1]) {
    mb.add(rbox(0.7, 0.34, 0.82, 0.06), T(1.38 * sd, 0.17, DZ), stone);
    mb.add(rbox(0.52, 2.72, 0.64, 0.06), T(1.38 * sd, 1.66, DZ), stone);
    mb.add(rbox(0.66, 0.2, 0.76, 0.05), T(1.38 * sd, 3.1, DZ), stone);
    mb.add(rbox(0.08, 2.3, 0.08, 0.02), T(1.38 * sd + 0.27 * sd, 1.6, DZ + 0.33), ironL);
  }
  const archInner = x => x <= 0 ? ycap + Math.sqrt(Math.max(0, archR * archR - (x - archC) ** 2)) : ycap + Math.sqrt(Math.max(0, archR * archR - (x + archC) ** 2));
  {
    const th0 = PI, th1 = Math.acos(-archC / archR), N = 6;
    for (let i = 0; i < N; i++) {
      const ta = lerp(th0, th1, i / N), tb = lerp(th0, th1, (i + 1) / N), tm = (ta + tb) / 2, rm = archR + 0.25;
      const M = ch(T(archC + Math.cos(tm) * rm, ycap + Math.sin(tm) * rm, DZ), RZ(tm - PI / 2));
      const len = rm * Math.abs(tb - ta) * 0.95;
      mb.add(rbox(len, 0.5, 0.66, 0.05), M, stone);
      mb.add(rbox(len, 0.5, 0.66, 0.05), ch(S(-1, 1, 1), M), stone);
    }
    mb.add(rbox(0.46, 0.66, 0.84, 0.06), T(0, ycap + archR + 0.2, DZ), stone);
    mb.add(sphere(12, 8), ch(T(0, ycap + archR + 0.6, DZ), S(0.13)), brass);
  }
  // portal glow panel behind the door (arch shaped)
  {
    const g = P(), pts = [[-1.12, 0.02], [1.12, 0.02], [1.12, ycap]];
    for (let i = 0; i <= 12; i++) { const x = lerp(1.12, 0, i / 12); pts.push([x, archInner(x)]); }
    for (let i = 1; i <= 12; i++) { const x = lerp(0, -1.12, i / 12); pts.push([x, archInner(x)]); }
    const c = [0, 1.6]; g.p.push(c[0], c[1], 0); g.n.push(0, 0, 1); g.uv.push(0.5, c[1] / 4.8);
    for (const [x, y] of pts) { g.p.push(x, y, 0); g.n.push(0, 0, 1); g.uv.push(x / 2.24 + 0.5, y / 4.8); }
    for (let i = 0; i < pts.length; i++) g.i.push(0, 1 + i, 1 + (i + 1) % pts.length);
    mb.add(g, T(0, 0, DZ - 0.12), mat('#ff3a22', { g: 0.2, e: 1.6, k: 10 }));
    mb.add(flipG(g), T(0, 0, DZ - 0.12), mat('#ff3a22', { g: 0.2, e: 1.6, k: 10 }));
  }
  // door leaf, ajar
  {
    const L = ch(T(-1.12, 0, DZ + 0.02), RY(0.62)), dw = mat('#3d2a1e', { g: 0.45 });
    for (let i = 0; i < 6; i++) {
      const x0 = -1.12 + i * 0.373, xc = x0 + 0.186, top = archInner(xc) - 0.06, h = top - 0.05;
      mb.add(rbox(0.36, h, 0.1, 0.02), ch(L, T(xc + 1.12, 0.05 + h / 2, 0)), dw, (wx, wy, wz, nx, ny, nz, lx, ly) => mulc(dw.c, 0.75 + 0.5 * h3(i, 2, 3) + 0.1 * Math.sin(ly * 40 + i)));
    }
    for (const y of [0.55, 1.6, 2.65]) {
      mb.add(rbox(2.15, 0.1, 0.04, 0.02), ch(L, T(1.12, y, 0.07)), iron);
      for (let x = 0.15; x < 2.2; x += 0.36) mb.add(sphere(6, 4), ch(L, T(x, y, 0.095), S(0.022)), ironL);
      mb.add(cyl(0.05, 0.05, 0.14, 8), ch(L, T(0.0, y, 0)), iron);
    }
    mb.add(torus(0.1, 0.018, 16, 6), ch(L, T(1.9, 1.25, 0.1), RX(PI / 2)), brass);
    mb.add(sphere(8, 6), ch(L, T(1.9, 1.35, 0.08), S(0.04)), brass);
    mb.add(torus(0.22, 0.04, 24, 6), ch(L, T(1.12, 3.55, 0.06), RX(PI / 2)), iron);
    mb.add(cyl(0.2, 0.2, 0.02, 20), ch(L, T(1.12, 3.55, 0.06), RX(PI / 2)), mat('#ff6a3a', { g: 0.9, e: 2.0 }));
    for (const a of [0, PI / 2]) mb.add(rbox(0.4, 0.025, 0.03, 0.01), ch(L, T(1.12, 3.55, 0.08), RZ(a)), iron);
  }
  mb.add(rbox(3.7, 0.12, 0.72, 0.04), T(0, 0.06, DZ + 0.8), stoneD);
  mb.add(rbox(3.2, 0.24, 0.5, 0.04), T(0, 0.12, DZ + 0.38), stone);
  for (const [x, z, h] of [[1.95, 0.9, 0.22], [2.25, 0.55, 0.32], [1.8, 1.3, 0.14], [2.42, 1.15, 0.18], [-1.95, 0.95, 0.28], [-2.3, 0.6, 0.18], [-1.75, 1.35, 0.12], [-2.45, 1.1, 0.24]]) candle(x, DZ + z, h);
  light([0, 1.6, DZ + 0.7], [1.0, 0.28, 0.14], 2.8, 8, 'pulse');
  light([0, 0.5, DZ + 1.1], [1.0, 0.6, 0.3], 1.0, 4.0, 'flick');
  glow([0, 1.7, DZ - 0.2], [1.0, 0.3, 0.15], 3.2, 0.35, 0, 1);
  glow([0, 0.03, DZ + 0.9], [1.0, 0.3, 0.15], 3.0, 0.25, 1);
  boxCol(-1.95, DZ - 0.6, 1.95, DZ + 1.0); boxCol(-2.65, DZ + 0.3, 2.65, DZ + 1.5);
  W.trig.push({ id: 'door', x0: -1.4, z0: DZ + 1.5, x1: 1.4, z1: DZ + 2.25 });
  W.doorZ = DZ;
  railing([-6, -8.5], [-2.9, -8.5], 0.18); railing([2.9, -8.5], [6, -8.5], 0.18);

  /* ---------------- west: workshop ---------------- */
  {
    const bx = -8.45, bz = -1.4, w = 2.4, h = 2.7, d = 0.5, sw = mat('#3b2a1f', { g: 0.42 });
    mb.add(rbox(d + 0.06, 0.12, w + 0.14, 0.03), T(bx, h, bz), sw);
    mb.add(rbox(d + 0.1, 0.1, w + 0.2, 0.03), T(bx, h + 0.1, bz), woodD);
    for (const s of [1, -1]) mb.add(rbox(d, h, 0.1, 0.03), T(bx, h / 2, bz + s * w / 2), sw);
    mb.add(rbox(0.05, h, w, 0.01), T(bx - d / 2 + 0.03, h / 2, bz), woodD);
    for (const y of [0.08, 0.74, 1.4, 2.06]) mb.add(rbox(d, 0.06, w, 0.02), T(bx, y, bz), sw);
    const BOOK = ['#5b1a22', '#2a3a52', '#3d2a1c', '#1f3a2c', '#4a3b5c', '#6b5a3a', '#2b2b33', '#6a2030', '#30404a'], POT = [[0.2, 0.9, 1], [0.3, 1, 0.4], [1, 0.2, 0.3], [0.7, 0.3, 1]];
    for (const y of [0.11, 0.77, 1.43, 2.09]) {
      let z = bz - w / 2 + 0.1;
      while (z < bz + w / 2 - 0.12) {
        if (rr() < 0.13) {
          const pc = POT[Math.floor(rr() * 4)], hh = 0.16 + rr() * 0.12;
          mb.add(lathe([[0, 0], [0.06, 0], [0.07, hh * 0.5], [0.03, hh * 0.85], [0.03, hh], [0, hh]], 12), T(bx + 0.05, y, z + 0.07), mat(pc.map(v => v * 0.6), { g: 0.95, e: 1.3 }));
          mb.add(cyl(0.035, 0.035, 0.03, 8), T(bx + 0.05, y + hh + 0.015, z + 0.07), woodL);
          glow([bx + 0.1, y + hh * 0.4, z + 0.07], pc, 0.3, 0.35, 0);
          z += 0.17; continue;
        }
        const bw = 0.05 + rr() * 0.06, bh = 0.32 + rr() * 0.24, bd = 0.3 + rr() * 0.1, tilt = rr() < 0.1 ? 0.22 : 0;
        mb.add(rbox(bd, bh, bw, 0.008), ch(T(bx + 0.03, y + bh / 2, z + bw / 2), RX(tilt)), mat(BOOK[Math.floor(rr() * BOOK.length)], { g: 0.45 }));
        if (rr() < 0.55) mb.add(rbox(bd + 0.004, 0.016, bw + 0.004, 0.003), ch(T(bx + 0.03, y + bh * 0.78, z + bw / 2), RX(tilt)), brass);
        z += bw + 0.01;
      }
    }
    boxCol(-9.1, bz - 1.35, -8.1, bz + 1.35);
  }
  {
    const tx = -6.85, tz = 2.55, tw = 0.95, tl = 2.1, th = 0.86, tw_ = mat('#4a3324', { g: 0.5 });
    mb.add(rbox(tw, 0.08, tl, 0.02), T(tx, th, tz), tw_, (wx, wy, wz) => mulc(tw_.c, 0.8 + 0.4 * vnoise(wx * 3, 0, wz * 9)));
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mb.add(rbox(0.09, th, 0.09, 0.02), T(tx + sx * (tw / 2 - 0.07), th / 2, tz + sz * (tl / 2 - 0.07)), tw_);
    mb.add(rbox(tw - 0.1, 0.05, tl - 0.15, 0.02), T(tx, 0.22, tz), tw_);
    // lamp
    mb.add(cyl(0.12, 0.14, 0.05, 14), T(tx - 0.22, th + 0.065, tz + 0.72), brass);
    mb.add(tube(bez([tx - 0.22, th + 0.08, tz + 0.72], [tx - 0.22, th + 0.6, tz + 0.72], [tx - 0.05, th + 0.75, tz + 0.65], [tx + 0.02, th + 0.62, tz + 0.55], 10), () => 0.018, { seg: 6 }), null, brass);
    mb.add(cyl(0.06, 0.17, 0.15, 14, false), ch(T(tx + 0.03, th + 0.56, tz + 0.53), RX(0.25)), mat('#2a4a3a', { g: 0.7 }));
    mb.add(sphere(10, 8), ch(T(tx + 0.03, th + 0.5, tz + 0.52), S(0.05)), mat('#ffe2a8', { e: 5 }));
    light([tx + 0.05, th + 0.4, tz + 0.5], [1.0, 0.72, 0.38], 2.2, 6, 'flick');
    glow([tx + 0.05, th + 0.47, tz + 0.52], [1.0, 0.75, 0.4], 0.6, 0.6, 0, 1);
    glow([tx, th + 0.05, tz + 0.5], [1.0, 0.7, 0.35], 1.4, 0.18, 1);
    // gears, papers, blueprints, tools, bottles
    for (const [x, z, r, n] of [[0.18, -0.45, 0.17, 10], [-0.12, -0.7, 0.11, 8], [0.05, -0.2, 0.08, 7]]) mb.add(gear(r, r * 1.2, n, 0.03, r * 0.35), ch(T(tx + x, th + 0.06, tz + z), RX(-PI / 2)), brass);
    mb.add(rbox(0.55, 0.004, 0.4, 0.002), ch(T(tx + 0.1, th + 0.045, tz + 0.05), RY(0.15)), mat('#2c4a6a', { g: 0.3 }));
    for (let i = 0; i < 4; i++) mb.add(rbox(0.035, 0.0045, 0.35 - i * 0.06, 0.001), ch(T(tx + 0.0 + i * 0.07, th + 0.048, tz + 0.05), RY(0.15)), mat('#9bc2e6', { g: 0.2 }));
    for (const [x, z, a] of [[-0.2, -0.05, 0.4], [-0.25, 0.25, -0.3]]) mb.add(rbox(0.22, 0.004, 0.3, 0.002), ch(T(tx + x, th + 0.046, tz + z), RY(a)), mat('#d8ccb0', { g: 0.2 }));
    mb.add(rbox(0.04, 0.02, 0.3, 0.01), ch(T(tx + 0.25, th + 0.055, tz + 0.35), RY(-0.5)), steel);
    mb.add(torus(0.035, 0.012, 10, 5), ch(T(tx + 0.18, th + 0.055, tz + 0.47), RY(-0.5)), steel);
    for (const [x, z, c] of [[-0.25, -0.85, [0.3, 1, 0.5]], [-0.3, -0.62, [1, 0.25, 0.35]], [0.28, 0.8, [0.3, 0.8, 1]]]) {
      mb.add(lathe([[0, 0], [0.055, 0], [0.06, 0.1], [0.025, 0.17], [0.025, 0.22], [0, 0.22]], 12), T(tx + x, th + 0.045, tz + z), mat(c.map(v => v * 0.55), { g: 0.95, e: 1.4 }));
      glow([tx + x, th + 0.12, tz + z], c, 0.28, 0.4);
    }
    mb.add(rbox(0.3, 0.05, 0.42, 0.01), ch(T(tx - 0.05, th + 0.07, tz - 0.4), RY(0.2), RZ(0.1)), mat('#5b1a22', { g: 0.4 }));
    mb.add(rbox(0.29, 0.03, 0.4, 0.005), ch(T(tx - 0.05, th + 0.1, tz - 0.4), RY(0.2), RZ(0.1)), mat('#e2d6bb', { g: 0.2 }));
    boxCol(tx - 0.56, tz - 1.1, tx + 0.56, tz + 1.1);
  }
  crate(-7.7, 5.7, 0.72, 0.2); crate(-6.75, 6.4, 0.6, -0.35); crate(-7.65, 6.0, 0.5, 0.6, 0.72); crate(7.5, 6.9, 0.62, 0.4);
  barrel(-8.1, 4.3, 1); barrel(-5.9, 7.2, 0.9); barrel(7.0, 7.55, 0.85); barrel(-4.6, -7.7, 0.9);
  cirCol(-7.7, 5.7, 0.62); cirCol(-6.75, 6.4, 0.5); cirCol(-8.1, 4.3, 0.42); cirCol(-5.9, 7.2, 0.38); cirCol(7.5, 6.9, 0.52); cirCol(7.0, 7.55, 0.36); cirCol(-4.6, -7.7, 0.38);
  // pipes along the west edge + steam vent
  {
    mb.add(cyl(0.12, 0.12, 9.5, 14), ch(T(-8.72, 0.18, 0.7), RX(PI / 2)), ironL);
    for (let z = -3.8; z <= 5.2; z += 1.5) mb.add(torus(0.13, 0.035, 14, 6), ch(T(-8.72, 0.18, z), RX(PI / 2)), brass);
    mb.add(cyl(0.1, 0.1, 2.2, 12), T(-8.72, 1.25, 4.0), ironL);
    mb.add(torus(0.25, 0.1, 14, 8, PI / 2), ch(T(-8.47, 2.35, 4.0), RZ(PI / 2), RX(PI / 2)), ironL);
    mb.add(cyl(0.14, 0.16, 0.16, 12), ch(T(-8.22, 2.55, 4.0)), iron);
    mb.add(torus(0.22, 0.025, 20, 6), ch(T(-8.55, 0.55, 3.2), RZ(PI / 2)), mat('#8a1a1a', { g: 0.6 }));
    for (let i = 0; i < 4; i++) mb.add(rbox(0.02, 0.42, 0.025, 0.008), ch(T(-8.55, 0.55, 3.2), RX(i * PI / 4)), mat('#8a1a1a', { g: 0.6 }));
    mb.add(cyl(0.025, 0.025, 0.2, 6), ch(T(-8.64, 0.55, 3.2), RZ(PI / 2)), iron);
    W.steam.push([-8.22, 2.7, 4.0]);
    W.col.push({ t: 'b', x0: -9.1, z0: -4.2, x1: -8.5, z1: 5.5 });
  }

  /* ---------------- east: training corner ---------------- */
  function dummyMesh(helmet) {
    const m = new MB(), straw = mat('#b8964f', { g: 0.18 }), bur = mat('#a88a62', { g: 0.16 }), dk = mat('#231a14');
    m.add(rbox(0.9, 0.08, 0.14, 0.03), T(0, 0.04, 0), woodD); m.add(rbox(0.14, 0.08, 0.9, 0.03), T(0, 0.04, 0), woodD);
    m.add(cyl(0.06, 0.07, 1.3, 12), T(0, 0.65, 0), woodS);
    m.add(lathe([[0, 0.46], [0.15, 0.48], [0.2, 0.6], [0.212, 0.8], [0.192, 0.98], [0.12, 1.06], [0, 1.08]], 20), null, straw, (wx, wy, wz, nx, ny, nz, x, y, z) => mulc(straw.c, 0.75 + 0.45 * h3(Math.floor(Math.atan2(x, z) * 9), Math.floor(y * 30), 1)));
    for (const [y, r] of [[0.62, 0.205], [0.95, 0.2]]) m.add(torus(r, 0.016, 26, 6), T(0, y, 0), ironL);
    m.add(cyl(0.035, 0.035, 0.95, 10), ch(T(0, 0.92, 0), RZ(PI / 2)), woodS);
    for (const sd of [1, -1]) m.add(sphere(10, 8), ch(T(0.47 * sd, 0.92, 0), S(0.07, 0.09, 0.07)), straw);
    m.add(sphere(20, 14), ch(T(0, 1.24, 0), S(0.17, 0.16, 0.16)), bur);
    for (const sd of [1, -1]) for (const a of [0.785, -0.785]) m.add(rbox(0.07, 0.016, 0.012, 0.004), ch(T(0.06 * sd, 1.27, 0.155), RZ(a)), dk);
    m.add(rbox(0.11, 0.011, 0.012, 0.004), T(0, 1.18, 0.152), dk);
    for (let i = 0; i < 4; i++) m.add(rbox(0.009, 0.032, 0.012, 0.003), T(-0.04 + i * 0.027, 1.18, 0.154), dk);
    m.add(torus(0.085, 0.013, 26, 6), ch(T(0, 0.82, 0.205), RX(PI / 2)), mat('#a01c28', { g: 0.3 }));
    m.add(cyl(0.035, 0.035, 0.012, 18), ch(T(0, 0.82, 0.207), RX(PI / 2)), mat('#a01c28', { g: 0.3 }));
    if (helmet) { m.add(cyl(0.16, 0.18, 0.13, 18), ch(T(0.02, 1.4, 0), RZ(0.2)), ironL); m.add(torus(0.13, 0.008, 16, 4, PI), ch(T(0.0, 1.42, 0), RZ(0.2), RX(PI / 2)), iron); }
    return R.mesh(m);
  }
  for (const [x, z, yaw, hm] of [[5.3, -3.6, -0.5, true], [6.7, -1.0, -0.8, false]]) {
    W.dummies.push({ mesh: dummyMesh(hm), x, z, yaw, wx: 0, wz: 0, vx: 0, vz: 0, flash: 0, hits: 0 }); cirCol(x, z, 0.36);
  }
  {
    const rx = 8.25, rz = -3.9, M = ch(T(rx, 0, rz), RY(-PI / 2 + 0.15)), rw = mat('#3e2c20', { g: 0.4 });
    for (const sd of [1, -1]) mb.add(rbox(0.1, 1.5, 0.1, 0.03), ch(M, T(sd * 0.8, 0.75, 0)), rw);
    for (const y of [0.3, 1.25]) mb.add(rbox(1.7, 0.08, 0.12, 0.03), ch(M, T(0, y, 0)), rw);
    for (let i = 0; i < 4; i++) {
      const x = -0.55 + i * 0.36, A = ch(M, T(x, 0.72, 0.08), RZ(0.05 * (i - 1.5)));
      mb.add(rbox(0.06, 0.95, 0.012, 0.004), ch(A, T(0, 0.2, 0)), steel);
      mb.add(rbox(0.22, 0.04, 0.05, 0.015), ch(A, T(0, -0.29, 0)), brass);
      mb.add(cyl(0.022, 0.022, 0.24, 8), ch(A, T(0, -0.42, 0)), mat('#3a2418', { g: 0.4 }));
      mb.add(sphere(8, 6), ch(A, T(0, -0.55, 0), S(0.035)), brass);
    }
    mb.add(cyl(0.34, 0.34, 0.06, 24), ch(M, T(0.35, 0.55, -0.12), RX(PI / 2 - 0.15)), mat('#5b1a22', { g: 0.5 }));
    mb.add(torus(0.34, 0.025, 28, 6), ch(M, T(0.35, 0.55, -0.12), RX(-0.15)), brass);
    mb.add(sphere(12, 8), ch(M, T(0.35, 0.55, -0.08), RX(-0.15), S(0.08, 0.08, 0.05)), brass);
    W.col.push({ t: 'b', x0: rx - 0.4, z0: rz - 1.0, x1: rx + 0.5, z1: rz + 1.0 });
    // banner
    const bxp = 7.0, bzp = -6.6;
    mb.add(cyl(0.04, 0.05, 3.1, 10), T(bxp, 1.55, bzp), iron); mb.add(sphere(10, 8), ch(T(bxp, 3.15, bzp), S(0.07)), brass);
    mb.add(cyl(0.025, 0.025, 1.1, 8), ch(T(bxp + 0.5, 2.95, bzp), RZ(PI / 2)), iron);
    const cl = P(), nx = 6, ny = 10, bw = 0.95, bh = 1.75;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; let y = -v * bh; if (j === ny) y += (Math.abs(u - 0.5) * 2) * 0.25 - 0.1; cl.p.push(u * bw, y, 0); cl.n.push(0, 0, 1); cl.uv.push(u, v); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; cl.i.push(a, c, b, b, c, d); }
    const ban = mat('#5e0f1c', { g: 0.35, w: (wx, wy, wz, x, y) => clamp(-y / 1.75, 0, 1) * 1.2 });
    W.banner = R.mesh(new MB().add(cl, T(bxp + 0.03, 2.92, bzp + 0.02), ban, (wx, wy, wz, nx_, ny_, nz_, x, y) => { const u = x / 0.95, v = -y / 1.75, d = Math.hypot(u - 0.5, (v - 0.42) * 1.6); return d < 0.2 && d > 0.15 ? lin('#b8913f') : (d < 0.06 ? lin('#b8913f') : (Math.abs(v - 0.06) < 0.025 || Math.abs(v - 0.9) < 0.02 ? lin('#b8913f') : null)); }));
    cirCol(bxp, bzp, 0.15);
  }

  /* ---------------- railings + lamps ---------------- */
  railing([6, 8.5], [-6, 8.5], 0.18); railing([-6, 8.5], [-9, 5.5], 0.18); railing([9, 5.5], [6, 8.5], 0.18);
  railing([9, -5.5], [9, 0.7], 0.18); railing([9, 3.3], [9, 5.5], 0.18); railing([-6, -8.5], [-9, -5.5], -0.18);
  for (const [x, z] of [[-4.6, 7.6], [4.6, 7.6], [-7.9, -4.6], [8.15, 4.1], [8.15, -0.15]]) lampPost(x, z);

  /* ---------------- gears ---------------- */
  function gearMesh(Rb, teeth, th, spokes) {
    const m = new MB(), hole = Rb * 0.72;
    m.add(gear(Rb, Rb * 1.15, teeth, th, hole), null, ironL);
    m.add(torus(hole, 0.035, 40, 6), ch(T(0, 0, th * 0.5)), brass);
    m.add(cyl(Rb * 0.18, Rb * 0.18, th * 1.5, 20), RX(PI / 2), iron);
    m.add(torus(Rb * 0.18, 0.03, 20, 6), ch(T(0, 0, th * 0.76), RX(PI / 2)), brass);
    for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; m.add(rbox(hole * 0.9, Rb * 0.09, th * 0.6, 0.02), ch(RZ(a), T(hole * 0.55, 0, 0)), iron); }
    return R.mesh(m);
  }
  const gBig = gearMesh(1.5, 16, 0.24, 6), gMed = gearMesh(0.85, 10, 0.2, 5), gSm = gearMesh(0.5, 8, 0.16, 4);
  const gpush = (mesh, x, y, z, yaw, spd, ph = 0) => W.gears.push({ mesh, x, y, z, yaw, spd, ph });
  gpush(gBig, -7.75, 0.25, -7.25, -2.356, 0.35); gpush(gMed, -8.65, 1.45, -5.6, -2.356, -0.35 * 16 / 10, 0.2);
  gpush(gBig, 7.75, 0.25, -7.25, 2.356, -0.3); gpush(gSm, 6.4, 1.55, -8.55, 2.356, 0.3 * 16 / 8);
  gpush(gMed, 9.3, 0.15, -2.6, PI / 2, 0.5); gpush(gMed, -9.3, 0.0, -4.9, -PI / 2, -0.45);
  gpush(gSm, 14.9, 0.15, 5.0, 0.4, 0.9);
  boxCol(-8.9, -8.3, -6.6, -6.4); boxCol(6.6, -8.3, 8.9, -6.4);

  /* ---------------- bridge + side platform ---------------- */
  {
    for (let x = 8.7; x <= 14.3; x += 0.36) { const j = rr(); mb.add(rbox(0.32, 0.08, 2.2 - j * 0.15, 0.02), ch(T(x, -0.04 - j * 0.03, 2.0 + (rr() - 0.5) * 0.1), RY((rr() - 0.5) * 0.08)), woodL, (wx, wy, wz) => mulc(woodL.c, 0.7 + 0.5 * h3(Math.floor(wx * 3), 1, 2))); }
    for (const z of [1.1, 2.9]) mb.add(rbox(5.8, 0.14, 0.14, 0.03), T(11.5, -0.16, z), woodD);
    for (const [x, z] of [[8.75, 0.85], [8.75, 3.15], [14.25, 0.85], [14.25, 3.15]]) { mb.add(cyl(0.06, 0.07, 1.2, 10), T(x, 0.6, z), woodD); mb.add(sphere(10, 8), ch(T(x, 1.22, z), S(0.08)), brass); }
    chainSag([8.75, 1.1, 0.85], [14.25, 1.1, 0.85], 0.35, 34); chainSag([8.75, 1.1, 3.15], [14.25, 1.1, 3.15], 0.35, 34);
    W.walk.push([[8.3, 0.95], [14.7, 0.95], [14.7, 3.05], [8.3, 3.05]]);
    const HEX = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; HEX.push([17 + Math.cos(a) * 3.3, 2 + Math.sin(a) * 3.3]); }
    slab(HEX, 0, -0.32, wood, woodS, woodD); rim(HEX, -0.07); W.walk.push(HEX);
    mb.add(cyl(1.6, 0.2, 3.2, 6), ch(T(17, -1.95, 2), RY(PI / 6)), stoneD);
    for (const [x, z] of HEX) chainDown(lerp(17, x, 0.88), lerp(2, z, 0.88), -0.4, 2 + rr() * 3);
    railing(HEX[0], HEX[1], 0.18); railing(HEX[1], HEX[2], 0.18); railing(HEX[4], HEX[5], 0.18); railing(HEX[5], HEX[0], 0.18);
    lampPost(18.9, 4.15);
    // runic circle on the side platform
    mb.add(torus(1.25, 0.03, 64, 5), T(17, 0.01, 2), brassD);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; mb.add(rbox(0.06, 0.01, 0.3, 0.01), ch(T(17 + Math.sin(a) * 1.05, 0.012, 2 + Math.cos(a) * 1.05), RY(a)), mat('#c01a30', { e: 0.8, g: 0.6 })); }
    // chest (dynamic lid)
    const cm = new MB(), cw = mat('#5a2a1e', { g: 0.5 });
    cm.add(rbox(0.9, 0.5, 0.6, 0.04), T(0, 0.25, 0), cw);
    for (const x of [-0.3, 0.3]) cm.add(rbox(0.07, 0.52, 0.62, 0.01), T(x, 0.25, 0), brass);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) cm.add(rbox(0.1, 0.52, 0.1, 0.02), T(sx * 0.42, 0.25, sz * 0.27), brassD);
    cm.add(rbox(0.12, 0.14, 0.04, 0.02), T(0, 0.42, 0.31), brass);
    const lm = new MB();
    lm.add(rbox(0.92, 0.2, 0.62, 0.09), T(0, 0.1, 0.31), cw);
    for (const x of [-0.3, 0.3]) lm.add(rbox(0.07, 0.21, 0.63, 0.03), T(x, 0.1, 0.31), brass);
    lm.add(rbox(0.94, 0.03, 0.64, 0.01), T(0, 0.005, 0.31), brassD);
    W.chest = { body: R.mesh(cm), lid: R.mesh(lm), x: 17.3, z: 1.0, yaw: -PI / 2 - 0.3, open: 0, opened: false };
    cirCol(17.3, 1.0, 0.6);
    W.trig.push({ id: 'chest', x0: 15.6, z0: 0.0, x1: 16.9, z1: 2.0 });
    W.hex = { x: 21.6, y: -0.9, z: 6.3 };
    const hm = new MB();
    hm.add(flatG(cyl(1.3, 1.3, 0.26, 6)), null, mat('#c0122a', { g: 0.9, e: 1.2 }));
    hm.add(flatG(cyl(1.42, 1.38, 0.12, 6)), T(0, -0.12, 0), iron);
    hm.add(flatG(cyl(1.0, 0.3, 0.7, 6)), T(0, -0.52, 0), mat('#5a0a14', { g: 0.8, e: 0.4 }));
    for (let i = 0; i < 7; i++) { const a = rr() * TAU, r = 0.3 + rr() * 0.9, l = 0.2 + rr() * 0.5; hm.add(sphere(8, 6), ch(T(Math.cos(a) * r, -0.15 - l / 2, Math.sin(a) * r), S(0.05, l / 2, 0.05)), mat('#d01428', { g: 0.9, e: 1.6 })); }
    W.hexMesh = R.mesh(hm);
    W.hexLight = light([21.6, -0.4, 6.3], [1.0, 0.1, 0.16], 2.6, 7.5, 'pulse');
  }

  /* ---------------- clock tower + gothic skyline ---------------- */
  const winM = mat('#ffb060', { g: 0.5, e: 1.4 }), winR = mat('#ff4050', { g: 0.5, e: 1.2 });
  function spire(x, z, w, top, base, o = {}) {
    const h = top - base;
    far.add(rbox(w, h, w, 0.08), T(x, base + h / 2, z), stoneF);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) far.add(rbox(w * 0.22, h * 0.95, w * 0.22, 0.04), T(x + sx * w * 0.47, base + h * 0.475, z + sz * w * 0.47), stoneF);
    far.add(rbox(w * 1.14, 0.45, w * 1.14, 0.08), T(x, top, z), stoneF);
    far.add(flatG(cyl(w * 0.76, 0, w * (o.roof || 1.7), 4)), ch(T(x, top + w * (o.roof || 1.7) / 2 + 0.22, z), RY(PI / 4)), roofF);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) far.add(flatG(cyl(w * 0.1, 0, w * 0.7, 4)), T(x + sx * w * 0.47, top + w * 0.35 + 0.2, z + sz * w * 0.47), roofF);
    const nw = o.win ?? 6;
    for (let i = 0; i < nw; i++) { const wy = top - 1 - rr() * Math.min(h - 2, 18); far.add(rbox(w * 0.13, w * 0.3, 0.06, 0.02), T(x + (rr() - 0.5) * w * 0.55, wy, z + w / 2 + 0.03), rr() < 0.2 ? winR : winM); }
  }
  const CT = [10, -36];
  spire(CT[0], CT[1], 7.5, 4.6, -70, { roof: 1.4, win: 10 });
  far.add(rbox(8.3, 6.6, 8.3, 0.2), T(CT[0], 1.6, CT[1]), stoneF);
  far.add(disc(2.75, 96), ch(T(CT[0], 1.7, CT[1] + 4.16), RX(PI / 2)), mat('#d6c9a6', { g: 0.4, e: 0.75, k: 6 }));
  far.add(torus(2.85, 0.16, 96, 8), ch(T(CT[0], 1.7, CT[1] + 4.18), RX(PI / 2)), brassD);
  { const tri = [[-4.3, 0], [4.3, 0], [0, 2.8]], GM = ch(T(CT[0], 4.85, CT[1] + 4.2), RX(-PI / 2)); far.add(polyFace(tri, 0.4, true), GM, stoneF); far.add(polySides(tri, 0, 0.4), GM, stoneF); far.add(polyFace(tri, 0, false), GM, stoneF); far.add(disc(0.7, 24), ch(T(CT[0], 5.9, CT[1] + 4.22), RX(PI / 2)), winR); }
  {
    const hh = new MB(); hh.add(rbox(0.26, 1.5, 0.08, 0.03), T(0, 0.6, 0), iron); hh.add(rbox(0.4, 0.4, 0.08, 0.02), ch(T(0, 1.35, 0), RZ(PI / 4)), iron);
    const mh = new MB(); mh.add(rbox(0.16, 2.3, 0.08, 0.03), T(0, 0.95, 0), iron); mh.add(rbox(0.3, 0.3, 0.08, 0.02), ch(T(0, 2.1, 0), RZ(PI / 4)), iron);
    W.towerH = { mesh: R.mesh(hh), p: [CT[0], 1.7, CT[1] + 4.3] }; W.towerM = { mesh: R.mesh(mh), p: [CT[0], 1.7, CT[1] + 4.38] };
  }
  light([CT[0], 1.7, CT[1] + 6.5], [1.0, 0.85, 0.6], 2.0, 9);
  const SP = [[-22, -34, 5, -6], [-38, -50, 6, 2], [-12, -58, 4, -14], [28, -52, 6, 0], [36, -28, 5, -10], [-34, -14, 5, -16], [40, -8, 4, -20], [-50, -40, 7, 6], [20, -78, 8, 8], [-18, -82, 7, 3], [52, -46, 6, -4], [-6, -42, 3, -22], [-44, 6, 5, -24], [46, 14, 5, -26], [0, -70, 5, -8]];
  for (const [x, z, w, top] of SP) spire(x, z, w, top, -80, { win: 6 });
  for (const [x, y, z] of [[-24, -3, -18], [27, -5, -12], [-30, -7, 6], [15, -9, -22], [-12, -12, -28], [32, -2, 8]]) {
    const hx = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; hx.push([x + Math.cos(a) * 1.8, z + Math.sin(a) * 1.8]); }
    far.add(polyFace(hx, y, true), null, mat('#4a3a2e', { g: 0.4 })); far.add(polySides(hx, y - 0.3, y), null, woodD);
    far.add(cyl(1.3, 0.1, 2.6, 6), T(x, y - 1.6, z), stoneF);
    glow([x, y + 0.9, z], [1.0, 0.6, 0.3], 1.4, 0.7, 0, 1);
  }
  for (let i = 0; i < 26; i++) { const a = rr() * TAU, r = 9 + rr() * 34; W.fog.push({ x: Math.cos(a) * r, y: -3.5 - rr() * 7, z: Math.sin(a) * r - 6, s: 6 + rr() * 9, sp: 0.15 + rr() * 0.3, a: 0.12 + rr() * 0.1 }); }

  /* ---------------- floating debris ---------------- */
  {
    const pm = new MB(); pm.add(rbox(1.1, 0.07, 0.26, 0.02), null, woodL);
    const sm = new MB(); sm.add(flatG(mapP(ico(1), (x, y, z) => { const k = 0.75 + 0.5 * vnoise(x * 2 + 5, y * 2, z * 2); return [x * k * 0.45, y * k * 0.32, z * k * 0.45]; })), null, mat('#4a4852', { g: 0.25 }), (wx, wy, wz, nx, ny) => ny > 0.6 ? lin('#5d4535') : null);
    const PL = R.mesh(pm), ST = R.mesh(sm);
    for (let i = 0; i < 16; i++) {
      let a = rr() * TAU; const r = 11 + rr() * 6;
      if (Math.abs(angWrap(a)) < 0.35) a += 0.8;
      W.debris.push({ mesh: rr() < 0.55 ? PL : ST, x: Math.cos(a) * r, y: -1.8 + rr() * 2.8, z: Math.sin(a) * r * 0.9 - 1, ax: rr() * TAU, ay: rr() * TAU, sx: (rr() - 0.5) * 0.4, sy: (rr() - 0.5) * 0.4, ph: rr() * TAU, s: 0.7 + rr() * 0.8 });
    }
  }

  W.stat.push({ mesh: R.mesh(mb), m: M4.I() });
  W.stat.push({ mesh: R.mesh(far), m: M4.I(), cast: false });
  W.spawn = [[-0.8, 0, 4.55], [0.9, 0, 4.95]];
  return W;
}

/* ---------------- per-frame world animation & draw lists ---------------- */
function worldFrame(W, F, t, dt) {
  const T = M4.T, RY = M4.RY, RX = M4.RX, RZ = M4.RZ, ch = M4.ch, S = M4.S;
  for (const s of W.stat) F.opaque.push(s);
  for (const g of W.gears) F.opaque.push({ mesh: g.mesh, m: ch(T(g.x, g.y, g.z), RY(g.yaw), RZ(g.ph + t * g.spd)) });
  const now = new Date(), hr = (now.getHours() % 12 + now.getMinutes() / 60) / 12 * TAU, mn = (now.getMinutes() + now.getSeconds() / 60) / 60 * TAU;
  F.opaque.push({ mesh: W.handH.mesh, m: ch(T(W.dial[0], W.handH.y, W.dial[1]), RY(-hr)) });
  F.opaque.push({ mesh: W.handM.mesh, m: ch(T(W.dial[0], W.handM.y, W.dial[1]), RY(-mn)) });
  F.opaque.push({ mesh: W.towerH.mesh, m: ch(T(...W.towerH.p), RZ(-hr)), cast: false });
  F.opaque.push({ mesh: W.towerM.mesh, m: ch(T(...W.towerM.p), RZ(-mn)), cast: false });
  F.opaque.push({ mesh: W.banner, m: M4.I(), ds: true });
  for (const d of W.debris) F.opaque.push({ mesh: d.mesh, m: ch(T(d.x, d.y + Math.sin(t * 0.6 + d.ph) * 0.25, d.z), RY(d.ay + t * d.sy), RX(d.ax + t * d.sx), S(d.s)), cast: false });
  const hx = W.hex; F.opaque.push({ mesh: W.hexMesh, m: ch(T(hx.x, hx.y + Math.sin(t * 0.8) * 0.18, hx.z), RY(t * 0.15)), cast: false });
  W.hexLight.p[1] = hx.y + 0.4 + Math.sin(t * 0.8) * 0.18;
  for (const d of W.dummies) {
    d.vx += (-70 * d.wx - 6 * d.vx) * dt; d.vz += (-70 * d.wz - 6 * d.vz) * dt; d.wx += d.vx * dt; d.wz += d.vz * dt;
    d.flash = Math.max(0, d.flash - dt * 5);
    F.opaque.push({ mesh: d.mesh, m: ch(T(d.x, 0, d.z), RY(d.yaw), RX(d.wx), RZ(d.wz)), flash: d.flash * 0.7 });
  }
  const c = W.chest; c.open = damp(c.open, c.opened ? 1 : 0, 6, dt);
  const CM = ch(T(c.x, 0, c.z), RY(c.yaw));
  F.opaque.push({ mesh: c.body, m: CM }); F.opaque.push({ mesh: c.lid, m: ch(CM, T(0, 0.5, -0.31), RX(-c.open * 1.7)) });
  for (const L of W.lights) {
    if (L.f === 'flick') L.i = L.base * (0.88 + 0.12 * Math.sin(t * 13 + L.p[0] * 3) * Math.sin(t * 7.3 + L.p[2]));
    else if (L.f === 'pulse') L.i = L.base * (0.85 + 0.15 * Math.sin(t * 2.2 + L.p[0]));
  }
  for (const g of W.glows) {
    let a = g.a; if (g.fl === 1) a *= 0.9 + 0.1 * Math.sin(t * 11 + g.p[0] * 5); else if (g.fl === 2) a *= 0.8 + 0.2 * Math.sin(t * 17 + g.p[2] * 9);
    F.sprites.push({ x: g.p[0], y: g.p[1], z: g.p[2], r: g.col[0], g: g.col[1], b: g.col[2], a, size: g.size, mode: g.mode });
  }
  F.sprites.push({ x: hx.x, y: hx.y + Math.sin(t * 0.8) * 0.18, z: hx.z, r: 1, g: 0.15, b: 0.2, a: 0.55, size: 3.4, mode: 0 });
  for (const f of W.fog) { const x = f.x + Math.sin(t * 0.05 * f.sp + f.s) * 3; F.sprites.push({ x, y: f.y, z: f.z, r: 0.42, g: 0.43, b: 0.5, a: f.a, size: f.s, mode: 2 }); }
  for (const fp of W.foot) { const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 - fp.i * 0.7), 3); F.sprites.push({ x: fp.x, y: 0.03, z: fp.z, r: 1, g: 0.18, b: 0.22, a: pulse * 0.9, size: 0.17, rot: fp.rot, mode: 3 }); }
}
