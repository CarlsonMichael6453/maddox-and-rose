'use strict';
/* =====================================================================
   Chibi characters: Maddox (holo-tech) + drone, Rose (lantern) + ghost
   ===================================================================== */
const sc = (rx, ry, rz, az, el, k) => [Math.sin(az) * Math.cos(el) * rx * k, Math.sin(el) * ry * k, Math.cos(az) * Math.cos(el) * rz * k];

function faceCanvas(S, draw, blink) {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
  const X = x => (x / S * 0.5 + 0.5) * N, Y = y => (0.5 - y / S * 0.5) * N, L = v => v / S * 0.5 * N;
  g.lineCap = 'round'; g.lineJoin = 'round'; draw(g, X, Y, L, blink); return cv;
}
function drawMaddox(g, X, Y, L, bl) {
  let rg = g.createRadialGradient(X(0), Y(-0.1), 0, X(0), Y(-0.1), L(0.06)); rg.addColorStop(0, 'rgba(180,100,80,0.16)'); rg.addColorStop(1, 'rgba(180,100,80,0)'); g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
  // face tattoo on his left temple / cheek (+x)
  g.save(); g.strokeStyle = 'rgba(28,31,42,0.92)'; g.fillStyle = 'rgba(28,31,42,0.92)';
  g.lineWidth = L(0.008); g.beginPath(); g.arc(X(0.205), Y(0.0), L(0.056), -1.9, 1.7); g.stroke();
  g.lineWidth = L(0.006); g.beginPath(); g.arc(X(0.205), Y(0.0), L(0.036), -1.3, 2.5); g.stroke();
  g.beginPath(); g.arc(X(0.205), Y(0.0), L(0.016), 0.4, 4.0); g.stroke();
  g.lineWidth = L(0.007); g.beginPath(); g.moveTo(X(0.218), Y(-0.056)); g.bezierCurveTo(X(0.245), Y(-0.1), X(0.2), Y(-0.13), X(0.228), Y(-0.175)); g.stroke();
  const leaf = (x, y, a, s) => { g.save(); g.translate(X(x), Y(y)); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L(s * 0.5), -L(s * 0.36), L(s), 0); g.quadraticCurveTo(L(s * 0.5), L(s * 0.36), 0, 0); g.fill(); g.restore(); };
  leaf(0.238, -0.088, 0.6, 0.036); leaf(0.207, -0.126, 2.5, 0.03); leaf(0.232, -0.152, 0.9, 0.028); leaf(0.258, 0.032, -0.8, 0.04); leaf(0.248, 0.078, -1.4, 0.035); leaf(0.172, 0.062, -2.2, 0.03); leaf(0.268, -0.045, 0.2, 0.03);
  g.lineWidth = L(0.006);
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(X(0.19 + i * 0.02), Y(0.05 + i * 0.006)); g.quadraticCurveTo(X(0.2 + i * 0.026), Y(0.1 + i * 0.01), X(0.175 + i * 0.03), Y(0.142 + i * 0.01)); g.stroke(); }
  for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(X(0.272), Y(0.02 - i * 0.024), L(0.0048), 0, TAU); g.fill(); }
  g.restore();
  for (const sd of [1, -1]) {
    const ex = 0.104 * sd, ey = -0.048;
    g.fillStyle = '#120e0c'; g.beginPath();
    g.moveTo(X(0.028 * sd), Y(0.024)); g.quadraticCurveTo(X(0.1 * sd), Y(0.064), X(0.174 * sd), Y(0.064));
    g.lineTo(X(0.17 * sd), Y(0.037)); g.quadraticCurveTo(X(0.1 * sd), Y(0.034), X(0.04 * sd), Y(0.0)); g.closePath(); g.fill();
    g.save(); g.translate(X(ex), Y(ey)); g.scale(1.24, 1.24); g.translate(-X(ex), -Y(ey));
    if (bl) { g.strokeStyle = '#160f0c'; g.lineWidth = L(0.011); g.beginPath(); g.moveTo(X(ex - 0.048 * sd), Y(ey + 0.002)); g.quadraticCurveTo(X(ex), Y(ey - 0.014), X(ex + 0.05 * sd), Y(ey + 0.004)); g.stroke(); g.restore(); continue; }
    g.save(); g.beginPath();
    g.moveTo(X(ex - 0.05 * sd), Y(ey)); g.quadraticCurveTo(X(ex - 0.005 * sd), Y(ey + 0.044), X(ex + 0.053 * sd), Y(ey + 0.012));
    g.quadraticCurveTo(X(ex + 0.01 * sd), Y(ey - 0.042), X(ex - 0.05 * sd), Y(ey)); g.closePath(); g.clip();
    g.fillStyle = '#f2ece6'; g.fillRect(0, 0, 512, 512);
    const ig = g.createRadialGradient(X(ex), Y(ey + 0.012), L(0.002), X(ex), Y(ey), L(0.034)); ig.addColorStop(0, '#74503a'); ig.addColorStop(0.55, '#3a2416'); ig.addColorStop(1, '#120a06');
    g.fillStyle = ig; g.beginPath(); g.arc(X(ex + 0.002 * sd), Y(ey - 0.002), L(0.034), 0, TAU); g.fill();
    g.fillStyle = '#050302'; g.beginPath(); g.arc(X(ex + 0.002 * sd), Y(ey - 0.002), L(0.014), 0, TAU); g.fill();
    g.fillStyle = 'rgba(60,30,20,0.42)'; g.fillRect(0, Y(ey + 0.05), 512, L(0.024));
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(ex - 0.01), Y(ey + 0.01), L(0.0095), 0, TAU); g.fill();
    g.beginPath(); g.arc(X(ex + 0.012), Y(ey - 0.013), L(0.0045), 0, TAU); g.fill();
    g.strokeStyle = '#120b08'; g.lineWidth = L(0.012); g.beginPath();
    g.moveTo(X(ex - 0.053 * sd), Y(ey + 0.002)); g.quadraticCurveTo(X(ex - 0.005 * sd), Y(ey + 0.046), X(ex + 0.058 * sd), Y(ey + 0.014)); g.stroke();
    g.strokeStyle = 'rgba(70,40,30,0.5)'; g.lineWidth = L(0.004); g.beginPath(); g.moveTo(X(ex - 0.036 * sd), Y(ey - 0.03)); g.quadraticCurveTo(X(ex + 0.01 * sd), Y(ey - 0.043), X(ex + 0.046 * sd), Y(ey - 0.02)); g.stroke();
    g.restore();
  }
  g.strokeStyle = 'rgba(150,80,60,0.5)'; g.lineWidth = L(0.006); g.beginPath(); g.moveTo(X(-0.013), Y(-0.106)); g.quadraticCurveTo(X(0), Y(-0.113), X(0.015), Y(-0.105)); g.stroke();
  g.fillStyle = '#7a3e34'; g.beginPath(); g.ellipse(X(0), Y(-0.168), L(0.034), L(0.011), 0, 0, TAU); g.fill();
  g.strokeStyle = '#3a1a14'; g.lineWidth = L(0.006); g.beginPath(); g.moveTo(X(-0.032), Y(-0.166)); g.quadraticCurveTo(X(0.0), Y(-0.172), X(0.036), Y(-0.159)); g.stroke();
}
function drawRose(g, X, Y, L, bl) {
  for (const sd of [1, -1]) { const rg = g.createRadialGradient(X(0.165 * sd), Y(-0.125), 0, X(0.165 * sd), Y(-0.125), L(0.062)); rg.addColorStop(0, 'rgba(235,105,125,0.42)'); rg.addColorStop(1, 'rgba(235,105,125,0)'); g.fillStyle = rg; g.beginPath(); g.arc(X(0.165 * sd), Y(-0.125), L(0.062), 0, TAU); g.fill(); }
  for (const sd of [1, -1]) {
    const ex = 0.1 * sd, ey = -0.058;
    g.strokeStyle = '#1a1216'; g.lineWidth = L(0.007); g.beginPath(); g.moveTo(X(0.05 * sd), Y(0.05)); g.quadraticCurveTo(X(0.1 * sd), Y(0.062), X(0.15 * sd), Y(0.048)); g.stroke();
    if (bl) {
      g.strokeStyle = '#0f0a10'; g.lineWidth = L(0.012); g.beginPath(); g.moveTo(X(ex - 0.055 * sd), Y(ey)); g.quadraticCurveTo(X(ex), Y(ey - 0.025), X(ex + 0.06 * sd), Y(ey + 0.004)); g.stroke();
      g.lineWidth = L(0.007); g.beginPath(); g.moveTo(X(ex + 0.055 * sd), Y(ey + 0.002)); g.lineTo(X(ex + 0.082 * sd), Y(ey + 0.018)); g.stroke(); continue;
    }
    g.save(); g.beginPath();
    g.moveTo(X(ex - 0.056 * sd), Y(ey + 0.012)); g.quadraticCurveTo(X(ex), Y(ey + 0.04), X(ex + 0.06 * sd), Y(ey + 0.022));
    g.quadraticCurveTo(X(ex + 0.062 * sd), Y(ey - 0.075), X(ex), Y(ey - 0.072)); g.quadraticCurveTo(X(ex - 0.058 * sd), Y(ey - 0.068), X(ex - 0.056 * sd), Y(ey + 0.012)); g.closePath(); g.clip();
    g.fillStyle = '#f4eff4'; g.fillRect(0, 0, 512, 512);
    const ix = ex + 0.004 * sd, iy = ey - 0.02;
    const lg = g.createLinearGradient(0, Y(iy + 0.055), 0, Y(iy - 0.055)); lg.addColorStop(0, '#221c2a'); lg.addColorStop(0.4, '#4a4360'); lg.addColorStop(0.75, '#8c86a6'); lg.addColorStop(1, '#c4bfd6');
    g.fillStyle = lg; g.beginPath(); g.ellipse(X(ix), Y(iy), L(0.042), L(0.053), 0, 0, TAU); g.fill();
    g.strokeStyle = '#17121d'; g.lineWidth = L(0.004); g.stroke();
    g.fillStyle = '#110c15'; g.beginPath(); g.ellipse(X(ix), Y(iy + 0.004), L(0.018), L(0.025), 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(205,200,230,0.35)'; g.lineWidth = L(0.003); g.beginPath(); g.ellipse(X(ix), Y(iy - 0.004), L(0.031), L(0.041), 0, 0.3, 2.8); g.stroke();
    g.fillStyle = 'rgba(225,45,65,0.6)'; g.beginPath(); g.ellipse(X(ix + 0.008 * sd), Y(iy - 0.036), L(0.016), L(0.007), 0, 0, TAU); g.fill();
    const sh = g.createLinearGradient(0, Y(ey + 0.04), 0, Y(ey - 0.015)); sh.addColorStop(0, 'rgba(40,18,40,0.62)'); sh.addColorStop(1, 'rgba(40,18,40,0)'); g.fillStyle = sh; g.fillRect(0, Y(ey + 0.045), 512, L(0.06));
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X(ix - 0.015), Y(iy + 0.02), L(0.012), L(0.015), -0.4, 0, TAU); g.fill();
    g.beginPath(); g.arc(X(ix + 0.016), Y(iy - 0.022), L(0.0055), 0, TAU); g.fill();
    g.fillStyle = '#0d080e'; g.beginPath();
    g.moveTo(X(ex - 0.062 * sd), Y(ey + 0.006)); g.quadraticCurveTo(X(ex), Y(ey + 0.05), X(ex + 0.064 * sd), Y(ey + 0.03));
    g.lineTo(X(ex + 0.092 * sd), Y(ey + 0.05)); g.lineTo(X(ex + 0.062 * sd), Y(ey + 0.013));
    g.quadraticCurveTo(X(ex), Y(ey + 0.032), X(ex - 0.056 * sd), Y(ey + 0.003)); g.closePath(); g.fill();
    g.strokeStyle = '#0d080e'; g.lineWidth = L(0.005);
    for (let i = 0; i < 3; i++) { const t = 0.55 + i * 0.18, lx = ex + lerp(-0.06, 0.064, t) * sd, ly = ey + 0.034 + (i === 2 ? 0.0 : 0.008); g.beginPath(); g.moveTo(X(lx), Y(ly)); g.lineTo(X(lx + 0.016 * sd), Y(ly + 0.016)); g.stroke(); }
    g.strokeStyle = 'rgba(35,22,35,0.75)'; g.lineWidth = L(0.0045); g.beginPath(); g.moveTo(X(ex - 0.04 * sd), Y(ey - 0.066)); g.quadraticCurveTo(X(ex + 0.005 * sd), Y(ey - 0.08), X(ex + 0.05 * sd), Y(ey - 0.058)); g.stroke();
  }
  g.strokeStyle = 'rgba(160,90,90,0.45)'; g.lineWidth = L(0.005); g.beginPath(); g.moveTo(X(-0.006), Y(-0.118)); g.lineTo(X(0.006), Y(-0.12)); g.stroke();
  g.strokeStyle = '#7a1f2c'; g.lineWidth = L(0.008); g.beginPath(); g.moveTo(X(-0.02), Y(-0.167)); g.quadraticCurveTo(X(0), Y(-0.161), X(0.02), Y(-0.167)); g.stroke();
  g.fillStyle = 'rgba(150,40,60,0.35)'; g.beginPath(); g.ellipse(X(0), Y(-0.173), L(0.012), L(0.005), 0, 0, TAU); g.fill();
}
function drawGhost(g, X, Y, L, bl) {
  for (const sd of [1, -1]) {
    g.fillStyle = '#16121c'; g.beginPath();
    if (bl) { g.ellipse(X(0.04 * sd), Y(0.04), L(0.016), L(0.004), 0, 0, TAU); g.fill(); }
    else { g.ellipse(X(0.04 * sd), Y(0.042), L(0.015), L(0.022), 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(0.04 * sd - 0.005), Y(0.05), L(0.0055), 0, TAU); g.fill(); }
    const rg = g.createRadialGradient(X(0.07 * sd), Y(0.012), 0, X(0.07 * sd), Y(0.012), L(0.022)); rg.addColorStop(0, 'rgba(255,140,170,0.6)'); rg.addColorStop(1, 'rgba(255,140,170,0)'); g.fillStyle = rg; g.beginPath(); g.arc(X(0.07 * sd), Y(0.012), L(0.022), 0, TAU); g.fill();
  }
  g.fillStyle = '#3a1d2a'; g.beginPath(); g.moveTo(X(-0.02), Y(0.016)); g.quadraticCurveTo(X(0), Y(-0.024), X(0.02), Y(0.016)); g.closePath(); g.fill();
  g.fillStyle = '#ff8fa6'; g.beginPath(); g.ellipse(X(0), Y(-0.001), L(0.009), L(0.005), 0, 0, TAU); g.fill();
}

// hair lock helper
function hlock(mb, pts, w0, mt, tipCol, o = {}) {
  const fl = o.flat ?? 0.55, c0 = o.c0 || [0, -0.04, -0.02], tp = o.tp ?? 1.1;
  const g = tube(pts, t => w0 * (0.62 + 0.38 * Math.sin(PI * Math.min(1, t * 1.25))) * Math.pow(1 - t, tp) + (o.tipR || 0), { seg: o.seg || 7, flat: fl, up: (k, p) => vsub(p, c0) });
  const base = mt.c, ts = o.ts ?? 0.45, shade = o.shade ?? 0.75;
  mb.add(g, null, mt, (wx, wy, wz, nx, ny, nz, x, y, z, u, v) => { let c = mixc(mulc(base, shade), base, sstep(0, 0.35, v)); if (tipCol) c = mixc(c, tipCol, sstep(ts, 1, v)); return c; });
}
function wavy(pts, amp, freq, axis) {
  return pts.map((p, i) => { const t = i / (pts.length - 1), w = Math.sin(t * freq * PI) * amp * t; return [p[0] + axis[0] * w, p[1] + axis[1] * w, p[2] + axis[2] * w]; });
}

function rig(name, o) {
  const C = { name, o, root: new Node(null) };
  C.hips = new Node(C.root, [0, o.hipY, 0]); C.torso = new Node(C.hips);
  C.neck = new Node(C.torso, [0, o.neckY, 0]); C.headC = new Node(C.neck, o.headOff); C.hairB = new Node(C.headC);
  C.armL = new Node(C.torso, [o.shX, o.shY, 0]); C.armR = new Node(C.torso, [-o.shX, o.shY, 0]);
  C.legL = new Node(C.hips, [o.legX, 0, 0]); C.legR = new Node(C.hips, [-o.legX, 0, 0]);
  C.hand = new Node(C.armR, o.handOff);
  Object.assign(C, { pos: [0, 0, 0], vel: [0, 0], yaw: 0, phase: 0, run: 0, dashT: 0, dashCD: 0, dashW: 0, dashDir: [0, 1], atkT: 0, atkCD: 0, atkW: 0, atkP: 0, atkN: 0, blinkT: 1 + Math.random() * 2, blink: 0, look: 0, seed: Math.random() * 10, accF: 0, accR: 0, hs: { x: 0, v: 0 }, cs: { x: 0, v: 0, z: 0, vz: 0 }, pend: { x: 0, z: 0, vx: 0, vz: 0 }, flash: 0, happy: 0, stepAcc: 0, lastStep: 0 });
  return C;
}
function finishFace(R, C, draw, S, item) {
  C.texO = R.tex(faceCanvas(S, draw, false)); C.texB = R.tex(faceCanvas(S, draw, true));
  item.decal = C.texO; item.dxf = [0.5 / S, 0.5 / S, 0.5, 0.5]; C.face = item;
}

/* ------------------------------- Maddox ------------------------------- */
function buildMaddox(R) {
  const C = rig('Maddox', { hipY: 0.40, legX: 0.105, shX: 0.218, shY: 0.405, neckY: 0.47, headOff: [0, 0.295, 0.015], handOff: [0, -0.3, 0.01], armOut: 0.13, stride: 0.42, maxSpd: 4.4 });
  const T = M4.T, S = M4.S, ch = M4.ch;
  const skin = mat('#e6b08f', { g: 0.34, s: 0.75 }), tat = mat('#e2ab89', { g: 0.32, s: 0.6, k: 2 });
  const arm = mat('#15171c', { g: 0.82, m: 0.2 }), arm2 = mat('#252930', { g: 0.74, m: 0.25 }), cloth = mat('#1c1e23', { g: 0.3 });
  const strap = mat('#2a2521', { g: 0.45 }), steel = mat('#8c96a3', { g: 0.9, m: 1 }), cy = mat('#2fd8ff', { g: 0.5, e: 3.2 }), blk = mat('#0a0a0c', { g: 0.5 });
  const hair = mat('#131418', { g: 0.74 }), beard = mat('#141217', { g: 0.24 }), BLUE = lin('#2a78ff');
  // legs
  for (const [leg, sd] of [[C.legL, 1], [C.legR, -1]]) {
    const m = new MB();
    m.add(capsule(0.084, 0.2, 16, 5), T(0, -0.13, 0), cloth);
    m.add(rbox(0.13, 0.12, 0.07, 0.035), ch(T(0, -0.2, 0.066), M4.RX(-0.12)), arm2);
    m.add(rbox(0.075, 0.014, 0.016, 0.006), T(0, -0.2, 0.104), cy);
    m.add(rbox(0.013, 0.1, 0.013, 0.005), T(0.085 * sd, -0.085, 0.015), cy);
    m.add(rbox(0.05, 0.12, 0.03, 0.012), T(0.07 * sd, -0.09, 0.04), arm2);
    m.add(rbox(0.168, 0.06, 0.195, 0.03), T(0, -0.255, 0.0), arm2);
    m.add(rbox(0.16, 0.13, 0.245, 0.056), T(0, -0.322, 0.03), arm);
    m.add(rbox(0.172, 0.042, 0.258, 0.016), T(0, -0.383, 0.035), blk);
    m.add(rbox(0.12, 0.05, 0.05, 0.022), T(0, -0.3, 0.14), arm2);
    m.add(rbox(0.008, 0.024, 0.15, 0.004), T(0.081 * sd, -0.31, 0.03), cy);
    m.add(rbox(0.09, 0.012, 0.008, 0.004), T(0, -0.255, 0.1), cy);
    leg.add(R.mesh(m));
  }
  // torso
  {
    const m = new MB();
    m.add(lathe([[0, -0.06], [0.12, -0.055], [0.158, -0.01], [0.166, 0.06], [0.156, 0.12], [0, 0.13]], 20), S(1, 1, 0.8), cloth);
    m.add(rbox(0.31, 0.17, 0.235, 0.08), T(0, 0.205, 0), arm);
    m.add(rbox(0.405, 0.215, 0.28, 0.095), T(0, 0.355, 0), arm);
    m.add(rbox(0.25, 0.065, 0.2, 0.03), T(0, 0.465, -0.01), arm2);
    for (const sd of [1, -1]) {
      m.add(rbox(0.17, 0.125, 0.035, 0.026), ch(T(0.088 * sd, 0.372, 0.13), M4.RY(0.2 * sd)), arm2);
      m.add(rbox(0.12, 0.08, 0.03, 0.02), ch(T(0.09 * sd, 0.22, 0.105), M4.RY(0.15 * sd)), arm2);
      m.add(rbox(0.09, 0.012, 0.014, 0.006), ch(T(0.1 * sd, 0.43, 0.145), M4.RZ(-0.35 * sd)), cy);
      m.add(rbox(0.012, 0.1, 0.016, 0.006), T(0.065 * sd, 0.205, 0.12), cy);
      m.add(rbox(0.075, 0.085, 0.065, 0.02), T(0.135 * sd, 0.09, 0.095), strap);
      m.add(rbox(0.06, 0.02, 0.02, 0.006), T(0.135 * sd, 0.128, 0.13), steel);
      m.add(rbox(0.04, 0.012, 0.012, 0.005), T(0.135 * sd, 0.09, 0.13), cy);
    }
    m.add(rbox(0.3, 0.013, 0.016, 0.006), T(0, 0.3, 0.143), cy);
    m.add(rbox(0.05, 0.05, 0.02, 0.01), T(0, 0.37, 0.145), arm2);
    m.add(sphere(12, 8), ch(T(0, 0.37, 0.153), S(0.016, 0.016, 0.006)), cy);
    m.add(rbox(0.345, 0.056, 0.255, 0.025), T(0, 0.105, 0), strap);
    m.add(rbox(0.075, 0.05, 0.02, 0.008), T(0, 0.105, 0.13), steel);
    m.add(rbox(0.042, 0.33, 0.02, 0.01), ch(T(-0.075, 0.33, 0.142), M4.RZ(-0.3)), strap);
    m.add(rbox(0.3, 0.3, 0.15, 0.05), T(0.02, 0.34, -0.2), arm2);
    m.add(rbox(0.24, 0.12, 0.04, 0.02), T(0.02, 0.26, -0.28), arm);
    m.add(rbox(0.012, 0.18, 0.012, 0.005), T(0.02, 0.36, -0.277), cy);
    const tubeM = mat('#2a2e35', { g: 0.84, m: 0.55 });
    for (const [x, y, z, h] of [[0.13, 0.56, -0.24, 0.38], [0.05, 0.62, -0.27, 0.46], [0.17, 0.5, -0.17, 0.3], [-0.05, 0.52, -0.25, 0.3]]) {
      m.add(capsule(0.04, h - 0.08, 14, 4), T(x, y, z), tubeM);
      m.add(torus(0.043, 0.008, 16, 6), T(x, y - h * 0.18, z), steel);
      m.add(torus(0.043, 0.006, 16, 6), T(x, y + h * 0.1, z), arm);
      m.add(cyl(0.028, 0.028, 0.02, 12), T(x, y + h / 2 - 0.004, z), cy);
    }
    m.add(cyl(0.072, 0.078, 0.11, 16, false), T(0, 0.5, 0), skin);
    C.torso.add(R.mesh(m));
  }
  // arms (left = tattoo sleeve, right = armored)
  for (const [a, sd] of [[C.armL, 1], [C.armR, -1]]) {
    const m = new MB();
    m.add(rbox(0.2, 0.12, 0.23, 0.055), ch(T(0.025 * sd, 0.045, 0), M4.RZ(-0.38 * sd)), arm);
    m.add(rbox(0.16, 0.07, 0.19, 0.03), ch(T(0.075 * sd, -0.035, 0), M4.RZ(-0.7 * sd)), arm2);
    m.add(rbox(0.012, 0.014, 0.2, 0.005), ch(T(0.105 * sd, 0.02, 0), M4.RZ(-0.38 * sd)), cy);
    m.add(rbox(0.09, 0.012, 0.012, 0.005), ch(T(0.02 * sd, 0.105, 0.07), M4.RZ(-0.38 * sd)), cy);
    if (sd > 0) m.add(capsule(0.061, 0.1, 16, 5), T(0, -0.105, 0), tat);
    else { m.add(capsule(0.064, 0.1, 16, 5), T(0, -0.105, 0), cloth); m.add(rbox(0.012, 0.08, 0.012, 0.005), T(-0.064, -0.11, 0), cy); }
    m.add(capsule(0.07, 0.065, 16, 5), T(0, -0.215, 0), arm2);
    m.add(torus(0.071, 0.006, 22, 6), T(0, -0.19, 0), cy);
    m.add(rbox(0.05, 0.11, 0.03, 0.012), T(0.05 * sd, -0.22, 0.03), arm);
    m.add(sphere(16, 12), ch(T(0, -0.3, 0.005), S(0.074, 0.08, 0.074)), arm);
    m.add(rbox(0.055, 0.03, 0.065, 0.012), T(0, -0.275, 0.04), arm2);
    a.add(R.mesh(m));
  }
  // tablet (holo) in right hand
  C.tab = new Node(C.hand, [0.0, -0.035, 0.07]);
  {
    const f = new MB(), m = new MB();
    f.add(rbox(0.27, 0.004, 0.19, 0.002), null, mat('#30d8ff', { e: 1.9, k: 4 }));
    m.add(rbox(0.04, 0.014, 0.03, 0.006), T(0, -0.008, -0.07), arm2);
    C.tab.add(R.mesh(f), { fx: 1 }); C.tab.add(R.mesh(m));
  }
  // head
  {
    const m = new MB(), RX = 0.345, RY = 0.322, RZ = 0.33;
    const it = C.headC.add(null);
    m.add(sphere(44, 30), S(RX, RY, RZ), mat('#e6b08f', { g: 0.34, s: 0.75, k: 1 }));
    for (const sd of [1, -1]) {
      m.add(sphere(14, 10), ch(T(0.33 * sd, -0.03, -0.02), M4.RY(0.3 * sd), S(0.045, 0.068, 0.032)), skin);
      m.add(sphere(10, 8), ch(T(0.338 * sd, -0.03, -0.012), M4.RY(0.3 * sd), S(0.022, 0.04, 0.02)), mat('#d99b80', { g: 0.3 }));
    }
    m.add(sphere(12, 8), ch(T(0, -0.088, 0.322), S(0.018, 0.015, 0.014)), skin);
    // beard
    const bs = cull(sphere(110, 74), (x, y, z) => z > -0.12 && y < lerp(-0.6, -0.04, sstep(0.12, 0.9, Math.abs(x))) + 0.025 * Math.sin(Math.atan2(x, z) * 38));
    m.add(bs, S(RX * 1.035, RY * 1.035, RZ * 1.055), beard, (wx, wy, wz, nx, ny, nz, x, y, z) => mulc(beard.c, 0.8 + 0.4 * h3(x * 31, y * 37, z * 41)));
    m.add(sphere(18, 12), ch(T(0, -0.282, 0.205), M4.RX(0.45), S(0.095, 0.07, 0.075)), beard);
    const ms = bez([-0.085, -0.178, 0.27], [-0.045, -0.138, 0.318], [0.045, -0.138, 0.318], [0.085, -0.178, 0.27], 16);
    m.add(tube(ms, t => 0.008 + 0.011 * Math.sin(PI * t), { seg: 8, flat: 0.6, up: (k, p) => vsub(p, [0, -0.05, 0]) }), null, beard);
    // hair: faded undercut cap
    const cap = cull(sphere(44, 30), (x, y, z) => (y > -0.2 || (z < -0.15 && y > -0.82)) && !(z > 0.3 && y < 0.38));
    const fade = lin('#4a3a33');
    m.add(cap, S(RX * 1.04, RY * 1.05, RZ * 1.045), hair, (wx, wy, wz, nx, ny, nz, x, y, z) => mixc(fade, hair.c, sstep(-0.62, 0.25, y)));
    m.add(sphere(26, 18), ch(T(0, 0.225, -0.03), M4.RX(-0.12), S(0.32, 0.17, 0.335)), hair);
    const rr = rng(11), C0 = [0, -0.02, -0.02];
    const strand = (pts, w, blue) => hlock(m, pts, w, hair, blue ? BLUE : null, { ts: 0.3, tp: 1.0, c0: C0 });
    for (let i = 0; i < 12; i++) {
      const u = i / 11 * 2 - 1, az = u * 0.98, s0 = sc(RX, RY, RZ, az, 0.4, 0.95), x = Math.sin(az) * RX, h = rr();
      const tip = [x * 0.9 - 0.07 + (rr() - 0.5) * 0.08, 0.4 + h * 0.12, -0.18 - rr() * 0.12];
      strand(bez(s0, vadd(s0, [-0.01, 0.1, 0.06]), [x * 0.85 - 0.03, 0.4 + h * 0.05, 0.06], tip, 12), 0.08 + h * 0.02, (u > 0.2 && i % 2 === 0) || i === 9);
    }
    for (let i = 0; i < 4; i++) {
      const az = [-0.55, -0.1, 0.25, 0.6][i], s0 = sc(RX, RY, RZ, az, 0.5, 0.97), h = rr();
      const tip = vadd(s0, [-0.06 + (rr() - 0.5) * 0.05, 0.12 + h * 0.07, 0.02 - rr() * 0.05]);
      strand(bez(s0, vadd(s0, [0, 0.05, 0.05]), vadd(tip, [0.02, -0.05, 0.04]), tip, 8), 0.056, i === 3);
    }
    for (let i = 0; i < 8; i++) {
      const az = -PI + (i + rr() * 0.5) / 8 * TAU, s0 = sc(RX, RY, RZ, az, 1.0 + rr() * 0.15, 0.96), n = vnorm(vsub(s0, C0)), tip = vadd(s0, vadd(vmul(n, 0.1), [0, 0.06, -0.1]));
      strand(bez(s0, vadd(s0, vmul(n, 0.05)), vadd(tip, [0, -0.02, 0.04]), tip, 8), 0.062, false);
    }
    for (let i = 0; i < 9; i++) {
      const az = PI * 0.5 + i / 8 * PI, s0 = sc(RX, RY, RZ, az, 0.55 + rr() * 0.1, 0.94), n = vnorm(vsub(s0, C0)), tip = vadd(s0, vadd(vmul(n, 0.12), [0, 0.03, -0.04]));
      strand(bez(s0, vadd(s0, vmul(n, 0.05)), vadd(tip, vmul(n, -0.03)), tip, 8), 0.064, false);
    }
    it.mesh = R.mesh(m);
    finishFace(R, C, drawMaddox, RX, it);
  }
  C.light = { node: C.tab, off: [0, 0.05, 0], c: [0.25, 0.85, 1.0], i: 1.4, r: 3.2 };
  C.glow = { node: C.tab, off: [0, 0.01, 0], col: [0.25, 0.8, 1.0], size: 0.32, a: 0.55 };
  C.trail = [0.3, 0.85, 1.0]; C.accent = '#3fd4ff';
  C.pose = (C, dt, t, Rn, s) => {
    const k = C.atkW, d = C.dashW;
    let ar = -0.92 + 0.25 * Rn + s * 0.12 * Rn, az = 0.34;
    if (k > 0) { const p = C.atkP, th = p < 0.3 ? lerp(-0.9, -0.6, p / 0.3) : lerp(-0.6, -1.6, sstep(0.3, 0.5, p)); ar = lerp(ar, th, k); az = lerp(az, 0.1, k); C.torso.r[1] += 0.38 * k * sstep(0.25, 0.5, p); }
    C.armR.r[0] = lerp(ar, C.armR.r[0], d); C.armR.r[2] = lerp(az, C.armR.r[2], d);
    C.tab.r[0] = 1.2 + 0.2 * k; C.tab.r[1] = -0.3; C.tab.r[2] = 0.15;
    if (k === 0 && Rn < 0.2) C.look = damp(C.look, Math.sin(t * 0.4 + C.seed) > 0.6 ? -0.35 : 0.05, 3, dt);
    else C.look = damp(C.look, 0, 6, dt);
    C.hs.v += (-60 * C.hs.x - 7 * C.hs.v + (C.accF * 0.03)) * dt; C.hs.x += C.hs.v * dt;
  };
  return C;
}

/* -------------------------------- Rose -------------------------------- */
function buildRose(R) {
  const C = rig('Rose', { hipY: 0.36, legX: 0.072, shX: 0.152, shY: 0.355, neckY: 0.44, headOff: [0, 0.275, 0.012], handOff: [0, -0.285, 0.015], armOut: 0.16, stride: 0.36, maxSpd: 4.7 });
  const T = M4.T, S = M4.S, ch = M4.ch;
  const skin = mat('#f0cdbf', { g: 0.32, s: 0.8 }), net = mat('#ecc8ba', { g: 0.3, s: 0.6, k: 3 });
  const blk = mat('#141117', { g: 0.6 }), blk2 = mat('#1d1820', { g: 0.38 }), red = mat('#a3122a', { g: 0.62 }), red2 = mat('#6e0d1d', { g: 0.4 });
  const boot = mat('#0f0d11', { g: 0.88 }), lace = mat('#b8152f', { g: 0.6 }), silver = mat('#c4c7cf', { g: 0.92, m: 1 });
  const hair = mat('#141017', { g: 0.72 }), HRED = lin('#b5162e');
  for (const [leg, sd] of [[C.legL, 1], [C.legR, -1]]) {
    const m = new MB();
    m.add(capsule(0.05, 0.17, 16, 5), T(0, -0.125, 0), net);
    m.add(torus(0.052, 0.008, 18, 6), T(0, -0.04, 0), blk);
    m.add(rbox(0.008, 0.06, 0.006, 0.003), T(0.0, -0.01, 0.05), blk);
    m.add(cyl(0.058, 0.064, 0.14, 18), T(0, -0.25, 0), boot);
    m.add(torus(0.06, 0.011, 20, 6), T(0, -0.182, 0), red2);
    m.add(rbox(0.11, 0.09, 0.18, 0.04), T(0, -0.3, 0.035), boot);
    m.add(rbox(0.12, 0.056, 0.205, 0.022), T(0, -0.334, 0.035), boot);
    m.add(rbox(0.123, 0.013, 0.208, 0.005), T(0, -0.318, 0.035), lace);
    for (let i = 0; i < 4; i++) m.add(rbox(0.052, 0.009, 0.01, 0.003), ch(T(0, -0.2 - i * 0.028, 0.062), M4.RZ((i % 2 ? 1 : -1) * 0.5)), lace);
    m.add(rbox(0.03, 0.03, 0.02, 0.006), T(0.06 * sd, -0.24, 0.0), silver);
    leg.add(R.mesh(m));
  }
  {
    const m = new MB(), d = new MB();
    m.add(lathe([[0, 0.03], [0.118, 0.035], [0.112, 0.1], [0.128, 0.19], [0.145, 0.26], [0.132, 0.3], [0, 0.305]], 22), S(1, 1, 0.82), blk);
    for (let i = 0; i < 5; i++) for (const a of [0.6, -0.6]) m.add(rbox(0.06, 0.008, 0.008, 0.003), ch(T(0, 0.08 + i * 0.042, 0.113), M4.RZ(a)), lace);
    m.add(torus(0.132, 0.009, 28, 6), ch(T(0, 0.3, 0), S(1, 1, 0.82)), red);
    m.add(torus(0.118, 0.008, 28, 6), ch(T(0, 0.04, 0), S(1, 1, 0.82)), red);
    m.add(lathe([[0.128, 0.29], [0.152, 0.32], [0.15, 0.355], [0.1, 0.41], [0.05, 0.43], [0, 0.435]], 22), S(1, 1, 0.8), skin);
    m.add(cyl(0.05, 0.055, 0.07, 14, false), T(0, 0.445, 0), skin);
    m.add(torus(0.052, 0.012, 22, 6), T(0, 0.445, 0), blk);
    m.add(sphere(10, 8), ch(T(0, 0.432, 0.062), S(0.016, 0.02, 0.012)), red);
    m.add(torus(0.008, 0.003, 8, 4), ch(T(0, 0.452, 0.058), M4.RX(PI / 2)), silver);
    const chn = []; for (let i = 0; i <= 16; i++) { const t = i / 16; chn.push([lerp(-0.11, 0.12, t), 0.075 - Math.sin(PI * t) * 0.045, 0.104 + Math.sin(PI * t) * 0.018]); }
    for (let i = 0; i < chn.length; i++) m.add(torus(0.0085, 0.0025, 8, 4), ch(T(...chn[i]), M4.RY(i % 2 ? PI / 2 : 0), M4.RX(PI / 2)), silver);
    d.add(lathe([[0.30, -0.13], [0.24, -0.06], [0.17, 0.02], [0.125, 0.06]], 32, 0, TAU, { jag: a => -0.022 * Math.abs(Math.sin(a * 7)) }), S(1, 1, 0.85), red);
    d.add(lathe([[0.27, -0.085], [0.22, -0.03], [0.16, 0.035], [0.12, 0.065]], 32, 0, TAU, { jag: a => -0.016 * Math.abs(Math.sin(a * 10 + 0.4)) }), S(1, 1, 0.85), blk2);
    d.add(lathe([[0.235, -0.05], [0.2, -0.01], [0.15, 0.04]], 32, 0, TAU, { rm: (a, k) => k === 0 ? 1 + 0.06 * Math.sin(a * 14) : 1 }), S(1, 1, 0.85), mat('#26202a', { g: 0.4 }));
    C.torso.add(R.mesh(m)); C.torso.add(R.mesh(d), { ds: true });
  }
  // coat (off-shoulder, tattered), sways from the shoulders
  C.coat = new Node(C.torso, [0, 0.34, -0.01]);
  {
    const m = new MB(), a0 = 0.62, a1 = TAU - 0.62;
    const prof = [[0.305, -0.56], [0.282, -0.4], [0.245, -0.2], [0.21, -0.06], [0.198, 0.0], [0.19, 0.02]];
    const jag = a => -(0.06 * Math.abs(Math.sin(a * 6.5)) + 0.035 * h3(Math.floor(a * 9), 1, 2));
    const outer = lathe(prof, 40, a0, a1, { jag }), inner = flipG(lathe(prof.map(([r, y]) => [r * 0.95, y]), 40, a0, a1, { jag }));
    m.add(outer, S(1, 1, 0.92), blk, (wx, wy, wz, nx, ny, nz, x, y, z) => { const t = sstep(-0.32, -0.56, y), a = Math.atan2(x, z); return mixc(blk.c, red2.c, t * (0.45 + 0.45 * Math.sin(a * 13)) + 0.15 * sstep(0.6, 1, Math.sin(a * 3 + y * 20))); });
    m.add(inner, S(1, 1, 0.92), red2);
    m.add(torus(0.195, 0.022, 40, 8, a1 - a0), ch(T(0, 0.02, 0), S(1, 1, 0.92), M4.RY(a1 - PI / 2)), blk2);
    for (const sd of [1, -1]) m.add(tube(bez([0.13 * sd, 0.0, 0.14], [0.12 * sd, -0.15, 0.17], [0.15 * sd, -0.3, 0.2], [0.17 * sd, -0.45, 0.22], 10), t => 0.024 * (1 - t * 0.3), { seg: 6, flat: 0.45, up: (k, p) => [p[0], 0, p[2]] }), null, red);
    C.coat.add(R.mesh(m));
  }
  for (const [a, sd] of [[C.armL, 1], [C.armR, -1]]) {
    const m = new MB();
    m.add(sphere(16, 12), S(0.045, 0.044, 0.045), skin);
    const pr = [[0.108, -0.27], [0.082, -0.2], [0.062, -0.1], [0.054, -0.03]];
    const jag = ang => -0.035 * Math.abs(Math.sin(ang * 4 + sd));
    m.add(lathe(pr, 24, 0, TAU, { jag }), null, blk, (wx, wy, wz, nx, ny, nz, x, y) => mixc(blk.c, red2.c, sstep(-0.2, -0.28, y) * 0.6));
    m.add(flipG(lathe(pr.map(([r, y]) => [r * 0.9, y]), 24, 0, TAU, { jag })), null, red2);
    m.add(torus(0.056, 0.008, 20, 6), T(0, -0.035, 0), red);
    m.add(sphere(14, 10), ch(T(0, -0.285, 0.012), S(0.044, 0.05, 0.044)), skin);
    a.add(R.mesh(m));
  }
  // lantern
  C.lantern = new Node(C.hand, [0, -0.03, 0.0]);
  {
    const m = new MB(), iron = mat('#19171b', { g: 0.78, m: 0.6 });
    m.add(torus(0.032, 0.006, 18, 6), ch(T(0, -0.03, 0), M4.RX(PI / 2)), iron);
    m.add(cyl(0.014, 0.062, 0.065, 14), T(0, -0.09, 0), iron);
    m.add(cyl(0.072, 0.072, 0.014, 16), T(0, -0.123, 0), iron);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.add(cyl(0.006, 0.006, 0.13, 6), T(Math.sin(a) * 0.058, -0.19, Math.cos(a) * 0.058), iron); m.add(sphere(6, 4), ch(T(Math.sin(a) * 0.066, -0.13, Math.cos(a) * 0.066), S(0.012)), iron); }
    m.add(cyl(0.05, 0.05, 0.12, 18, false), T(0, -0.19, 0), mat('#ff2a3c', { g: 0.95, e: 2.6 }));
    m.add(sphere(12, 10), ch(T(0, -0.19, 0), S(0.028, 0.044, 0.028)), mat('#ffc6aa', { e: 5 }));
    m.add(cyl(0.077, 0.06, 0.024, 16), T(0, -0.262, 0), iron);
    m.add(cyl(0.02, 0.0, 0.055, 10), T(0, -0.3, 0), iron);
    C.lantern.add(R.mesh(m));
  }
  {
    const m = new MB(), b = new MB(), RX = 0.33, RY = 0.31, RZ = 0.32, rr = rng(5);
    const it = C.headC.add(null);
    m.add(sphere(44, 30), S(RX, RY, RZ), mat('#f0cdbf', { g: 0.32, s: 0.8, k: 1 }));
    for (const sd of [1, -1]) m.add(sphere(12, 10), ch(T(0.318 * sd, -0.05, -0.02), S(0.035, 0.06, 0.03)), skin);
    m.add(torus(0.016, 0.004, 14, 5), ch(T(0.33, -0.108, -0.01), M4.RZ(PI / 2)), silver);
    m.add(sphere(8, 6), ch(T(0.335, -0.125, -0.01), S(0.008)), red);
    const cap = cull(sphere(56, 40), (x, y, z) => !(z > 0.25 && y < 0.2 + 0.13 * Math.abs(Math.sin(Math.atan2(x, z) * 9))) && !(y < -0.8));
    m.add(cap, S(RX * 1.07, RY * 1.06, RZ * 1.07), hair);
    for (let i = 0; i < 13; i++) {
      const u = i / 12 * 2 - 1, az0 = u * 0.55, az1 = u * 0.66 - 0.1;
      const s0 = sc(RX, RY, RZ, az0 * 0.6, 1.05, 0.96), p1 = sc(RX, RY, RZ, az0, 0.74, 1.17), p2 = sc(RX, RY, RZ, az1, 0.42, 1.15);
      const tip = sc(RX, RY, RZ, az1 + (rr() - 0.5) * 0.1, 0.09 + rr() * 0.13 - (Math.abs(u) < 0.25 ? 0.06 : 0), 1.08);
      hlock(m, bez(s0, p1, p2, tip, 12), 0.088, hair, i % 4 === 1 ? HRED : null, { ts: 0.6 });
    }
    for (const sd of [1, -1]) for (let j = 0; j < 5; j++) {
      const az = sd * (0.92 + j * 0.24);
      const s0 = sc(RX, RY, RZ, az * 0.8, 0.85, 0.96), p1 = sc(RX, RY, RZ, az, 0.38, 1.2), p2 = sc(RX, RY, RZ, az + sd * 0.05, -0.35, 1.3);
      const out = [Math.sin(az), 0, Math.cos(az)];
      const tip = vadd(sc(RX, RY, RZ, az + sd * 0.14, -0.9 - j * 0.07, 1.42), vadd(vmul(out, 0.07), [0, 0.09, 0.02]));
      hlock(m, wavy(bez(s0, p1, p2, tip, 16), 0.03, 3, [0, 0, 1]), 0.115, hair, HRED, { ts: 0.38 });
    }
    for (let i = 0; i < 15; i++) {
      const az = PI * 0.5 + i / 14 * PI;
      const s0 = sc(RX, RY, RZ, az, 0.82, 0.95), p1 = sc(RX, RY, RZ, az, 0.28, 1.24), p2 = sc(RX, RY, RZ, az, -0.5, 1.36);
      const out = vnorm([Math.sin(az), 0, Math.cos(az)]);
      const tip = vadd(sc(RX, RY, RZ, az + (rr() - 0.5) * 0.18, -1.02 - rr() * 0.1, 1.44), vadd(vmul(out, 0.1), [0, 0.09, 0]));
      hlock(b, wavy(bez(s0, p1, p2, tip, 16), 0.035, 2.5, [Math.cos(az), 0, -Math.sin(az)]), 0.13, hair, i % 2 === 0 ? HRED : mixc(hair.c, HRED, 0.6), { ts: 0.3 });
    }
    hlock(m, bez([0.0, 0.3, 0.03], [0.02, 0.43, 0.06], [0.07, 0.48, 0.12], [0.1, 0.42, 0.17], 10), 0.022, hair, null, { flat: 0.6 });
    // bow on her left side
    const bp = sc(RX, RY, RZ, 0.95, 0.78, 1.17), n = vnorm(bp), t1 = vnorm(vcross([0, 1, 0], n)), t2 = vcross(n, t1);
    const BF = [t1[0], t1[1], t1[2], 0, t2[0], t2[1], t2[2], 0, n[0], n[1], n[2], 0, bp[0], bp[1], bp[2], 1];
    const bowB = mat('#151218', { g: 0.75 }), bowR = mat('#a8142c', { g: 0.75 });
    const BF2 = ch(BF, M4.RZ(PI / 2 - 0.5));
    for (const sd of [1, -1]) {
      m.add(sphere(18, 12), ch(BF2, T(0.118 * sd, 0.012, -0.01), M4.RZ(-0.32 * sd), S(0.135, 0.088, 0.04)), bowB);
      m.add(sphere(14, 10), ch(BF2, T(0.11 * sd, 0.012, 0.016), M4.RZ(-0.32 * sd), S(0.082, 0.048, 0.02)), bowR);
      m.add(torus(0.1, 0.007, 22, 5), ch(BF2, T(0.118 * sd, 0.012, 0.0), M4.RX(PI / 2), M4.S(1.3, 1, 0.85)), bowR);
    }
    const ld = [-t1[1], -t2[1], -n[1]];
    for (const sd of [1, -1]) { const side = vmul(vnorm(vcross(ld, [0, 0, 1])), 0.05 * sd); m.add(tube(bez([0, 0, 0.01], vadd(vmul(ld, 0.06), vmul(side, 0.6)), vadd(vmul(ld, 0.12), side), vadd(vmul(ld, 0.19), vmul(side, 1.4)), 8), t => 0.022 * (1 - t * 0.35), { seg: 6, flat: 0.35, cap0: false }), BF, bowR); }
    m.add(sphere(12, 10), ch(BF, S(0.052, 0.05, 0.045)), bowR);
    it.mesh = R.mesh(m); C.hairB.add(R.mesh(b));
    finishFace(R, C, drawRose, RX, it);
  }
  C.light = { node: C.lantern, off: [0, -0.19, 0], c: [1.0, 0.16, 0.2], i: 3.0, r: 5.5 };
  C.glow = { node: C.lantern, off: [0, -0.19, 0], col: [1.0, 0.22, 0.28], size: 0.5, a: 0.7 };
  C.trail = [1.0, 0.25, 0.35]; C.accent = '#ff3b55';
  C.pose = (C, dt, t, Rn, s) => {
    const k = C.atkW, d = C.dashW, p = C.atkP;
    let ar = -0.5 + s * 0.28 * Rn, az = -0.48;
    if (k > 0) { const sw = p < 0.3 ? lerp(-0.2, 1.0, p / 0.3) : lerp(1.0, -2.1, sstep(0.3, 0.62, p)); ar = lerp(ar, sw, k); az = lerp(az, -0.4, k); C.torso.r[1] += (p < 0.3 ? -0.3 : 0.45) * k; }
    C.armR.r[0] = lerp(ar, C.armR.r[0], d); C.armR.r[2] = lerp(az, C.armR.r[2], d);
    const P = C.pend, K = 40, D = 3.0;
    P.vx += (-K * P.x - D * P.vx + C.accF * 0.9 + s * Rn * 5) * dt; P.vz += (-K * P.z - D * P.vz + C.accR * 0.9) * dt;
    P.x = clamp(P.x + P.vx * dt, -1.1, 1.1); P.z = clamp(P.z + P.vz * dt, -1.1, 1.1);
    C.lantern.r[0] = -(C.armR.r[0] + C.hips.r[0]) + P.x; C.lantern.r[2] = -(C.armR.r[2] + C.hips.r[2]) + P.z;
    const cs = C.cs, tgt = 0.26 * Rn + 0.55 * d + clamp(C.accF * 0.02, -0.2, 0.3);
    cs.v += (-55 * (cs.x - tgt) - 6 * cs.v) * dt; cs.x += cs.v * dt;
    cs.vz += (-55 * (cs.z + clamp(C.accR * 0.015, -0.2, 0.2)) - 6 * cs.vz) * dt; cs.z += cs.vz * dt;
    C.coat.r[0] = cs.x; C.coat.r[2] = cs.z + s * 0.03 * Rn;
    C.hs.v += (-50 * (C.hs.x - (0.1 * Rn + 0.25 * d)) - 6 * C.hs.v + C.accF * 0.02) * dt; C.hs.x += C.hs.v * dt;
    C.hairB.r[0] = C.hs.x; C.hairB.r[2] = Math.sin(t * 1.3 + C.seed) * 0.015;
    C.look = damp(C.look, (k === 0 && Rn < 0.2 && Math.sin(t * 0.35 + 2) > 0.7) ? 0.3 : 0, 3, dt);
  };
  return C;
}

/* ------------------------------ companions ------------------------------ */
function buildDrone(R) {
  const B = { root: new Node(null), pos: [0, 1.2, 0], yaw: 0, seed: 1.3, off: [-0.62, 1.15, 0.35], zip: 0 };
  B.body = new Node(B.root);
  const m = new MB(), T = M4.T, S = M4.S, ch = M4.ch;
  const shell = mat('#1b1f26', { g: 0.92, m: 0.4 }), visor = mat('#05070a', { g: 0.97 }), cy = mat('#3ddcff', { g: 0.5, e: 3.6 }), joint = mat('#2b313a', { g: 0.82, m: 0.5 });
  m.add(sphere(30, 22), S(0.15, 0.14, 0.145), shell);
  m.add(sphere(30, 22), ch(T(0, -0.005, 0.052), S(0.125, 0.097, 0.108)), visor);
  for (const sd of [1, -1]) {
    m.add(sphere(14, 10), ch(T(0.05 * sd, 0.005, 0.157), S(0.027, 0.034, 0.012)), cy);
    m.add(cyl(0.066, 0.0, 0.16, 16), ch(T(0.088 * sd, 0.15, -0.01), M4.RZ(-0.42 * sd)), shell);
    m.add(cyl(0.034, 0.0, 0.09, 12), ch(T(0.092 * sd, 0.15, 0.03), M4.RZ(-0.42 * sd)), cy);
    m.add(sphere(10, 8), ch(T(0.1 * sd, -0.045, 0.13), S(0.012, 0.008, 0.006)), cy);
    m.add(capsule(0.024, 0.05, 10, 4), ch(T(0.15 * sd, -0.075, 0), M4.RZ(0.45 * sd)), joint);
    m.add(sphere(12, 8), ch(T(0.172 * sd, -0.12, 0.01), S(0.032)), shell);
    m.add(capsule(0.027, 0.04, 10, 4), T(0.055 * sd, -0.175, 0), joint);
    m.add(sphere(12, 8), ch(T(0.055 * sd, -0.22, 0.015), S(0.036, 0.026, 0.046)), shell);
  }
  m.add(torus(0.148, 0.006, 36, 6), ch(T(0, -0.02, 0), M4.RX(0.1)), cy);
  m.add(rbox(0.05, 0.012, 0.01, 0.005), T(0, -0.055, 0.159), cy);
  B.body.add(R.mesh(m));
  B.glows = [{ off: [0.05, 0.005, 0.17], col: [0.3, 0.85, 1], size: 0.09, a: 0.8 }, { off: [-0.05, 0.005, 0.17], col: [0.3, 0.85, 1], size: 0.09, a: 0.8 }, { off: [0, -0.26, 0], col: [0.25, 0.7, 1], size: 0.22, a: 0.5 }];
  return B;
}
function buildGhost(R) {
  const B = { root: new Node(null), pos: [0, 1.2, 0], yaw: 0, seed: 4.1, off: [0.6, 1.05, 0.3], zip: 0 };
  B.body = new Node(B.root);
  const d = new MB(), T = M4.T, S = M4.S, ch = M4.ch;
  const prof = [[0.128, -0.125], [0.124, -0.06], [0.119, 0.0], [0.11, 0.06], [0.09, 0.112], [0.055, 0.147], [0.0, 0.16]];
  d.add(lathe(prof, 36, 0, TAU, { jag: a => 0.028 * Math.sin(a * 6) - 0.01 }), null, mat('#f3f1fb', { g: 0.6, s: 0.9, e: 0.3, k: 1, w: (wx, wy, wz, x, y) => clamp((-y - 0.02) / 0.1, 0, 1) * 0.8 }));
  for (const sd of [1, -1]) d.add(sphere(12, 8), ch(T(0.125 * sd, -0.005, 0.03), M4.RZ(0.6 * sd), S(0.048, 0.03, 0.03)), mat('#f3f1fb', { g: 0.55, s: 0.9, e: 0.3 }));
  const it = B.body.add(R.mesh(d), { ds: true });
  B.texO = R.tex(faceCanvas(0.13, drawGhost, false)); B.texB = R.tex(faceCanvas(0.13, drawGhost, true));
  it.decal = B.texO; it.dxf = [0.5 / 0.13, 0.5 / 0.13, 0.5, 0.5]; B.face = it; B.blinkT = 2; B.blink = 0;
  B.glows = [{ off: [0, 0.0, 0], col: [0.75, 0.75, 1.0], size: 0.5, a: 0.22 }];
  return B;
}

/* ------------------------------ animation ------------------------------ */
function animChar(C, dt, t) {
  const sp = Math.hypot(C.vel[0], C.vel[1]);
  C.run = damp(C.run, sstep(0.2, C.o.maxSpd * 0.75, sp), 12, dt);
  const Rn = C.run;
  if (sp > 0.05) C.phase += sp * dt / C.o.stride * PI * 0.5;
  const s = Math.sin(C.phase), c = Math.cos(C.phase), br = Math.sin(t * 2.1 + C.seed) * (1 - Rn), d = C.dashW, hp = C.happy;
  C.hips.p[1] = C.o.hipY + Math.abs(c) * 0.05 * Rn - 0.012 * Rn + br * 0.006 - d * 0.02 + Math.abs(Math.sin(hp * 14)) * 0.12 * hp;
  C.hips.r[0] = 0.13 * Rn + 0.42 * d; C.hips.r[2] = s * 0.045 * Rn;
  C.hips.s = [1 - 0.07 * d, 1 - 0.05 * d + 0.04 * hp, 1 + 0.14 * d];
  C.torso.r[1] = -s * 0.13 * Rn; C.torso.s = [1, 1 + br * 0.012, 1];
  C.neck.r[0] = -0.08 * Rn - 0.25 * d + Math.sin(t * 1.3 + C.seed) * 0.025 * (1 - Rn) - 0.15 * hp;
  C.neck.r[1] = s * 0.08 * Rn + C.look * (1 - Rn); C.neck.r[2] = Math.sin(t * 0.9 + C.seed) * 0.035 * (1 - Rn);
  C.legL.r[0] = s * 0.85 * Rn + 0.55 * d; C.legR.r[0] = -s * 0.85 * Rn - 0.35 * d;
  C.armL.r[0] = -s * 0.8 * Rn + 0.9 * d - 0.5 * hp; C.armL.r[2] = C.o.armOut + 0.08 * Rn + 0.25 * d + 0.9 * hp;
  C.armR.r[0] = s * 0.8 * Rn + 0.9 * d; C.armR.r[2] = -C.o.armOut - 0.08 * Rn - 0.25 * d;
  if (C.pose) C.pose(C, dt, t, Rn, s);
  C.blinkT -= dt; if (C.blinkT < 0) { C.blink = 0.13; C.blinkT = 2.2 + Math.random() * 3; }
  if (C.blink > 0) C.blink -= dt;
  C.face.decal = C.blink > 0 ? C.texB : C.texO;
  C.root.p = [C.pos[0], C.pos[1], C.pos[2]]; C.root.r[1] = C.yaw;
  nodeUpdate(C.root, null);
  return s;
}
function animBuddy(B, owner, dt, t) {
  const yw = owner.yaw, fx = Math.sin(yw), fz = Math.cos(yw), lx = Math.cos(yw), lz = -Math.sin(yw);
  let tx = owner.pos[0] + lx * B.off[0] - fx * B.off[2], tz = owner.pos[2] + lz * B.off[0] - fz * B.off[2], ty = B.off[1] + Math.sin(t * 2.3 + B.seed) * 0.07;
  let k = 5;
  if (B.zip > 0) { B.zip -= dt; tx = B.zipTo[0]; ty = B.zipTo[1]; tz = B.zipTo[2]; k = 14; }
  const px = B.pos[0], pz = B.pos[2];
  B.pos = [damp(B.pos[0], tx, k, dt), damp(B.pos[1], ty, k * 0.8, dt), damp(B.pos[2], tz, k, dt)];
  const vx = (B.pos[0] - px) / Math.max(dt, 1e-3), vz = (B.pos[2] - pz) / Math.max(dt, 1e-3), sp = Math.hypot(vx, vz);
  const want = sp > 0.4 ? Math.atan2(vx, vz) : (B.face ? owner.yaw : owner.yaw);
  B.yaw += angWrap(want - B.yaw) * (1 - Math.exp(-6 * dt));
  B.root.p = B.pos.slice(); B.root.r = [clamp(sp * 0.06, 0, 0.35), B.yaw, Math.sin(t * 1.7 + B.seed) * 0.08];
  if (B.spin > 0) { B.spin -= dt; B.root.r[1] += (1 - B.spin / 0.5) * TAU; }
  if (B.texO) { B.blinkT -= dt; if (B.blinkT < 0) { B.blink = 0.12; B.blinkT = 2.5 + Math.random() * 3; } if (B.blink > 0) B.blink -= dt; B.face.decal = B.blink > 0 ? B.texB : B.texO; }
  nodeUpdate(B.root, null);
}
function snapshot(C) { const out = []; (function walk(n) { for (const it of n.items) if (!it.fx && it.mesh) out.push({ mesh: it.mesh, m: n.w }); for (const c of n.ch) walk(c); })(C.root); return out; }
