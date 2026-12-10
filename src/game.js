'use strict';
/* =====================================================================
   Game layer: input, movement, follow AI, camera, fx, HUD
   ===================================================================== */
function boot() {
  const cv = document.getElementById('c'), loadEl = document.getElementById('load'), loadTx = document.getElementById('loadtx');
  let R = null;
  try { R = makeRenderer(cv); } catch (e) { console.error(e); }
  if (!R) { loadTx.textContent = 'This prototype needs WebGL2. Try a recent Chrome, Safari or Firefox.'; return; }
  const step = (msg, fn) => new Promise((res, rej) => { loadTx.textContent = msg; setTimeout(() => { try { fn(); res(); } catch (e) { rej(e); } }, 20); });
  const B = {};
  step('Raising the clockwork hub…', () => { B.W = buildWorld(R); })
    .then(() => step('Sculpting Maddox…', () => { B.M = buildMaddox(R); B.D = buildDrone(R); }))
    .then(() => step('Sculpting Rose…', () => { B.Ro = buildRose(R); B.Gh = buildGhost(R); }))
    .then(() => loadV4(R, B, loadTx))
    .then(() => start(R, B))
    .catch(e => { console.error(e); loadTx.textContent = 'Something went wrong while loading: ' + e.message; });
}

// the v4 character models; if they can't be loaded the built-in characters stay in place
async function loadV4(R, B, loadTx) {
  if (/classic/.test(location.search + location.hash)) return;   // #classic shows the original built-in characters
  const prog = [0, 0], show = () => { loadTx.textContent = 'Bringing in Maddox & Rose… ' + Math.round((prog[0] + prog[1]) * 50) + '%'; };
  show();
  try {
    const [mm, rm] = await Promise.all([
      loadCharModel(R, 'models/maddox.json', p => { prog[0] = p; show(); }),
      loadCharModel(R, 'models/rose.json', p => { prog[1] = p; show(); })]);
    glbAttach(B.M, mm); glbAttach(B.Ro, rm); glbAttachBuddy(B.D, mm); glbAttachBuddy(B.Gh, rm);
  } catch (e) { console.warn('v4 models unavailable, using the built-in characters:', e); B.v4err = String(e && e.message || e); }
}

function start(R, B) {
  const { W, M, Ro } = B, cv = R.gl.canvas, $ = id => document.getElementById(id);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = { t: 0, state: 'intro', chars: [M, Ro], buddies: [B.D, B.Gh], active: 0, parts: [], ghosts: [], fxm: [], dmg: [], freeze: 0, zoom: 1, trigCD: {}, idle: [0, 0] };
  G.cam = { tgt: [0, 0.7, 5.4], d: 3.4, p: 0.18, y: 0, shake: 0, intro: 0, pos: [0, 2, 9] };
  M.pos = W.spawn[0].slice(); Ro.pos = W.spawn[1].slice(); M.yaw = 0.25; Ro.yaw = -0.2;
  B.D.pos = [M.pos[0] - 0.6, 1.2, M.pos[2] + 0.3]; B.Gh.pos = [Ro.pos[0] + 0.6, 1.1, Ro.pos[2] + 0.3];
  const slashM = { Maddox: mkSlash('#2fd8ff'), Rose: mkSlash('#ff2a44') };
  function mkSlash(hex) { const m = new MB(); m.add(crescent(0.5, 1.5, -1.25, 1.25, 40), null, mat(hex, { e: 2.6, k: 7 })); return R.mesh(m); }
  const beamM = R.mesh(new MB().add(cyl(0.035, 0.035, 1, 8, false), M4.T(0, 0.5, 0), mat('#5fe4ff', { e: 3.0 })));
  const ringM = R.mesh(new MB().add(disc(1, 48), null, mat('#ffffff', { e: 2.0, k: 12 })));

  /* ------------------------------ input ------------------------------ */
  const keys = {};
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const pinch = { ids: new Map(), d0: 0, z0: 1 };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
    if (!keys[k]) { keys[k] = true; press(k); }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; stick.id = null; showStick(false); });
  function press(k) {
    if (G.state === 'intro') { if (k.length === 1 || k === 'enter' || k === ' ' || k.startsWith('arrow')) begin(); return; }
    if (k === ' ' || k === 'shift' || k === 'l') dash(cur());
    else if (k === 'j' || k === 'k' || k === 'enter') attack(cur());
    else if (k === 'q' || k === 'e' || k === 'tab') setActive(1 - G.active);
    else if (k === '1') setActive(0); else if (k === '2') setActive(1);
    else if (k === '-' || k === '_') G.zoom = clamp(G.zoom * 1.12, 0.55, 1.45); else if (k === '=' || k === '+') G.zoom = clamp(G.zoom / 1.12, 0.55, 1.45);
  }
  const knob = $('knob'), base = $('stick');
  function showStick(on, x, y) { base.style.opacity = on ? '1' : '0'; if (on) { base.style.left = x + 'px'; base.style.top = y + 'px'; knob.style.transform = 'translate(-50%,-50%)'; } }
  cv.addEventListener('pointerdown', e => {
    cv.focus({ preventScroll: true });
    if (G.state === 'intro') { begin(); return; }
    if (e.pointerType === 'mouse') { if (e.button === 0) attack(cur()); return; }
    pinch.ids.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.ids.size === 2 && stick.id === null) { const [a, b] = [...pinch.ids.values()]; pinch.d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pinch.z0 = G.zoom; return; }
    if (stick.id === null && e.clientX < innerWidth * 0.55) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; showStick(true, e.clientX, e.clientY); cv.setPointerCapture(e.pointerId); }
  });
  cv.addEventListener('pointermove', e => {
    if (pinch.ids.has(e.pointerId)) pinch.ids.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.ids.size === 2 && stick.id === null) { const [a, b] = [...pinch.ids.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch.d0 > 0) G.zoom = clamp(pinch.z0 * pinch.d0 / d, 0.55, 1.45); }
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const r = 48, l = Math.hypot(dx, dy);
    if (l > r) { stick.ox += dx - dx / l * r * 1.0; stick.oy += dy - dy / l * r * 1.0; dx = dx / l * r; dy = dy / l * r; base.style.left = stick.ox + 'px'; base.style.top = stick.oy + 'px'; }
    stick.x = dx / r; stick.y = dy / r; knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const up = e => { pinch.ids.delete(e.pointerId); if (pinch.ids.size < 2) pinch.d0 = 0; if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; showStick(false); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); G.zoom = clamp(G.zoom * Math.exp(e.deltaY * 0.0012), 0.55, 1.45); }, { passive: false });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const btn = (id, fn) => { const el = $(id); el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (G.state === 'intro') { begin(); return; } fn(); el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 120); }); };
  btn('bAtk', () => attack(cur())); btn('bDash', () => dash(cur())); btn('bSwap', () => setActive(1 - G.active));
  for (const el of document.querySelectorAll('.pc')) el.addEventListener('click', e => { e.stopPropagation(); if (G.state === 'intro') begin(); setActive(+el.dataset.i); });
  $('help').addEventListener('click', e => { e.stopPropagation(); $('helpp').classList.toggle('on'); });
  $('helpp').addEventListener('click', () => $('helpp').classList.remove('on'));
  $('intro').addEventListener('pointerdown', e => { e.preventDefault(); begin(); });
  document.body.classList.toggle('touch', coarse);
  addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

  function moveInput() {
    let x = 0, z = 0;
    if (keys.a || keys.arrowleft) x -= 1; if (keys.d || keys.arrowright) x += 1; if (keys.w || keys.arrowup) z -= 1; if (keys.s || keys.arrowdown) z += 1;
    if (stick.id !== null) { x = stick.x; z = stick.y; const l = Math.hypot(x, z); if (l < 0.15) x = z = 0; }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    return [x, z];
  }
  const cur = () => G.chars[G.active];
  function begin() {
    if (G.state !== 'intro') return;
    G.state = 'play'; document.body.classList.add('playing'); $('intro').classList.add('gone');
    toast('Explore the hub: whack the dummies, cross the bridge, try the door.', 3.6);
  }
  function setActive(i) {
    if (i === G.active || G.state !== 'play') { if (G.state === 'play' && i === G.active) cur().happy = 0.5; return; }
    G.active = i; const C = cur(); C.happy = 0.55;
    for (const el of document.querySelectorAll('.pc')) el.classList.toggle('on', +el.dataset.i === i);
    burst(C.pos[0], 0.7, C.pos[2], C.trail, 22, 2.4, 4);
    G.parts.push({ x: C.pos[0], y: 0.03, z: C.pos[2], vx: 0, vy: 0, vz: 0, life: 0.45, max: 0.45, size: 0.4, grow: 3.2, r: C.trail[0], g: C.trail[1], b: C.trail[2], a: 1, mode: 5 });
  }

  /* ------------------------------ actions ------------------------------ */
  function dash(C) {
    if (C.dashCD > 0 || C.dashT > 0) return;
    let [x, z] = moveInput(); if (C !== cur()) { x = C.vel[0]; z = C.vel[1]; }
    let l = Math.hypot(x, z); if (l < 0.1) { x = Math.sin(C.yaw); z = Math.cos(C.yaw); l = 1; }
    C.dashDir = [x / l, z / l]; C.dashT = 0.2; C.dashCD = 0.55; C.ghostT = 0; C.atkT = 0;
    G.parts.push({ x: C.pos[0], y: 0.03, z: C.pos[2], vx: 0, vy: 0, vz: 0, life: 0.35, max: 0.35, size: 0.3, grow: 4, r: C.trail[0], g: C.trail[1], b: C.trail[2], a: 1, mode: 5 });
    for (let i = 0; i < 8; i++) puff(C.pos[0] - C.dashDir[0] * 0.2 + (Math.random() - 0.5) * 0.3, C.pos[2] - C.dashDir[1] * 0.2 + (Math.random() - 0.5) * 0.3, 0.55);
  }
  function attack(C) {
    if (C.atkCD > 0 || C.dashT > 0) return;
    const tgt = nearestDummy(C, 3.2);
    let dir; if (tgt) { const dx = tgt.x - C.pos[0], dz = tgt.z - C.pos[2], l = Math.hypot(dx, dz) || 1; dir = [dx / l, dz / l]; }
    else { let [x, z] = C === cur() ? moveInput() : [0, 0]; const l = Math.hypot(x, z); dir = l > 0.1 ? [x / l, z / l] : [Math.sin(C.yaw), Math.cos(C.yaw)]; }
    C.atkDir = dir; C.atkDur = C === M ? 0.36 : 0.42; C.atkT = C.atkDur; C.atkCD = C.atkDur * 0.92; C.atkHit = false; C.hitAt = C === M ? 0.38 : 0.45; C.atkN++;
  }
  function nearestDummy(C, maxD) { let best = null, bd = maxD; for (const d of W.dummies) { const dist = Math.hypot(d.x - C.pos[0], d.z - C.pos[2]); if (dist < bd) { bd = dist; best = d; } } return best; }
  function doHit(C) {
    const fx = C.atkDir[0], fz = C.atkDir[1], yaw = Math.atan2(fx, fz), isM = C === M;
    const flip = C.atkN % 2 ? 1 : -1;
    G.fxm.push({ mesh: slashM[C.name], x: C.pos[0] + fx * 0.15, y: isM ? 0.75 : 0.62, z: C.pos[2] + fz * 0.15, yaw, roll: isM ? 0 : 0.35 * flip, sx: flip, s0: isM ? 0.75 : 0.65, s1: isM ? 1.45 : 1.15, t: 0, T: 0.28 });
    const range = isM ? 2.7 : 1.9, cone = isM ? 0.5 : 0.1;
    let hit = null;
    for (const d of W.dummies) {
      const dx = d.x - C.pos[0], dz = d.z - C.pos[2], dist = Math.hypot(dx, dz);
      if (dist > range) continue; if ((dx * fx + dz * fz) / Math.max(dist, 1e-3) < cone && dist > 0.95) continue;
      hit = d; const ux = dx / Math.max(dist, 1e-3), uz = dz / Math.max(dist, 1e-3), cy = Math.cos(d.yaw), sy = Math.sin(d.yaw);
      const lx = ux * cy - uz * sy, lz = ux * sy + uz * cy, imp = isM ? 3.2 : 4.2;
      d.vx += lz * imp; d.vz -= lx * imp; d.flash = 1; d.hits++;
      const crit = Math.random() < 0.2, dmg = Math.round((isM ? 14 : 17) * (0.85 + Math.random() * 0.3) * (crit ? 2 : 1));
      dmgNum(d.x, 1.55, d.z, dmg, crit, C.accent);
      burst(d.x - ux * 0.2, 0.9, d.z - uz * 0.2, isM ? [0.4, 0.9, 1] : [1, 0.35, 0.3], 16, 3.5, 4);
      burst(d.x, 0.85, d.z, [0.85, 0.7, 0.4], 8, 2.0, 2, true);
      G.freeze = 0.055; G.cam.shake = Math.max(G.cam.shake, crit ? 0.32 : 0.2);
    }
    if (isM) {
      const D = B.D, to = hit ? [hit.x, 0.95, hit.z] : [C.pos[0] + fx * 2.4, 0.9, C.pos[2] + fz * 2.4];
      D.zip = 0.32; D.zipTo = [lerp(C.pos[0], to[0], 0.45), 1.2, lerp(C.pos[2], to[2], 0.45)];
      G.beam = { from: null, to, t: 0.22, T: 0.22 };
      burst(to[0], to[1], to[2], [0.4, 0.9, 1], 10, 2.5, 4);
    } else {
      B.Gh.spin = 0.5;
      for (let i = 0; i < 10; i++) { const a = yaw + (Math.random() - 0.5) * 2.2, r = 0.6 + Math.random() * 0.8; G.parts.push({ x: C.pos[0] + Math.sin(a) * r, y: 0.5 + Math.random() * 0.5, z: C.pos[2] + Math.cos(a) * r, vx: Math.sin(a) * 1.2, vy: 1.4 + Math.random(), vz: Math.cos(a) * 1.2, life: 0.7, max: 0.7, size: 0.07, r: 1, g: 0.3, b: 0.25, a: 1, mode: 4, drag: 2 }); }
    }
  }
  function burst(x, y, z, col, n, spd, mode, grav) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, e = (Math.random() - 0.3) * 1.6, s = spd * (0.4 + Math.random() * 0.6);
      G.parts.push({ x, y, z, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s + (grav ? 1.5 : 0.5), vz: Math.sin(a) * Math.cos(e) * s, life: 0.5 + Math.random() * 0.4, max: 0.9, size: grav ? 0.06 : 0.08 + Math.random() * 0.05, r: col[0], g: col[1], b: col[2], a: 1, mode: grav ? 2 : mode, drag: 2.5, grav: grav ? 6 : 0 });
    }
  }
  function puff(x, z, a = 0.35) { G.parts.push({ x, y: 0.06, z, vx: (Math.random() - 0.5) * 0.6, vy: 0.35, vz: (Math.random() - 0.5) * 0.6, life: 0.65, max: 0.65, size: 0.16, grow: 0.7, r: 0.36, g: 0.33, b: 0.32, a, mode: 2, drag: 2 }); }
  function dmgNum(x, y, z, v, crit, accent) {
    const el = document.createElement('div'); el.className = 'dmg' + (crit ? ' crit' : ''); el.textContent = v + (crit ? '!' : ''); el.style.setProperty('--c', accent);
    $('fx').appendChild(el); G.dmg.push({ el, p: [x + (Math.random() - 0.5) * 0.3, y, z], t: 0 });
  }
  let toastTimer = 0;
  function toast(msg, dur = 2.6) { const el = $('toast'); el.textContent = msg; el.classList.add('on'); toastTimer = dur; }

  /* ------------------------------ physics ------------------------------ */
  const WP = W.walk.map(poly => ({ poly, ns: polyNormals(poly) }));
  function polySD(w, x, z) { let m = -1e9, ei = 0; for (let i = 0; i < w.poly.length; i++) { const a = w.poly[i], n = w.ns[i], d = (x - a[0]) * n[0] + (z - a[1]) * n[1]; if (d > m) { m = d; ei = i; } } return [m, ei]; }
  function collide(p, r) {
    for (let it = 0; it < 3; it++) {
      for (const c of W.col) {
        if (c.t === 'c') { const dx = p[0] - c.x, dz = p[2] - c.z, d = Math.hypot(dx, dz), m = r + c.r; if (d < m) { if (d < 1e-5) { p[0] += m; continue; } p[0] = c.x + dx / d * m; p[2] = c.z + dz / d * m; } }
        else {
          const cx = clamp(p[0], c.x0, c.x1), cz = clamp(p[2], c.z0, c.z1), dx = p[0] - cx, dz = p[2] - cz, d = Math.hypot(dx, dz);
          if (d < r) {
            if (d > 1e-5) { p[0] = cx + dx / d * r; p[2] = cz + dz / d * r; }
            else { const l = p[0] - c.x0, rr = c.x1 - p[0], t = p[2] - c.z0, b = c.z1 - p[2], mn = Math.min(l, rr, t, b); if (mn === l) p[0] = c.x0 - r; else if (mn === rr) p[0] = c.x1 + r; else if (mn === t) p[2] = c.z0 - r; else p[2] = c.z1 + r; }
          }
        }
      }
      let best = null, bd = 1e9, ok = false;
      for (const w of WP) { const [sd, ei] = polySD(w, p[0], p[2]); if (sd <= -r + 1e-4) { ok = true; break; } if (sd < bd) { bd = sd; best = [w, ei]; } }
      if (!ok && best) { const n = best[0].ns[best[1]], push = bd + r; p[0] -= n[0] * push; p[2] -= n[1] * push; }
    }
  }

  /* ------------------------------ update ------------------------------ */
  function followInput(F, L) {
    const fx = Math.sin(L.yaw), fz = Math.cos(L.yaw), lx = Math.cos(L.yaw), lz = -Math.sin(L.yaw), side = F === M ? -1 : 1;
    const tx = L.pos[0] - fx * 1.3 + lx * 0.7 * side, tz = L.pos[2] - fz * 1.3 + lz * 0.7 * side;
    const dx = tx - F.pos[0], dz = tz - F.pos[2], d = Math.hypot(dx, dz);
    if (d > 4.5 && F.dashCD <= 0 && F.dashT <= 0) { F.dashDir = [dx / d, dz / d]; F.dashT = 0.2; F.dashCD = 0.9; F.ghostT = 0; }
    if (d < 0.35) return [0, 0];
    const s = clamp((d - 0.25) / 1.1, 0, 1.12); return [dx / d * s, dz / d * s];
  }
  function updateChar(C, inp, dt, idx) {
    const pv = [C.vel[0], C.vel[1]];
    C.dashCD -= dt; C.atkCD -= dt;
    if (C.dashT > 0) {
      C.dashT -= dt; C.vel = [C.dashDir[0] * 13.5, C.dashDir[1] * 13.5]; C.dashW = 1;
      C.ghostT = (C.ghostT || 0) - dt; if (C.ghostT <= 0) { C.ghostT = 0.04; G.ghosts.push({ items: C.glb ? glbSnapshot(C) : snapshot(C), t: 0.3, T: 0.3, col: C.trail }); }
      if (C.dashT <= 0) C.vel = [C.dashDir[0] * C.o.maxSpd * 0.8, C.dashDir[1] * C.o.maxSpd * 0.8];
    } else {
      C.dashW = damp(C.dashW, 0, 14, dt);
      let tx = inp[0] * C.o.maxSpd, tz = inp[1] * C.o.maxSpd; if (C.atkT > 0) { tx *= 0.2; tz *= 0.2; }
      const k = Math.hypot(tx, tz) > 0.01 ? 12 : 10; C.vel = [damp(C.vel[0], tx, k, dt), damp(C.vel[1], tz, k, dt)];
    }
    C.pos[0] += C.vel[0] * dt; C.pos[2] += C.vel[1] * dt; collide(C.pos, 0.3);
    const sp = Math.hypot(C.vel[0], C.vel[1]);
    if (sp < 0.15 && C.atkT <= 0) G.idle[idx] += dt; else G.idle[idx] = 0;
    let want = C.yaw;
    if (C.atkT > 0 && C.atkDir) want = Math.atan2(C.atkDir[0], C.atkDir[1]);
    else if (sp > 0.3) want = Math.atan2(C.vel[0], C.vel[1]);
    else if (G.idle[idx] > 3.0) want = (idx ? -0.22 : 0.22);
    C.yaw += angWrap(want - C.yaw) * (1 - Math.exp(-(C.dashT > 0 ? 30 : (G.idle[idx] > 3 ? 2.5 : 14)) * dt));
    const ax = (C.vel[0] - pv[0]) / Math.max(dt, 1e-3), az = (C.vel[1] - pv[1]) / Math.max(dt, 1e-3), fx = Math.sin(C.yaw), fz = Math.cos(C.yaw);
    C.accF = damp(C.accF, clamp(ax * fx + az * fz, -40, 40), 10, dt); C.accR = damp(C.accR, clamp(-ax * fz + az * fx, -40, 40), 10, dt);
    if (C.atkT > 0) { C.atkT -= dt; C.atkP = clamp(1 - C.atkT / C.atkDur, 0, 1); C.atkW = damp(C.atkW, 1, 30, dt); if (!C.atkHit && C.atkP >= C.hitAt) { C.atkHit = true; doHit(C); } }
    else { C.atkW = damp(C.atkW, 0, 9, dt); C.atkP = 1; }
    C.happy = Math.max(0, C.happy - dt);
    const prev = Math.sin(C.phase), s = animChar(C, dt, G.t);
    if (C.glb) glbPose(C, G.t);
    if (C.run > 0.45 && Math.sign(prev) !== Math.sign(s)) {
      const fp = C.glb ? glbFoot(C, s > 0 ? 'R' : 'L') : M4.pt((s > 0 ? C.legR : C.legL).w, [0, -0.36, 0.04]);
      puff(fp[0], fp[2], 0.28);
      if (C === Ro) G.parts.push({ x: fp[0], y: 0.025, z: fp[2], vx: 0, vy: 0, vz: 0, life: 2.4, max: 2.4, size: 0.12, rot: -C.yaw, r: 1, g: 0.18, b: 0.24, a: 0.95, mode: 3 });
    }
  }
  function updateParts(dt) {
    const P = G.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.life -= dt; if (p.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const dr = Math.exp(-(p.drag || 0) * dt); p.vx *= dr; p.vy *= dr; p.vz *= dr; p.vy -= (p.grav || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.grow) p.size += p.grow * dt * p.size;
    }
    if (P.length > 900) P.splice(0, P.length - 900);
  }
  const motes = []; for (let i = 0; i < 70; i++) motes.push({ x: (Math.random() - 0.5) * 22, y: Math.random() * 3, z: (Math.random() - 0.5) * 18, ph: Math.random() * TAU, c: Math.random() < 0.5 });
  let emitT = 0;
  function ambient(dt) {
    emitT += dt;
    while (emitT > 0.06) {
      emitT -= 0.06;
      if (Math.random() < 0.55) G.parts.push({ x: (Math.random() - 0.5) * 1.6 + 0.4, y: 0.2 + Math.random() * 2.5, z: W.doorZ - 0.05, vx: (Math.random() - 0.5) * 0.3, vy: 0.5 + Math.random() * 0.6, vz: 0.4 + Math.random() * 0.4, life: 1.6, max: 1.6, size: 0.035 + Math.random() * 0.03, r: 1, g: 0.35, b: 0.2, a: 1, mode: 4, drag: 0.4 });
      if (Math.random() < 0.3) for (const s of W.steam) G.parts.push({ x: s[0], y: s[1], z: s[2], vx: 0.25 + Math.random() * 0.2, vy: 0.6 + Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.2, life: 1.8, max: 1.8, size: 0.14, grow: 0.9, r: 0.6, g: 0.62, b: 0.68, a: 0.22, mode: 2, drag: 0.5 });
      if (Math.random() < 0.25) { const lp = Ro.glb ? Ro.glowPt() : M4.pt(Ro.lantern.w, [0, -0.15, 0]); G.parts.push({ x: lp[0] + (Math.random() - 0.5) * 0.08, y: lp[1], z: lp[2] + (Math.random() - 0.5) * 0.08, vx: (Math.random() - 0.5) * 0.2, vy: 0.4 + Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.2, life: 0.9, max: 0.9, size: 0.03, r: 1, g: 0.3, b: 0.3, a: 1, mode: 4, drag: 1 }); }
      if (Math.random() < 0.35) { const h = W.hex; G.parts.push({ x: h.x + (Math.random() - 0.5) * 2, y: h.y - 0.3, z: h.z + (Math.random() - 0.5) * 2, vx: 0, vy: -0.6, vz: 0, life: 1.4, max: 1.4, size: 0.05, r: 1, g: 0.12, b: 0.2, a: 1, mode: 4, grav: 2 }); }
    }
  }
  function triggers(dt) {
    const C = cur();
    for (const k in G.trigCD) G.trigCD[k] -= dt;
    for (const tr of W.trig) {
      if (C.pos[0] < tr.x0 || C.pos[0] > tr.x1 || C.pos[2] < tr.z0 || C.pos[2] > tr.z1) continue;
      if ((G.trigCD[tr.id] || 0) > 0) continue; G.trigCD[tr.id] = 5;
      if (tr.id === 'door') { toast('The door hums. A run would start through here.'); burst(0, 1.4, W.doorZ + 0.3, [1, 0.3, 0.2], 26, 3, 4); G.cam.shake = 0.18; }
      if (tr.id === 'chest') {
        if (!W.chest.opened) { W.chest.opened = true; toast('Treasure! Loot drops would land here.'); for (let i = 0; i < 40; i++) G.parts.push({ x: W.chest.x, y: 0.6, z: W.chest.z, vx: (Math.random() - 0.5) * 3, vy: 3 + Math.random() * 3, vz: (Math.random() - 0.5) * 3, life: 1.3, max: 1.3, size: 0.06, r: 1, g: 0.8, b: 0.3, a: 1, mode: 4, grav: 7, drag: 0.6 }); W.lights.push({ p: [W.chest.x, 0.9, W.chest.z], c: [1, 0.78, 0.35], i: 2.2, base: 2.2, r: 4, f: 'flick' }); }
        else toast('Already looted. Swap characters and keep exploring.');
      }
    }
  }

  /* ------------------------------ camera + frame ------------------------------ */
  let shadowHS = 5;
  const sunDir = vnorm([-0.55, 0.95, 0.5]), moon = vnorm([0.35, 0.32, -0.9]);
  const LV = M4.look(vmul(sunDir, 45), [0, 0, 0], [0, 1, 0]);
  function frameData(dt) {
    const wpx = cv.width, hpx = cv.height, asp = wpx / hpx;
    const c = G.cam, C = cur();
    let tgt, dist, pitch, yaw = 0;
    if (G.state === 'intro') {
      c.intro += dt; const mx = (M.pos[0] + Ro.pos[0]) / 2, mz = (M.pos[2] + Ro.pos[2]) / 2;
      tgt = [mx, asp < 0.8 ? 0.95 : 0.78, mz]; dist = asp < 0.8 ? 4.1 : 3.6; pitch = asp < 0.8 ? 0.3 : 0.2; yaw = Math.sin(c.intro * 0.22) * 0.5;
    } else {
      tgt = [C.pos[0] + C.vel[0] * 0.16, 0.5, C.pos[2] + C.vel[1] * 0.1 - 0.4];
      dist = (asp < 0.8 ? 9.2 : asp < 1.3 ? 9.0 : 8.6) * G.zoom; pitch = 0.74 - (1 - G.zoom) * 0.28;
    }
    if (G.camOverride) { const o = G.camOverride; tgt = o.tgt; dist = o.d; pitch = o.p; yaw = o.y; }
    const kk = G.camOverride ? 60 : G.state === 'intro' ? 1.6 : 6;
    c.tgt = vlerp(c.tgt, tgt, 1 - Math.exp(-dt * kk)); const kc = G.camOverride ? 60 : 2.4; c.d = damp(c.d, dist, kc, dt); c.p = damp(c.p, pitch, kc, dt); c.y = damp(c.y, yaw, kc, dt);
    const cp = Math.cos(c.p), eye = [c.tgt[0] + Math.sin(c.y) * cp * c.d, c.tgt[1] + Math.sin(c.p) * c.d, c.tgt[2] + Math.cos(c.y) * cp * c.d];
    c.shake = Math.max(0, c.shake - dt * 1.6); const sk = reduceMotion ? 0 : c.shake * c.shake * 0.5;
    const sh = [(Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk, (Math.random() - 0.5) * sk];
    const e2 = vadd(eye, sh), t2 = vadd(c.tgt, sh); c.pos = e2;
    const hMin = 50 * PI / 180, fov = clamp(Math.max(36 * PI / 180, 2 * Math.atan(Math.tan(hMin / 2) / asp)), 0.5, 1.35);
    const V = M4.look(e2, t2, [0, 1, 0]), Pm = M4.persp(fov, asp, 0.08, 260), vp = M4.mul(Pm, V);
    const camR = [V[0], V[4], V[8]], camU = [V[1], V[5], V[9]];
    // shadow frustum following the camera target, texel-snapped
    shadowHS = damp(shadowHS, G.state === 'intro' ? 4.5 : 13 * Math.max(1, G.zoom), 3, dt);
    const hs = shadowHS, lc = M4.pt(LV, c.tgt), ts = 2 * hs / R.SM; lc[0] = Math.round(lc[0] / ts) * ts; lc[1] = Math.round(lc[1] / ts) * ts;
    const LP = M4.ortho(lc[0] - hs, lc[0] + hs, lc[1] - hs, lc[1] + hs, 5, 110), lvp = M4.mul(LP, LV);
    const F = { vp, invVP: M4.inv(vp), cam: e2, camR, camU, lvp, svp: lvp, time: G.t, expo: 1.0, sunDir, sunCol: [0.78, 0.82, 0.98], skyCol: [0.2, 0.21, 0.29], gndCol: [0.12, 0.09, 0.09], rimCol: [0.4, 0.48, 0.66], moon, fog: [15, 0.024], lights: [], opaque: [], fx: [], sprites: [] };
    return F;
  }
  function collectChars(F) {
    for (const C of G.chars) { if (C.glb) glbCollect(C, F); else nodeCollect(C.root, F, null); }
    for (const Bd of G.buddies) { if (Bd.glbPart) glbCollectBuddy(Bd, F); else nodeCollect(Bd.root, F, null); }
    for (const g of G.ghosts) for (const it of g.items) {
      const gi = { mesh: it.mesh, m: it.m, mode: 2, ghost: g.col, tint: [1, 1, 1, (g.t / g.T) * 0.85] };
      if (it.g) { gi.g = true; gi.nm = it.nm; gi.d = it.d; (F.gfx || (F.gfx = [])).push(gi); } else F.fx.push(gi);
    }
    for (const f of G.fxm) {
      const k = f.t / f.T, s = lerp(f.s0, f.s1, sstep(0, 0.6, k));
      F.fx.push({ mesh: f.mesh, m: M4.ch(M4.T(f.x, f.y, f.z), M4.RY(f.yaw), M4.RZ(f.roll), M4.S(s * f.sx, 1, s)), mode: 1, ds: true, tint: [1, 1, 1, (1 - k) * 1.2] });
      F.fx.push({ mesh: ringM, m: M4.ch(M4.T(f.x, 0.03, f.z), M4.S(0.4 + k * 1.6, 1, 0.4 + k * 1.6)), mode: 1, ds: true, tint: [f.mesh === slashM.Maddox ? 0.35 : 1, f.mesh === slashM.Maddox ? 0.9 : 0.3, f.mesh === slashM.Maddox ? 1 : 0.35, (1 - k) * 0.5] });
    }
    if (G.beam) {
      const b = G.beam, from = M4.pt(B.D.body.w, [0, 0, 0.12]), d = vsub(b.to, from), L = vlen(d);
      if (L > 0.05) { const yaw = Math.atan2(d[0], d[2]), pit = Math.acos(clamp(d[1] / L, -1, 1)); F.fx.push({ mesh: beamM, m: M4.ch(M4.T(...from), M4.RY(yaw), M4.RX(pit), M4.S(1 + (1 - b.t / b.T) * 2, L, 1 + (1 - b.t / b.T) * 2)), mode: 1, tint: [1, 1, 1, b.t / b.T] }); }
    }
    for (const C of G.chars) {
      const lp = C.lightPt ? C.lightPt() : M4.pt(C.light.node.w, C.light.off); let li = C.light.i;
      if (C === M) li *= 1 + C.atkW * 1.8; else li *= 0.9 + 0.1 * Math.sin(G.t * 9) + C.atkW * 1.2;
      F.lights.push({ p: lp, c: C.light.c, i: li, r: C.light.r });
      const gp = C.glowPt ? C.glowPt() : M4.pt(C.glow.node.w, C.glow.off); F.sprites.push({ x: gp[0], y: gp[1], z: gp[2], r: C.glow.col[0], g: C.glow.col[1], b: C.glow.col[2], a: C.glow.a * (1 + C.atkW), size: C.glow.size * (1 + C.atkW * 0.6), mode: 0 });
      const ring = C === cur() && G.state === 'play';
      if (ring) F.sprites.push({ x: C.pos[0], y: 0.025, z: C.pos[2], r: C.trail[0], g: C.trail[1], b: C.trail[2], a: 0.22 + 0.08 * Math.sin(G.t * 4), size: 0.55, mode: 5 });
    }
    for (const Bd of G.buddies) for (const gl of Bd.glows) { const p = M4.pt(Bd.body.w, gl.off); F.sprites.push({ x: p[0], y: p[1], z: p[2], r: gl.col[0], g: gl.col[1], b: gl.col[2], a: gl.a, size: gl.size, mode: 0 }); }
    for (const p of G.parts) { const k = p.life / p.max; F.sprites.push({ x: p.x, y: p.y, z: p.z, r: p.r, g: p.g, b: p.b, a: p.a * (p.mode === 2 ? k : Math.min(1, k * 1.6)), size: p.size, rot: p.rot || 0, mode: p.mode }); }
    const ct = G.cam.tgt;
    for (const m of motes) { const x = ct[0] + ((m.x - ct[0] * 0.3) % 22 + 33) % 22 - 11, z = ct[2] + ((m.z - ct[2] * 0.3) % 18 + 27) % 18 - 9, y = m.y + Math.sin(G.t * 0.5 + m.ph) * 0.3; F.sprites.push({ x, y, z, r: m.c ? 1 : 0.6, g: m.c ? 0.7 : 0.8, b: m.c ? 0.45 : 1, a: 0.35 + 0.25 * Math.sin(G.t * 1.3 + m.ph), size: 0.04, mode: 4 }); }
  }
  function pickLights(F) {
    const ct = G.cam.tgt, rest = W.lights.map(L => ({ L, d: Math.hypot(L.p[0] - ct[0], L.p[2] - ct[2]) - L.r * 0.35 })).sort((a, b) => a.d - b.d);
    for (const r of rest) { if (F.lights.length >= 8) break; F.lights.push(r.L); }
  }

  /* ------------------------------ HUD ------------------------------ */
  function hudFrame(F, dt) {
    const w = innerWidth, h = innerHeight;
    for (let i = G.dmg.length - 1; i >= 0; i--) {
      const d = G.dmg[i]; d.t += dt; const q = M4.proj(F.vp, [d.p[0], d.p[1] + d.t * 0.9, d.p[2]]);
      if (d.t > 0.95 || q[2] <= 0) { d.el.remove(); G.dmg.splice(i, 1); continue; }
      d.el.style.transform = `translate(${(q[0] * 0.5 + 0.5) * w}px, ${(0.5 - q[1] * 0.5) * h}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.25 - d.t) * 2.2})`;
      d.el.style.opacity = String(clamp((0.95 - d.t) * 3, 0, 1));
    }
    if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.remove('on'); }
  }

  /* ------------------------------ loop ------------------------------ */
  const FIXED = /fixedres/.test(location.search);
  let resScale = 1, ftAcc = 0, ftN = 0, lastT = performance.now();
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, coarse ? 2 : 2) * resScale;
    const w = Math.max(1, Math.round(innerWidth * dpr)), h = Math.max(1, Math.round(innerHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }
  addEventListener('resize', resize); resize();
  function frame(now) {
    let rdt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    ftAcc += rdt; ftN++;
    if (ftAcc > 2 && !FIXED) { const avg = ftAcc / ftN; if (avg > 0.024 && resScale > 0.55) { resScale = Math.max(0.55, resScale - 0.12); resize(); } else if (avg < 0.013 && resScale < 1) { resScale = Math.min(1, resScale + 0.08); resize(); } ftAcc = 0; ftN = 0; }
    let dt = rdt; if (G.freeze > 0) { G.freeze -= rdt; dt = rdt * 0.08; }
    G.t += dt;
    const L = cur(), F2 = G.chars[1 - G.active];
    const inp = G.state === 'play' ? moveInput() : [0, 0];
    updateChar(L, inp, dt, G.active);
    updateChar(F2, G.state === 'play' ? followInput(F2, L) : [0, 0], dt, 1 - G.active);
    animBuddy(B.D, M, dt, G.t); animBuddy(B.Gh, Ro, dt, G.t);
    for (let i = G.ghosts.length - 1; i >= 0; i--) { G.ghosts[i].t -= dt; if (G.ghosts[i].t <= 0) G.ghosts.splice(i, 1); }
    for (let i = G.fxm.length - 1; i >= 0; i--) { G.fxm[i].t += dt; if (G.fxm[i].t >= G.fxm[i].T) G.fxm.splice(i, 1); }
    if (G.beam) { G.beam.t -= dt; if (G.beam.t <= 0) G.beam = null; }
    ambient(dt); updateParts(dt); if (G.state === 'play') triggers(dt);
    const F = frameData(rdt);
    worldFrame(W, F, G.t, dt); collectChars(F); pickLights(F);
    R.render(F); hudFrame(F, rdt);
    requestAnimationFrame(frame);
  }
  $('load').classList.add('gone');
  if (B.v4err) setTimeout(() => toast("Couldn't load the v4 models, so these are the built-in characters.", 4), 600);
  requestAnimationFrame(t => { lastT = t; frame(t); });
  window.__hub = { G, R, W, M, Ro, B, v4: !!M.glb, begin, setActive, attack: () => attack(cur()), dash: () => dash(cur()), tp: (x, z) => { cur().pos = [x, 0, z]; G.cam.tgt = [x, 0.5, z]; }, keys };
}
boot();
