'use strict';
/* =====================================================================
   v4 character models (converted from maddox_v4.glb / rose_v4.glb):
   loading, live bone posing, draw collection
   ===================================================================== */
function qm4(q) {
  const [x, y, z, w] = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1];
}
const rotT = m => [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];

async function fetchBytes(url, onProg) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' returned HTTP ' + r.status);
  const total = +r.headers.get('content-length') || 0;
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); if (onProg) onProg(1); return b; }
  const rd = r.body.getReader(), chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    chunks.push(value); got += value.length; if (onProg && total) onProg(Math.min(1, got / total));
  }
  const out = new Uint8Array(got); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  if (onProg) onProg(1);
  return out.buffer;
}
function unb64(s) { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u.buffer; }

// <who>.json holds the rig, parts, draws and base64 geometry; textures are separate JPEG/PNG files beside it
async function loadCharModel(R, url, onProg) {
  let pj = 0, pt = 0; const prog = () => { if (onProg) onProg(0.45 * pj + 0.55 * pt); };
  const J = JSON.parse(new TextDecoder().decode(await fetchBytes(url, p => { pj = p; prog(); })));
  if (!J || J.v !== 2 || !J.geo) throw new Error(url + ' is not a model file');
  const buf = unb64(J.geo), base = 0, dir = url.slice(0, url.lastIndexOf('/') + 1);
  const texTotal = J.tex.reduce((a, t) => a + t.n, 0) || 1; let texGot = 0;
  const texs = await Promise.all(J.tex.map(async t => {
    const r = await fetch(dir + t.f); if (!r.ok) throw new Error(t.f + ' returned HTTP ' + r.status);
    const blob = await r.blob();
    let bmp;
    try { bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch (e) { bmp = await createImageBitmap(blob); }
    const tx = R.glbTex(bmp, t.kind === 'srgb'); if (bmp.close) bmp.close();
    texGot += t.n; pt = texGot / texTotal; prog();
    return tx;
  }));
  const bones = J.bones.map(b => { const W = qm4(b.W); return { name: b.name, parent: b.parent, L: M4.ch(M4.T(b.t[0], b.t[1], b.t[2]), qm4(b.q), M4.S(b.s[0], b.s[1], b.s[2])), W, Wi: rotT(W) }; });
  const bi = {}; bones.forEach((b, i) => { bi[b.name] = i; });
  let tris = 0;
  const draws = J.draws.map(d => {
    tris += d.ni / 3;
    return { part: d.part, mesh: R.glbMesh(buf, base + d.vo, d.nv, base + d.io, d.ni), dq: M4.ch(M4.T(d.qc[0], d.qc[1], d.qc[2]), M4.S(d.qs[0], d.qs[1], d.qs[2])),
      uq: new Float32Array(d.uq), albT: d.alb >= 0 ? texs[d.alb] : null, nrmT: d.nrm >= 0 ? texs[d.nrm] : null, ns: d.ns, blend: !!d.blend };
  });
  const parts = J.parts.map((p, i) => ({ name: p.name, bone: p.bone, m: p.m, buddy: !!p.buddy, draws: draws.filter(d => d.part === i) }));
  const rest = []; bones.forEach((b, i) => { rest[i] = b.parent >= 0 ? M4.mul(rest[b.parent], b.L) : b.L; });
  return { who: J.who, rigScale: J.rigScale[0], bones, bi, parts, attach: J.attach, rest, tris, bytes: buf.byteLength + texTotal };
}

/* ---- hooking a model onto a game character / companion ---- */
function glbAttach(C, Mdl) {
  C.glb = Mdl; C.gbw = null;
  // foot points (rig space, at rest) expressed in each shin's bone space, for footprints
  C.gfoot = {};
  for (const sd of ['L', 'R']) {
    const i = Mdl.bi['shin.' + sd], h = Mdl.rest[i];
    C.gfoot[sd] = { bone: i, p: M4.pt(M4.inv(h), [h[12], 0.03, h[14] + 0.05]) };
  }
  // world-space leg length decides the run cycle's stride, so the feet don't skate
  const hipY = Mdl.rest[Mdl.bi.hips][13] * Mdl.rigScale;
  C.o.stride = C.o.stride * hipY / C.o.hipY;
  const at = Mdl.attach.tablet || Mdl.attach.flame;
  C.lightPt = () => vadd(glbPt(C, at), [0, 0.04, 0]);
  C.glowPt = () => glbPt(C, at);
}
function glbAttachBuddy(Bd, Mdl) { Bd.glbPart = Mdl.parts.find(p => p.buddy) || null; }
const glbPt = (C, a) => M4.pt(C.gbw[a.bone], a.p);
function glbFoot(C, sd) { const f = C.gfoot[sd]; return M4.pt(C.gbw[f.bone], f.p); }

/* ---- live pose: the Blender script's pose maths, fed by gameplay state ---- */
function glbAngles(C, t) {
  const Rn = C.run, d = C.dashW, hp = C.happy, s = Math.sin(C.phase), c = Math.cos(C.phase);
  const U = t * 2.1 + C.seed, br = Math.sin(U) * (1 - Rn), ao = C.o.armOut;
  const R = {
    hips: [0.13 * Rn + 0.42 * d, 0, s * 0.045 * Rn],
    spine: [0, -s * 0.13 * Rn, 0],
    head: [-0.08 * Rn + Math.sin(U + 1) * 0.03 * (1 - Rn) - 0.25 * d - 0.15 * hp, s * 0.08 * Rn + C.look * (1 - Rn), Math.sin(U + 2) * 0.04 * (1 - Rn)],
    'thigh.L': [s * 0.85 * Rn + 0.55 * d, 0, 0], 'thigh.R': [-s * 0.85 * Rn - 0.35 * d, 0, 0],
    'shin.L': [Rn * (0.15 + 0.85 * Math.max(0, s)) + 0.5 * d, 0, 0], 'shin.R': [Rn * (0.15 + 0.85 * Math.max(0, -s)) + 0.25 * d, 0, 0],
    'upper_arm.L': [-s * 0.8 * Rn + 0.9 * d - 0.5 * hp, 0, ao + 0.08 * Rn + br * 0.02 + 0.25 * d + 0.9 * hp],
    'upper_arm.R': [s * 0.8 * Rn + 0.9 * d, 0, -ao - 0.08 * Rn - br * 0.02 - 0.25 * d],
    'forearm.L': [-0.2 - 0.4 * Rn, 0, 0], 'forearm.R': [-0.2 - 0.4 * Rn, 0, 0],
  };
  const L = { hips: [0, Math.abs(c) * 0.05 * Rn - 0.012 * Rn + br * 0.006 - d * 0.02 + Math.abs(Math.sin(hp * 14)) * 0.12 * hp, 0] };
  const S = { hips: [1 - 0.07 * d, 1 - 0.05 * d + 0.04 * hp, 1 + 0.14 * d], spine: [1, 1 + br * 0.012, 1] };
  const k = C.atkW, p = C.atkP, armR = R['upper_arm.R'];
  if (C.name === 'Maddox') {
    let ua = [-0.55 + 0.2 * Rn + s * 0.1 * Rn, 0, 0.3], fa = [-0.5, 0, 0];
    if (k > 0.001) {
      const th = p < 0.3 ? lerp(-0.9, -0.6, p / 0.3) : lerp(-0.6, -1.6, sstep(0.3, 0.5, p));
      ua = [lerp(ua[0], th * 0.85, k), 0, lerp(0.3, 0.08, k)];
      fa = [lerp(-0.5, -0.12, k * sstep(0.3, 0.5, p)), 0, 0];
      R.spine[1] += 0.38 * k * sstep(0.25, 0.5, p); R.head[0] -= 0.05 * k;
    }
    R['upper_arm.R'] = [lerp(ua[0], armR[0], d), 0, lerp(ua[2], armR[2], d)];
    R['forearm.R'] = [lerp(fa[0], -0.2, d), 0, 0];
  } else {
    let ua = [-0.45 + s * 0.28 * Rn, 0, -0.48], fa = [-0.15, 0, 0];
    if (k > 0.001) {
      const sw = p < 0.3 ? lerp(-0.2, 1.0, p / 0.3) : lerp(1.0, -2.1, sstep(0.3, 0.62, p));
      ua = [lerp(ua[0], sw, k), 0, lerp(-0.48, -0.4, k)]; fa = [lerp(-0.15, -0.3, k), 0, 0];
      R.spine[1] += (p < 0.3 ? -0.3 : 0.45) * k;
    }
    ua = [lerp(ua[0], armR[0], d), 0, lerp(ua[2], armR[2], d)];
    R['upper_arm.R'] = ua; R['forearm.R'] = fa;
    const P = C.pend;   // lantern pendulum, coat and hair springs come from the game's own pose code
    R.lantern = [-(ua[0] + fa[0] + R.hips[0]) + P.x, 0, -(ua[2] + R.hips[2]) + P.z];
    R.coat = [C.cs.x, 0, C.cs.z + s * 0.03 * Rn];
    R.hair_back = [C.hs.x, 0, Math.sin(t * 1.3 + C.seed) * 0.015];
  }
  return { R, L, S };
}
function glbPose(C, t) {
  const Mdl = C.glb, P = glbAngles(C, t), bw = C.gbw || (C.gbw = []);
  const root = M4.ch(M4.T(C.pos[0], C.pos[1], C.pos[2]), M4.RY(C.yaw), M4.S(Mdl.rigScale));
  for (let i = 0; i < Mdl.bones.length; i++) {
    const b = Mdl.bones[i];
    let m = M4.mul(b.parent >= 0 ? bw[b.parent] : root, b.L);
    const d = P.L[b.name]; if (d) { const v = M4.dir(b.Wi, d); m = M4.mul(m, M4.T(v[0], v[1], v[2])); }
    const e = P.R[b.name], s = P.S[b.name];
    if (e || s) m = M4.ch(m, b.Wi, M4.trs([0, 0, 0], e || [0, 0, 0], s || [1, 1, 1]), b.W);
    bw[i] = m;
  }
}

/* ---- draw collection ---- */
function glbItems(C, out, withGlass) {
  for (const p of C.glb.parts) {
    if (p.buddy) continue;
    const pm = M4.mul(C.gbw[p.bone], p.m), nm = M4.nrm(pm);
    for (const d of p.draws) {
      if (d.blend && !withGlass) continue;
      out.push({ g: true, mesh: d.mesh, m: M4.mul(pm, d.dq), nm, d, cast: !d.blend });
    }
  }
  return out;
}
function glbCollect(C, F) {
  if (!C.gbw) return;
  for (const it of glbItems(C, [], true)) { if (it.d.blend) (F.glass || (F.glass = [])).push(it); else F.opaque.push(it); }
}
function glbCollectBuddy(Bd, F) {
  const pm = Bd.body.w, nm = M4.nrm(pm);
  for (const d of Bd.glbPart.draws) F.opaque.push({ g: true, mesh: d.mesh, m: M4.mul(pm, d.dq), nm, d });
}
const glbSnapshot = C => (C.gbw ? glbItems(C, [], false) : []);
