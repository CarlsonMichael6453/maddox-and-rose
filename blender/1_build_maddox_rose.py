# =============================================================================
#  MADDOX & ROSE  -  chibi character builder for Blender 3.6 and newer
#  Script 1 of 2
# -----------------------------------------------------------------------------
#  HOW TO RUN
#    1. Open Blender and click the "Scripting" tab along the top.
#    2. In the Text Editor (the big middle panel) click "+ New".
#    3. Paste this whole file in, then click "Run Script" (the play button)
#       or press Alt+P. Blender freezes for about 20-60 seconds while it builds.
#
#  WHAT YOU GET (all inside a collection called "MaddoxRose")
#    - Maddox + his drone, Rose + her ghost: smooth, glossy models with
#      hand-painted face textures (the same designs as the web game).
#    - A skeleton for each ("Maddox_Rig", "Rose_Rig"). Click one, switch to
#      Pose Mode (Ctrl+Tab) and rotate bones (R) to pose the character.
#    - Animations on the timeline, marked: Idle 1-48 - Run 60-76 - Attack 90-110.
#      Press Space to play.
#    - Studio lights, a floor and a camera. Press F12 to render a shot.
#
#  Every body part is its own object (Maddox_Head, Rose_Coat, ...), so you can
#  sculpt or remodel any piece without breaking the rest.
#  Running the script again deletes what it made and builds it fresh.
#  Then use script 2 (2_export_for_godot.py) to save .glb files for Godot.
# =============================================================================

import math
import time

import numpy as np

try:
    import bpy
    from mathutils import Matrix, Vector
    IN_BLENDER = True
except ImportError:          # lets the geometry and faces run outside Blender
    IN_BLENDER = False

# ------------------------------- settings -----------------------------------
BUILD = ("maddox", "rose")   # build only one with ("rose",) or ("maddox",)
SMOOTH_VIEWPORT = 1          # subdivision levels in the viewport (0-2)
SMOOTH_RENDER = 2            # subdivision levels for F12 renders (0-3)
FACE_RES = 1024              # face texture size in pixels
ADD_STUDIO = True            # lights, floor and camera
COLL = "MaddoxRose"
PREFIX = "MR_"

PI = math.pi
TAU = PI * 2


# =============================================================================
#  Math (the same conventions as the web game: Y up, characters face +Z)
# =============================================================================
def clamp(x, a, b):
    return a if x < a else b if x > b else x


def lerp(a, b, t):
    return a + (b - a) * t


def sstep(a, b, x):
    t = clamp((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def lin(h):
    n = int(h[1:], 16)
    out = []
    for v in ((n >> 16) & 255, (n >> 8) & 255, n & 255):
        v /= 255.0
        out.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return out


def mixc(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def mulc(a, s):
    return [a[i] * s for i in range(3)]


def h3(x, y, z):
    h = math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
    return h - math.floor(h)


def rng(seed):
    st = [(seed & 0xFFFFFFFF) or 1]

    def r():
        x = st[0]
        x ^= (x << 13) & 0xFFFFFFFF
        x ^= x >> 17
        x ^= (x << 5) & 0xFFFFFFFF
        st[0] = x & 0xFFFFFFFF
        return st[0] / 4294967296.0
    return r


def vadd(a, b): return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
def vsub(a, b): return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
def vmul(a, s): return [a[0] * s, a[1] * s, a[2] * s]
def vdot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def vcross(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
def vlen(a): return math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2])


def vnorm(a):
    l = vlen(a) or 1.0
    return [a[0] / l, a[1] / l, a[2] / l]


# column-major 4x4 matrices stored as flat lists
def I4(): return [1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0]


def mm(a, b):
    o = [0.0] * 16
    for c in range(4):
        b0, b1, b2, b3 = b[c * 4], b[c * 4 + 1], b[c * 4 + 2], b[c * 4 + 3]
        for r in range(4):
            o[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3
    return o


def T(x, y, z): return [1.0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0, 0, x, y, z, 1.0]


def S(x, y=None, z=None):
    y = x if y is None else y
    z = x if z is None else z
    return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1.0]


def RX(a):
    c, s = math.cos(a), math.sin(a)
    return [1.0, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1.0]


def RY(a):
    c, s = math.cos(a), math.sin(a)
    return [c, 0, -s, 0, 0, 1.0, 0, 0, s, 0, c, 0, 0, 0, 0, 1.0]


def RZ(a):
    c, s = math.cos(a), math.sin(a)
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 1.0]


def ch(*ms):
    m = ms[0]
    for n in ms[1:]:
        m = mm(m, n)
    return m


def pt(m, p):
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
            m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
            m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]


def det3(m):
    return vdot([m[0], m[1], m[2]], vcross([m[4], m[5], m[6]], [m[8], m[9], m[10]]))


def B(p):
    """game coords (Y up, +Z forward) -> Blender coords (Z up, -Y forward)"""
    return (p[0], -p[2], p[1])


# =============================================================================
#  Geometry generators: dict(p=[x,y,z,...], uv=[u,v,...], i=[tri indices])
# =============================================================================
def G():
    return {"p": [], "uv": [], "i": []}


def sphere(ws=24, hs=16):
    g = G()
    for y in range(hs + 1):
        th = y / hs * PI
        for x in range(ws + 1):
            ph = x / ws * TAU
            g["p"] += [-math.cos(ph) * math.sin(th), math.cos(th), math.sin(ph) * math.sin(th)]
            g["uv"] += [x / ws, 1 - y / hs]
    for y in range(hs):
        for x in range(ws):
            a = y * (ws + 1) + x
            b = a + ws + 1
            g["i"] += [a, b, a + 1, b, b + 1, a + 1]
    return g


def lathe(prof, seg=24, a0=0.0, a1=TAU, jag=None, rm=None):
    g = G()
    n = len(prof)
    for k in range(n):
        r0, y0 = prof[k][0], prof[k][1]
        for j in range(seg + 1):
            a = a0 + (a1 - a0) * j / seg
            r = r0 * (rm(a, k) if rm else 1.0)
            y = y0 + (jag(a) if (jag and k == 0) else 0.0)
            g["p"] += [r * math.sin(a), y, r * math.cos(a)]
            g["uv"] += [j / seg, k / (n - 1)]
    for k in range(n - 1):
        for j in range(seg):
            a = k * (seg + 1) + j
            b, c = a + 1, a + seg + 1
            g["i"] += [a, b, c, b, c + 1, c]
    return g


def capsule(r, h, seg=16, rs=6):
    pr = []
    for i in range(rs + 1):
        a = -PI / 2 + i / rs * PI / 2
        pr.append([r * math.cos(a), -h / 2 + r * math.sin(a)])
    for i in range(rs + 1):
        a = i / rs * PI / 2
        pr.append([r * math.cos(a), h / 2 + r * math.sin(a)])
    return lathe(pr, seg)


def cyl(rb, rt, h, seg=16, caps=True):
    y0, y1 = -h / 2, h / 2
    pr = []
    if caps:
        pr += [[0, y0], [rb, y0]]
    pr += [[rb, y0], [rt, y1]]
    if caps:
        pr += [[rt, y1], [0, y1]]
    return lathe(pr, seg)


def rbox(w, h, d, r=0.02, seg=0):
    H = [w / 2, h / 2, d / 2]
    r = max(0.0005, min(r, H[0], H[1], H[2]) * 0.999)
    if not seg:
        seg = 3 if r > 0.06 else 2 if r > 0.02 else 1
    I = [v - r for v in H]

    def coords(ax):
        ii = I[ax]
        c = [-ii - r * math.sin((1 - s / seg) * PI / 2) for s in range(seg + 1)]
        c += [ii + r * math.sin(s / seg * PI / 2) for s in range(seg + 1)]
        return c
    C = [coords(0), coords(1), coords(2)]
    g = G()
    for A, sg, U, V in ((0, 1, 1, 2), (0, -1, 2, 1), (1, 1, 2, 0), (1, -1, 0, 2), (2, 1, 0, 1), (2, -1, 1, 0)):
        cu, cv = C[U], C[V]
        base = len(g["p"]) // 3
        nu = len(cu)
        for j in range(len(cv)):
            for i in range(nu):
                q = [0.0, 0.0, 0.0]
                q[A] = sg * H[A]
                q[U] = cu[i]
                q[V] = cv[j]
                cl = [clamp(q[0], -I[0], I[0]), clamp(q[1], -I[1], I[1]), clamp(q[2], -I[2], I[2])]
                dv = [q[0] - cl[0], q[1] - cl[1], q[2] - cl[2]]
                l = vlen(dv) or 1.0
                g["p"] += [cl[0] + dv[0] / l * r, cl[1] + dv[1] / l * r, cl[2] + dv[2] / l * r]
                g["uv"] += [i / (nu - 1), j / (len(cv) - 1)]
        for j in range(len(cv) - 1):
            for i in range(nu - 1):
                a = base + j * nu + i
                c = a + nu
                g["i"] += [a, a + 1, c, a + 1, c + 1, c]
    return g


def torus(R, r, seg=24, ts=10, arc=TAU):
    g = G()
    for i in range(seg + 1):
        u = i / seg * arc
        cu, su = math.cos(u), math.sin(u)
        for j in range(ts + 1):
            v = j / ts * TAU
            cv, sv = math.cos(v), math.sin(v)
            g["p"] += [(R + r * cv) * cu, r * sv, (R + r * cv) * su]
            g["uv"] += [i / seg, j / ts]
    for i in range(seg):
        for j in range(ts):
            a = i * (ts + 1) + j
            b = a + ts + 1
            g["i"] += [a, a + 1, b, b, a + 1, b + 1]
    return g


def bez(p0, p1, p2, p3, n=10):
    o = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        a, b, c, d = u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t
        o.append([a * p0[k] + b * p1[k] + c * p2[k] + d * p3[k] for k in range(3)])
    return o


def tube(pts, rad, seg=8, flat=1.0, up=None, cap0=True, cap1=False):
    g = G()
    n = len(pts)
    Tn, N, Bn = [], [], []
    for k in range(n):
        Tn.append(vnorm(vsub(pts[min(n - 1, k + 1)], pts[max(0, k - 1)])))
    prev = None
    for k in range(n):
        if up:
            u = up(k, pts[k])
        else:
            u = prev if prev else ([0, 1, 0] if abs(Tn[k][1]) < 0.9 else [1, 0, 0])
        nn = vsub(u, vmul(Tn[k], vdot(u, Tn[k])))
        if vlen(nn) < 1e-6:
            nn = prev if prev else [1, 0, 0]
        nn = vnorm(nn)
        prev = nn
        N.append(nn)
        Bn.append(vcross(Tn[k], nn))
    for k in range(n):
        t = k / (n - 1)
        r = rad(t)
        p = pts[k]
        for j in range(seg + 1):
            a = j / seg * TAU
            c, s = math.cos(a), math.sin(a)
            o = vadd(vmul(Bn[k], c * r), vmul(N[k], s * r * flat))
            g["p"] += [p[0] + o[0], p[1] + o[1], p[2] + o[2]]
            g["uv"] += [j / seg, t]
    for k in range(n - 1):
        for j in range(seg):
            a = k * (seg + 1) + j
            b = a + seg + 1
            g["i"] += [a, b, a + 1, b, b + 1, a + 1]
    r0 = rad(0)
    if cap0 and r0 > 1e-4:
        ai = len(g["p"]) // 3
        g["p"] += vsub(pts[0], vmul(Tn[0], r0 * 0.6))
        g["uv"] += [0.5, 0]
        for j in range(seg):
            g["i"] += [ai, j, j + 1]
    r1 = rad(1)
    if cap1 and r1 > 1e-4:
        L = n - 1
        ai = len(g["p"]) // 3
        base = L * (seg + 1)
        g["p"] += vadd(pts[L], vmul(Tn[L], r1 * 0.6))
        g["uv"] += [0.5, 1]
        for j in range(seg):
            g["i"] += [ai, base + j + 1, base + j]
    return g


def cull(g, keep):
    o = {"p": g["p"], "uv": g["uv"], "i": []}
    P, I = g["p"], g["i"]
    for k in range(0, len(I), 3):
        a, b, c = I[k] * 3, I[k + 1] * 3, I[k + 2] * 3
        if keep((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3):
            o["i"] += [I[k], I[k + 1], I[k + 2]]
    return o


def flipG(g):
    o = {"p": list(g["p"]), "uv": list(g["uv"]), "i": []}
    I = g["i"]
    for k in range(0, len(I), 3):
        o["i"] += [I[k], I[k + 2], I[k + 1]]
    return o


def sc(rx, ry, rz, az, el, k):
    return [math.sin(az) * math.cos(el) * rx * k, math.sin(el) * ry * k, math.cos(az) * math.cos(el) * rz * k]


def wavy(pts, amp, freq, axis):
    n = len(pts)
    out = []
    for i, p in enumerate(pts):
        t = i / (n - 1)
        w = math.sin(t * freq * PI) * amp * t
        out.append([p[0] + axis[0] * w, p[1] + axis[1] * w, p[2] + axis[2] * w])
    return out


# =============================================================================
#  Mesh builder (collects parts, per-face materials and per-vertex colors)
# =============================================================================
MATSPEC = {}


def mat(name, hexcol, rough=0.5, metal=0.0, coat=0.0, sss=0.0, emit=0.0, alpha=1.0, vcol=False, kind=None, img=None):
    spec = dict(name=name, c=lin(hexcol), hex=hexcol, rough=rough, metal=metal, coat=coat, sss=sss,
                emit=emit, alpha=alpha, vcol=vcol, kind=kind, img=img)
    MATSPEC[name] = spec
    return spec


class MB:
    def __init__(self):
        self.p, self.col, self.tri, self.mat, self.mats = [], [], [], [], []

    def add(self, g, m=None, mt=None, cf=None):
        if m is None:
            m = I4()
        if mt["name"] not in self.mats:
            self.mats.append(mt["name"])
        mi = self.mats.index(mt["name"])
        flip = det3(m) < 0
        base = len(self.p)
        P, U = g["p"], g["uv"]
        for q in range(len(P) // 3):
            x, y, z = P[3 * q], P[3 * q + 1], P[3 * q + 2]
            w = (m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14])
            c = mt["c"]
            if cf:
                u = U[2 * q] if 2 * q < len(U) else 0.0
                v = U[2 * q + 1] if 2 * q + 1 < len(U) else 0.0
                r = cf(w[0], w[1], w[2], x, y, z, u, v)
                if r is not None:
                    c = r
            self.p.append(w)
            self.col.append(c)
        I = g["i"]
        for k in range(0, len(I), 3):
            a, b, c = base + I[k], base + I[k + 1], base + I[k + 2]
            self.tri.append((a, c, b) if flip else (a, b, c))
            self.mat.append(mi)
        return self

    def compact(self):
        """merge coincident vertices, drop degenerate/duplicate triangles and unused vertices"""
        key, remap, P, C = {}, [], [], []
        for (x, y, z), c in zip(self.p, self.col):
            k = (round(x * 1e5), round(y * 1e5), round(z * 1e5))
            j = key.get(k)
            if j is None:
                j = len(P)
                key[k] = j
                P.append((x, y, z))
                C.append(c)
            remap.append(j)
        tris, mats, seen = [], [], set()
        for (a, b, c), mi in zip(self.tri, self.mat):
            a, b, c = remap[a], remap[b], remap[c]
            if a == b or b == c or a == c:
                continue
            s = tuple(sorted((a, b, c)))
            if s in seen:
                continue
            seen.add(s)
            tris.append((a, b, c))
            mats.append(mi)
        used = sorted({v for t in tris for v in t})
        idx = {v: i for i, v in enumerate(used)}
        return [P[v] for v in used], [C[v] for v in used], [(idx[a], idx[b], idx[c]) for a, b, c in tris], mats


def hlock(mb, pts, w0, mt, tip=None, flat=0.55, c0=(0, -0.04, -0.02), tp=1.1, ts=0.45, shade=0.75, seg=7, M=None):
    g = tube(pts, lambda t: w0 * (0.62 + 0.38 * math.sin(PI * min(1.0, t * 1.25))) * (1 - t) ** tp,
             seg=seg, flat=flat, up=lambda k, p: vsub(p, list(c0)))
    base = mt["c"]

    def cf(wx, wy, wz, x, y, z, u, v):
        c = mixc(mulc(base, shade), base, sstep(0, 0.35, v))
        if tip:
            c = mixc(c, tip, sstep(ts, 1, v))
        return c
    mb.add(g, M, mt, cf)


# =============================================================================
#  Face painter: a tiny canvas (numpy) so the faces match the game exactly
# =============================================================================
def _rgba(c):
    if isinstance(c, (tuple, list)):
        return (float(c[0]), float(c[1]), float(c[2]), float(c[3]) if len(c) > 3 else 1.0)
    c = c.strip().lower()
    if c.startswith("#"):
        h = c[1:]
        if len(h) in (3, 4):
            h = "".join(k * 2 for k in h)
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)
    v = [float(t) for t in c[c.index("(") + 1:c.index(")")].split(",")]
    return (v[0] / 255, v[1] / 255, v[2] / 255, v[3] if len(v) > 3 else 1.0)


class _Grad:
    def __init__(self, kind, args):
        self.kind, self.args, self.stops = kind, args, []

    def addColorStop(self, t, c):
        self.stops.append((t, _rgba(c)))

    def eval(self, X, Y):
        if self.kind == "lin":
            x0, y0, x1, y1 = self.args
            dx, dy = x1 - x0, y1 - y0
            t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy or 1e-9), 0, 1)
        else:
            x0, y0, r0, x1, y1, r1 = self.args
            t = np.clip((np.hypot(X - x1, Y - y1) - r0) / max(1e-9, r1 - r0), 0, 1)
        st = sorted(self.stops, key=lambda s: s[0])
        pos = [s[0] for s in st]
        out = np.empty(t.shape + (4,), np.float32)
        for k in range(4):
            out[..., k] = np.interp(t, pos, [s[1][k] for s in st])
        return out


class Ctx:
    """the subset of the HTML canvas API the face painters use (sRGB, top-left origin)"""

    def __init__(self, N, bg):
        self.N = N
        self.img = np.empty((N, N, 3), np.float32)
        self.img[:] = _rgba(bg)[:3]
        self.fillStyle, self.strokeStyle, self.lineWidth = "#000", "#000", 1.0
        self.lineCap = self.lineJoin = "round"
        self._m = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)
        self._clip, self._stack, self._subs = None, [], []

    def save(self):
        self._stack.append((self._m, self._clip, self.fillStyle, self.strokeStyle, self.lineWidth))

    def restore(self):
        self._m, self._clip, self.fillStyle, self.strokeStyle, self.lineWidth = self._stack.pop()

    def _mul(self, n):
        a, b, c, d, e, f = self._m
        A, Bb, C, D, E, F = n
        self._m = (a * A + c * Bb, b * A + d * Bb, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f)

    def translate(self, x, y): self._mul((1, 0, 0, 1, x, y))
    def scale(self, x, y): self._mul((x, 0, 0, y, 0, 0))

    def rotate(self, t):
        c, s = math.cos(t), math.sin(t)
        self._mul((c, s, -s, c, 0, 0))

    def _t(self, x, y):
        a, b, c, d, e, f = self._m
        return (a * x + c * y + e, b * x + d * y + f)

    def _k(self):
        a, b, c, d, _, _ = self._m
        return math.sqrt(abs(a * d - b * c))

    def beginPath(self): self._subs = []
    def moveTo(self, x, y): self._subs.append([self._t(x, y)])

    def lineTo(self, x, y):
        if not self._subs:
            self._subs.append([])
        self._subs[-1].append(self._t(x, y))

    def closePath(self):
        if self._subs and self._subs[-1]:
            self._subs[-1].append(self._subs[-1][0])

    def quadraticCurveTo(self, cx, cy, x, y, n=24):
        p0, p1, p2 = self._subs[-1][-1], self._t(cx, cy), self._t(x, y)
        for i in range(1, n + 1):
            t = i / n
            u = 1 - t
            self._subs[-1].append((u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]))

    def bezierCurveTo(self, c1x, c1y, c2x, c2y, x, y, n=28):
        p0, p1, p2, p3 = self._subs[-1][-1], self._t(c1x, c1y), self._t(c2x, c2y), self._t(x, y)
        for i in range(1, n + 1):
            t = i / n
            u = 1 - t
            a, b, c, d = u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t
            self._subs[-1].append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))

    def ellipse(self, x, y, rx, ry, rot, a0, a1, ccw=False):
        if not ccw and a1 < a0:
            a1 += TAU * math.ceil((a0 - a1) / TAU)
        n = max(16, int(abs(a1 - a0) * max(rx, ry) * self._k() / 2.0) + 16)
        cr, sr = math.cos(rot), math.sin(rot)
        pts = []
        for i in range(n + 1):
            t = a0 + (a1 - a0) * i / n
            px, py = rx * math.cos(t), ry * math.sin(t)
            pts.append(self._t(x + px * cr - py * sr, y + px * sr + py * cr))
        if self._subs and self._subs[-1]:
            self._subs[-1].extend(pts)
        else:
            self._subs.append(pts)

    def arc(self, x, y, r, a0, a1, ccw=False):
        self.ellipse(x, y, r, r, 0.0, a0, a1, ccw)

    def createLinearGradient(self, x0, y0, x1, y1):
        p, q = self._t(x0, y0), self._t(x1, y1)
        return _Grad("lin", (p[0], p[1], q[0], q[1]))

    def createRadialGradient(self, x0, y0, r0, x1, y1, r1):
        p, q, k = self._t(x0, y0), self._t(x1, y1), self._k()
        return _Grad("rad", (p[0], p[1], r0 * k, q[0], q[1], r1 * k))

    # --- rasterizing ---
    def _bbox(self, pts, pad):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        x0 = max(0, int(math.floor(min(xs) - pad)))
        y0 = max(0, int(math.floor(min(ys) - pad)))
        x1 = min(self.N, int(math.ceil(max(xs) + pad)) + 1)
        y1 = min(self.N, int(math.ceil(max(ys) + pad)) + 1)
        return x0, y0, x1, y1

    @staticmethod
    def _grid(bb):
        x0, y0, x1, y1 = bb
        return np.meshgrid(np.arange(x0, x1, dtype=np.float32) + 0.5, np.arange(y0, y1, dtype=np.float32) + 0.5)

    @staticmethod
    def _segdist(X, Y, segs):
        d = None
        for (ax, ay), (bx, by) in segs:
            dx, dy = bx - ax, by - ay
            L2 = dx * dx + dy * dy
            if L2 < 1e-12:
                dd = np.hypot(X - ax, Y - ay)
            else:
                t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L2, 0, 1)
                dd = np.hypot(X - (ax + t * dx), Y - (ay + t * dy))
            d = dd if d is None else np.minimum(d, dd)
        return d

    def _poly_cov(self, polys):
        bb = self._bbox([p for poly in polys for p in poly], 2)
        if bb[2] <= bb[0] or bb[3] <= bb[1]:
            return None, bb, None, None
        X, Y = self._grid(bb)
        inside = np.zeros(X.shape, bool)
        segs = []
        for poly in polys:
            n = len(poly)
            for i in range(n):
                (xi, yi), (xj, yj) = poly[i], poly[(i + 1) % n]
                segs.append(((xi, yi), (xj, yj)))
                if yi == yj:
                    continue
                inside ^= ((yi > Y) != (yj > Y)) & (X < (xj - xi) * (Y - yi) / (yj - yi) + xi)
        d = self._segdist(X, Y, segs)
        return np.where(inside, np.clip(0.5 + d, 0, 1), np.clip(0.5 - d, 0, 1)), bb, X, Y

    def _paint(self, cov, style, bb, X, Y):
        x0, y0, x1, y1 = bb
        if isinstance(style, _Grad):
            g = style.eval(X, Y)
            col, a = g[..., :3], g[..., 3] * cov
        else:
            r, gg, b, al = _rgba(style)
            col, a = np.array([r, gg, b], np.float32), cov * al
        if self._clip is not None:
            a = a * self._clip[y0:y1, x0:x1]
        dst = self.img[y0:y1, x0:x1]
        dst[...] = dst * (1 - a[..., None]) + col * a[..., None]

    def fill(self):
        polys = [sp for sp in self._subs if len(sp) >= 3]
        if polys:
            cov, bb, X, Y = self._poly_cov(polys)
            if cov is not None:
                self._paint(cov, self.fillStyle, bb, X, Y)

    def stroke(self):
        lw = self.lineWidth * self._k()
        segs, pts = [], []
        for sp in self._subs:
            if len(sp) == 1:
                segs.append((sp[0], sp[0]))
            segs += [(sp[i], sp[i + 1]) for i in range(len(sp) - 1)]
            pts += sp
        if not segs:
            return
        bb = self._bbox(pts, lw / 2 + 2)
        if bb[2] <= bb[0] or bb[3] <= bb[1]:
            return
        X, Y = self._grid(bb)
        self._paint(np.clip(lw / 2 - self._segdist(X, Y, segs) + 0.5, 0, 1), self.strokeStyle, bb, X, Y)

    def fillRect(self, x, y, w, h):
        keep = self._subs
        self._subs = [[self._t(x, y), self._t(x + w, y), self._t(x + w, y + h), self._t(x, y + h)]]
        self.fill()
        self._subs = keep

    def clip(self):
        m = np.zeros((self.N, self.N), np.float32)
        polys = [sp for sp in self._subs if len(sp) >= 3]
        if polys:
            cov, bb, _, _ = self._poly_cov(polys)
            if cov is not None:
                m[bb[1]:bb[3], bb[0]:bb[2]] = cov
        self._clip = m if self._clip is None else self._clip * m


def paint_face(painter, S, bg, N=FACE_RES, blink=False):
    g = Ctx(N, bg)
    X = lambda x: (x / S * 0.5 + 0.5) * N
    Y = lambda y: (0.5 - y / S * 0.5) * N
    L = lambda v: v / S * 0.5 * N
    painter(g, X, Y, L, blink)
    return np.clip(g.img, 0, 1)


def paint_maddox(g, X, Y, L, bl):
    N = g.N
    rg = g.createRadialGradient(X(0), Y(-0.1), 0, X(0), Y(-0.1), L(0.06))
    rg.addColorStop(0, "rgba(180,100,80,0.16)")
    rg.addColorStop(1, "rgba(180,100,80,0)")
    g.fillStyle = rg
    g.fillRect(0, 0, N, N)
    # face tattoo on his left temple / cheek
    g.save()
    g.strokeStyle = "rgba(28,31,42,0.92)"
    g.fillStyle = "rgba(28,31,42,0.92)"
    g.lineWidth = L(0.008); g.beginPath(); g.arc(X(0.205), Y(0.0), L(0.056), -1.9, 1.7); g.stroke()
    g.lineWidth = L(0.006); g.beginPath(); g.arc(X(0.205), Y(0.0), L(0.036), -1.3, 2.5); g.stroke()
    g.beginPath(); g.arc(X(0.205), Y(0.0), L(0.016), 0.4, 4.0); g.stroke()
    g.lineWidth = L(0.007); g.beginPath(); g.moveTo(X(0.218), Y(-0.056))
    g.bezierCurveTo(X(0.245), Y(-0.1), X(0.2), Y(-0.13), X(0.228), Y(-0.175)); g.stroke()

    def leaf(x, y, a, s):
        g.save(); g.translate(X(x), Y(y)); g.rotate(a); g.beginPath(); g.moveTo(0, 0)
        g.quadraticCurveTo(L(s * 0.5), -L(s * 0.36), L(s), 0); g.quadraticCurveTo(L(s * 0.5), L(s * 0.36), 0, 0)
        g.fill(); g.restore()
    for args in ((0.238, -0.088, 0.6, 0.036), (0.207, -0.126, 2.5, 0.03), (0.232, -0.152, 0.9, 0.028), (0.258, 0.032, -0.8, 0.04),
                 (0.248, 0.078, -1.4, 0.035), (0.172, 0.062, -2.2, 0.03), (0.268, -0.045, 0.2, 0.03)):
        leaf(*args)
    g.lineWidth = L(0.006)
    for i in range(4):
        g.beginPath(); g.moveTo(X(0.19 + i * 0.02), Y(0.05 + i * 0.006))
        g.quadraticCurveTo(X(0.2 + i * 0.026), Y(0.1 + i * 0.01), X(0.175 + i * 0.03), Y(0.142 + i * 0.01)); g.stroke()
    for i in range(6):
        g.beginPath(); g.arc(X(0.272), Y(0.02 - i * 0.024), L(0.0048), 0, TAU); g.fill()
    g.restore()
    for sd in (1, -1):
        ex, ey = 0.104 * sd, -0.048
        g.fillStyle = "#120e0c"; g.beginPath()
        g.moveTo(X(0.028 * sd), Y(0.024)); g.quadraticCurveTo(X(0.1 * sd), Y(0.064), X(0.174 * sd), Y(0.064))
        g.lineTo(X(0.17 * sd), Y(0.037)); g.quadraticCurveTo(X(0.1 * sd), Y(0.034), X(0.04 * sd), Y(0.0)); g.closePath(); g.fill()
        g.save(); g.translate(X(ex), Y(ey)); g.scale(1.24, 1.24); g.translate(-X(ex), -Y(ey))
        if bl:
            g.strokeStyle = "#160f0c"; g.lineWidth = L(0.011); g.beginPath(); g.moveTo(X(ex - 0.048 * sd), Y(ey + 0.002))
            g.quadraticCurveTo(X(ex), Y(ey - 0.014), X(ex + 0.05 * sd), Y(ey + 0.004)); g.stroke(); g.restore()
            continue
        g.save(); g.beginPath()
        g.moveTo(X(ex - 0.05 * sd), Y(ey)); g.quadraticCurveTo(X(ex - 0.005 * sd), Y(ey + 0.044), X(ex + 0.053 * sd), Y(ey + 0.012))
        g.quadraticCurveTo(X(ex + 0.01 * sd), Y(ey - 0.042), X(ex - 0.05 * sd), Y(ey)); g.closePath(); g.clip()
        g.fillStyle = "#f2ece6"; g.fillRect(0, 0, N, N)
        ig = g.createRadialGradient(X(ex), Y(ey + 0.012), L(0.002), X(ex), Y(ey), L(0.034))
        ig.addColorStop(0, "#74503a"); ig.addColorStop(0.55, "#3a2416"); ig.addColorStop(1, "#120a06")
        g.fillStyle = ig; g.beginPath(); g.arc(X(ex + 0.002 * sd), Y(ey - 0.002), L(0.034), 0, TAU); g.fill()
        g.fillStyle = "#050302"; g.beginPath(); g.arc(X(ex + 0.002 * sd), Y(ey - 0.002), L(0.014), 0, TAU); g.fill()
        g.fillStyle = "rgba(60,30,20,0.42)"; g.fillRect(0, Y(ey + 0.05), N, L(0.024))
        g.restore()
        g.fillStyle = "#fff"; g.beginPath(); g.arc(X(ex - 0.01), Y(ey + 0.01), L(0.0095), 0, TAU); g.fill()
        g.beginPath(); g.arc(X(ex + 0.012), Y(ey - 0.013), L(0.0045), 0, TAU); g.fill()
        g.strokeStyle = "#120b08"; g.lineWidth = L(0.012); g.beginPath()
        g.moveTo(X(ex - 0.053 * sd), Y(ey + 0.002)); g.quadraticCurveTo(X(ex - 0.005 * sd), Y(ey + 0.046), X(ex + 0.058 * sd), Y(ey + 0.014)); g.stroke()
        g.strokeStyle = "rgba(70,40,30,0.5)"; g.lineWidth = L(0.004); g.beginPath()
        g.moveTo(X(ex - 0.036 * sd), Y(ey - 0.03)); g.quadraticCurveTo(X(ex + 0.01 * sd), Y(ey - 0.043), X(ex + 0.046 * sd), Y(ey - 0.02)); g.stroke()
        g.restore()
    g.strokeStyle = "rgba(150,80,60,0.5)"; g.lineWidth = L(0.006); g.beginPath()
    g.moveTo(X(-0.013), Y(-0.106)); g.quadraticCurveTo(X(0), Y(-0.113), X(0.015), Y(-0.105)); g.stroke()
    g.fillStyle = "#7a3e34"; g.beginPath(); g.ellipse(X(0), Y(-0.168), L(0.034), L(0.011), 0, 0, TAU); g.fill()
    g.strokeStyle = "#3a1a14"; g.lineWidth = L(0.006); g.beginPath()
    g.moveTo(X(-0.032), Y(-0.166)); g.quadraticCurveTo(X(0.0), Y(-0.172), X(0.036), Y(-0.159)); g.stroke()


def paint_rose(g, X, Y, L, bl):
    for sd in (1, -1):
        rg = g.createRadialGradient(X(0.165 * sd), Y(-0.125), 0, X(0.165 * sd), Y(-0.125), L(0.062))
        rg.addColorStop(0, "rgba(235,105,125,0.42)"); rg.addColorStop(1, "rgba(235,105,125,0)")
        g.fillStyle = rg; g.beginPath(); g.arc(X(0.165 * sd), Y(-0.125), L(0.062), 0, TAU); g.fill()
    for sd in (1, -1):
        ex, ey = 0.1 * sd, -0.058
        g.strokeStyle = "#1a1216"; g.lineWidth = L(0.007); g.beginPath(); g.moveTo(X(0.05 * sd), Y(0.05))
        g.quadraticCurveTo(X(0.1 * sd), Y(0.062), X(0.15 * sd), Y(0.048)); g.stroke()
        if bl:
            g.strokeStyle = "#0f0a10"; g.lineWidth = L(0.012); g.beginPath(); g.moveTo(X(ex - 0.055 * sd), Y(ey))
            g.quadraticCurveTo(X(ex), Y(ey - 0.025), X(ex + 0.06 * sd), Y(ey + 0.004)); g.stroke()
            g.lineWidth = L(0.007); g.beginPath(); g.moveTo(X(ex + 0.055 * sd), Y(ey + 0.002)); g.lineTo(X(ex + 0.082 * sd), Y(ey + 0.018)); g.stroke()
            continue
        g.save(); g.beginPath()
        g.moveTo(X(ex - 0.056 * sd), Y(ey + 0.012)); g.quadraticCurveTo(X(ex), Y(ey + 0.04), X(ex + 0.06 * sd), Y(ey + 0.022))
        g.quadraticCurveTo(X(ex + 0.062 * sd), Y(ey - 0.075), X(ex), Y(ey - 0.072))
        g.quadraticCurveTo(X(ex - 0.058 * sd), Y(ey - 0.068), X(ex - 0.056 * sd), Y(ey + 0.012)); g.closePath(); g.clip()
        g.fillStyle = "#f4eff4"; g.fillRect(0, 0, g.N, g.N)
        ix, iy = ex + 0.004 * sd, ey - 0.02
        lg = g.createLinearGradient(0, Y(iy + 0.055), 0, Y(iy - 0.055))
        lg.addColorStop(0, "#221c2a"); lg.addColorStop(0.4, "#4a4360"); lg.addColorStop(0.75, "#8c86a6"); lg.addColorStop(1, "#c4bfd6")
        g.fillStyle = lg; g.beginPath(); g.ellipse(X(ix), Y(iy), L(0.042), L(0.053), 0, 0, TAU); g.fill()
        g.strokeStyle = "#17121d"; g.lineWidth = L(0.004); g.stroke()
        g.fillStyle = "#110c15"; g.beginPath(); g.ellipse(X(ix), Y(iy + 0.004), L(0.018), L(0.025), 0, 0, TAU); g.fill()
        g.strokeStyle = "rgba(205,200,230,0.35)"; g.lineWidth = L(0.003); g.beginPath(); g.ellipse(X(ix), Y(iy - 0.004), L(0.031), L(0.041), 0, 0.3, 2.8); g.stroke()
        g.fillStyle = "rgba(225,45,65,0.6)"; g.beginPath(); g.ellipse(X(ix + 0.008 * sd), Y(iy - 0.036), L(0.016), L(0.007), 0, 0, TAU); g.fill()
        sh = g.createLinearGradient(0, Y(ey + 0.04), 0, Y(ey - 0.015))
        sh.addColorStop(0, "rgba(40,18,40,0.62)"); sh.addColorStop(1, "rgba(40,18,40,0)")
        g.fillStyle = sh; g.fillRect(0, Y(ey + 0.045), g.N, L(0.06))
        g.restore()
        g.fillStyle = "#fff"; g.beginPath(); g.ellipse(X(ix - 0.015), Y(iy + 0.02), L(0.012), L(0.015), -0.4, 0, TAU); g.fill()
        g.beginPath(); g.arc(X(ix + 0.016), Y(iy - 0.022), L(0.0055), 0, TAU); g.fill()
        g.fillStyle = "#0d080e"; g.beginPath()
        g.moveTo(X(ex - 0.062 * sd), Y(ey + 0.006)); g.quadraticCurveTo(X(ex), Y(ey + 0.05), X(ex + 0.064 * sd), Y(ey + 0.03))
        g.lineTo(X(ex + 0.092 * sd), Y(ey + 0.05)); g.lineTo(X(ex + 0.062 * sd), Y(ey + 0.013))
        g.quadraticCurveTo(X(ex), Y(ey + 0.032), X(ex - 0.056 * sd), Y(ey + 0.003)); g.closePath(); g.fill()
        g.strokeStyle = "#0d080e"; g.lineWidth = L(0.005)
        for i in range(3):
            t = 0.55 + i * 0.18
            lx = ex + lerp(-0.06, 0.064, t) * sd
            ly = ey + 0.034 + (0.0 if i == 2 else 0.008)
            g.beginPath(); g.moveTo(X(lx), Y(ly)); g.lineTo(X(lx + 0.016 * sd), Y(ly + 0.016)); g.stroke()
        g.strokeStyle = "rgba(35,22,35,0.75)"; g.lineWidth = L(0.0045); g.beginPath()
        g.moveTo(X(ex - 0.04 * sd), Y(ey - 0.066)); g.quadraticCurveTo(X(ex + 0.005 * sd), Y(ey - 0.08), X(ex + 0.05 * sd), Y(ey - 0.058)); g.stroke()
    g.strokeStyle = "rgba(160,90,90,0.45)"; g.lineWidth = L(0.005); g.beginPath(); g.moveTo(X(-0.006), Y(-0.118)); g.lineTo(X(0.006), Y(-0.12)); g.stroke()
    g.strokeStyle = "#7a1f2c"; g.lineWidth = L(0.008); g.beginPath(); g.moveTo(X(-0.02), Y(-0.167))
    g.quadraticCurveTo(X(0), Y(-0.161), X(0.02), Y(-0.167)); g.stroke()
    g.fillStyle = "rgba(150,40,60,0.35)"; g.beginPath(); g.ellipse(X(0), Y(-0.173), L(0.012), L(0.005), 0, 0, TAU); g.fill()


def paint_ghost(g, X, Y, L, bl):
    for sd in (1, -1):
        g.fillStyle = "#16121c"; g.beginPath()
        if bl:
            g.ellipse(X(0.04 * sd), Y(0.04), L(0.016), L(0.004), 0, 0, TAU); g.fill()
        else:
            g.ellipse(X(0.04 * sd), Y(0.042), L(0.015), L(0.022), 0, 0, TAU); g.fill()
            g.fillStyle = "#fff"; g.beginPath(); g.arc(X(0.04 * sd - 0.005), Y(0.05), L(0.0055), 0, TAU); g.fill()
        rg = g.createRadialGradient(X(0.07 * sd), Y(0.012), 0, X(0.07 * sd), Y(0.012), L(0.022))
        rg.addColorStop(0, "rgba(255,140,170,0.6)"); rg.addColorStop(1, "rgba(255,140,170,0)")
        g.fillStyle = rg; g.beginPath(); g.arc(X(0.07 * sd), Y(0.012), L(0.022), 0, TAU); g.fill()
    g.fillStyle = "#3a1d2a"; g.beginPath(); g.moveTo(X(-0.02), Y(0.016)); g.quadraticCurveTo(X(0), Y(-0.024), X(0.02), Y(0.016)); g.closePath(); g.fill()
    g.fillStyle = "#ff8fa6"; g.beginPath(); g.ellipse(X(0), Y(-0.001), L(0.009), L(0.005), 0, 0, TAU); g.fill()


def planar_uv(center, Sz):
    cx, cy, cz = center

    def f(p):
        x, y, z = p[0] - cx, p[1] - cy, p[2] - cz
        l = math.sqrt(x * x + y * y + z * z) or 1.0
        u, v = x / (2 * Sz) + 0.5, y / (2 * Sz) + 0.5
        if z / l < 0.05:
            u = 0.0 if x < 0 else 1.0
        return (clamp(u, 0.0, 1.0), clamp(v, 0.0, 1.0))
    return f


# =============================================================================
#  Characters
# =============================================================================
def std_bones(o):
    hy = o["hipY"]
    ny = hy + o["neckY"]
    hcy = ny + o["head"][1]
    sx, sy, lx = o["shX"], hy + o["shY"], o["legX"]
    hand = (-sx + o["hand"][0], sy + o["hand"][1], o["hand"][2])
    b = [("root", (0, 0, 0), (0, 0, 0.3), None),
         ("hips", (0, hy, 0), (0, hy + 0.12, 0), "root"),
         ("spine", (0, hy, 0), (0, ny, 0), "hips"),
         ("head", (0, ny, 0), (0, hcy + 0.38, 0), "spine")]
    for s, sd in (("L", 1), ("R", -1)):
        b += [("upper_arm." + s, (sd * sx, sy, 0), (sd * sx, sy - 0.16, 0), "spine"),
              ("forearm." + s, (sd * sx, sy - 0.16, 0), (sd * sx, sy - 0.29, 0), "upper_arm." + s),
              ("thigh." + s, (sd * lx, hy, 0), (sd * lx, hy - 0.17, 0), "hips"),
              ("shin." + s, (sd * lx, hy - 0.17, 0), (sd * lx, 0.04, 0), "thigh." + s)]
    b.append(("hand.R", hand, (hand[0], hand[1] - 0.08, hand[2]), "forearm.R"))
    return b


def base_pose(o, u, Rn, ph):
    s, c = math.sin(ph), math.cos(ph)
    br = math.sin(TAU * u) * (1 - Rn)
    R = {"hips": [0.13 * Rn, 0.0, s * 0.045 * Rn],
         "spine": [0.0, -s * 0.13 * Rn, 0.0],
         "head": [-0.08 * Rn + math.sin(TAU * u + 1.0) * 0.03 * (1 - Rn), s * 0.08 * Rn, math.sin(TAU * u + 2.0) * 0.04 * (1 - Rn)],
         "thigh.L": [s * 0.85 * Rn, 0.0, 0.0], "thigh.R": [-s * 0.85 * Rn, 0.0, 0.0],
         "shin.L": [Rn * (0.15 + 0.85 * max(0.0, s)), 0.0, 0.0], "shin.R": [Rn * (0.15 + 0.85 * max(0.0, -s)), 0.0, 0.0],
         "upper_arm.L": [-s * 0.8 * Rn, 0.0, o["armOut"] + 0.08 * Rn + br * 0.02],
         "upper_arm.R": [s * 0.8 * Rn, 0.0, -o["armOut"] - 0.08 * Rn - br * 0.02],
         "forearm.L": [-0.2 - 0.4 * Rn, 0.0, 0.0], "forearm.R": [-0.2 - 0.4 * Rn, 0.0, 0.0]}
    hips_dy = abs(c) * 0.05 * Rn - 0.012 * Rn + br * 0.006
    return R, {"hips": [0.0, hips_dy, 0.0]}, s


def maddox_pose(o, u, Rn, ph, atk):
    R, Lc, s = base_pose(o, u, Rn, ph)
    ua, fa = [-0.55 + 0.2 * Rn + s * 0.1 * Rn, 0.0, 0.3], [-0.5, 0.0, 0.0]
    if atk is not None:
        p = atk
        k = 1 - sstep(0.72, 1.0, p)
        th = lerp(-0.9, -0.6, p / 0.3) if p < 0.3 else lerp(-0.6, -1.6, sstep(0.3, 0.5, p))
        ua = [lerp(ua[0], th * 0.85, k), 0.0, lerp(0.3, 0.08, k)]
        fa = [lerp(-0.5, -0.12, k * sstep(0.3, 0.5, p)), 0.0, 0.0]
        R["spine"][1] += 0.38 * k * sstep(0.25, 0.5, p)
        R["head"][0] -= 0.05 * k
    R["upper_arm.R"], R["forearm.R"] = ua, fa
    return R, Lc


def rose_pose(o, u, Rn, ph, atk):
    R, Lc, s = base_pose(o, u, Rn, ph)
    ua, fa = [-0.45 + s * 0.28 * Rn, 0.0, -0.48], [-0.15, 0.0, 0.0]
    swing = 0.08 * math.sin(TAU * u * 2) * (1 - Rn) + s * 0.3 * Rn
    if atk is not None:
        p = atk
        k = 1 - sstep(0.75, 1.0, p)
        sw = lerp(-0.2, 1.0, p / 0.3) if p < 0.3 else lerp(1.0, -2.1, sstep(0.3, 0.62, p))
        ua = [lerp(ua[0], sw, k), 0.0, lerp(-0.48, -0.4, k)]
        fa = [lerp(-0.15, -0.3, k), 0.0, 0.0]
        R["spine"][1] += (-0.3 if p < 0.3 else 0.45) * k
        swing += math.sin(p * PI) * 0.5 * k
    R["upper_arm.R"], R["forearm.R"] = ua, fa
    R["lantern"] = [-(ua[0] + fa[0] + R["hips"][0]) + swing, 0.0, -(ua[2] + R["hips"][2]) + 0.04 * math.sin(TAU * u)]
    R["coat"] = [0.26 * Rn + 0.02 * math.sin(TAU * u), 0.0, s * 0.03 * Rn]
    R["hair_back"] = [0.1 * Rn + 0.015 * math.sin(TAU * u + 0.5), 0.0, 0.015 * math.sin(TAU * u)]
    return R, Lc


def anim_frames(C):
    o, pose, out = C["o"], C["pose"], []
    for f in range(1, 50, 4):                       # Idle 1-48 (loops)
        out.append((f,) + pose(o, (f - 1) / 48.0, 0.0, 0.0, None))
    for f in range(60, 77, 2):                      # Run 60-76 (loops)
        out.append((f,) + pose(o, 0.0, 1.0, TAU * (f - 60) / 16.0, None))
    for f in range(90, 111, 2):                     # Attack 90-110
        out.append((f,) + pose(o, 0.0, 0.0, 0.0, (f - 90) / 20.0))
    return out


def build_maddox():
    o = dict(name="Maddox", hipY=0.40, legX=0.105, shX=0.218, shY=0.405, neckY=0.47, head=(0, 0.295, 0.015), hand=(0, -0.3, 0.01), armOut=0.13)
    hy, ny = o["hipY"], o["hipY"] + o["neckY"]
    HIP = T(0, hy, 0)
    HC = T(o["head"][0], ny + o["head"][1], o["head"][2])
    ARM = lambda sd: T(sd * o["shX"], hy + o["shY"], 0)
    LEG = lambda sd: T(sd * o["legX"], hy, 0)
    HAND = ch(ARM(-1), T(*o["hand"]))
    skin = mat("Maddox_Skin", "#e6b08f", rough=0.42, coat=0.25, sss=0.12)
    face = mat("Maddox_Face", "#e6b08f", rough=0.42, coat=0.25, sss=0.12, kind="face", img="Maddox_Face")
    tat = mat("Maddox_Tattoo", "#e2ab89", rough=0.42, coat=0.25, sss=0.1, kind="tattoo")
    arm = mat("Maddox_Armor", "#15171c", rough=0.2, metal=0.25, coat=0.7)
    arm2 = mat("Maddox_Armor2", "#252930", rough=0.28, metal=0.3, coat=0.5)
    cloth = mat("Maddox_Cloth", "#1c1e23", rough=0.75)
    strap = mat("Maddox_Strap", "#2a2521", rough=0.5)
    steel = mat("Maddox_Steel", "#8c96a3", rough=0.15, metal=1.0)
    cy = mat("Maddox_Glow", "#2fd8ff", rough=0.3, emit=6.0)
    blk = mat("Maddox_Sole", "#0a0a0c", rough=0.5)
    hair = mat("Maddox_Hair", "#131418", rough=0.3, coat=0.5, vcol=True)
    beard = mat("Maddox_Beard", "#141217", rough=0.85, vcol=True)
    tubem = mat("Maddox_Tubes", "#2a2e35", rough=0.18, metal=0.55, coat=0.4)
    holo = mat("Maddox_Holo", "#30d8ff", rough=0.1, emit=4.0, alpha=0.6)
    inner = mat("Maddox_EarInner", "#d99b80", rough=0.5)
    BLUE = lin("#2a78ff")
    parts = {}

    def part(name, bone):
        if name not in parts:
            parts[name] = (bone, MB())
        return parts[name][1]

    for sd, s in ((1, "L"), (-1, "R")):
        th, sh, L0 = part("Thigh." + s, "thigh." + s), part("Shin." + s, "shin." + s), LEG(sd)
        th.add(capsule(0.084, 0.09, 16, 5), ch(L0, T(0, -0.06, 0)), cloth)
        sh.add(capsule(0.08, 0.07, 16, 5), ch(L0, T(0, -0.23, 0)), cloth)
        sh.add(rbox(0.13, 0.12, 0.07, 0.035), ch(L0, T(0, -0.2, 0.066), RX(-0.12)), arm2)
        sh.add(rbox(0.075, 0.014, 0.016, 0.006), ch(L0, T(0, -0.2, 0.104)), cy)
        th.add(rbox(0.013, 0.1, 0.013, 0.005), ch(L0, T(0.085 * sd, -0.085, 0.015)), cy)
        th.add(rbox(0.05, 0.12, 0.03, 0.012), ch(L0, T(0.07 * sd, -0.09, 0.04)), arm2)
        sh.add(rbox(0.168, 0.06, 0.195, 0.03), ch(L0, T(0, -0.255, 0.0)), arm2)
        sh.add(rbox(0.16, 0.13, 0.245, 0.056), ch(L0, T(0, -0.322, 0.03)), arm)
        sh.add(rbox(0.172, 0.042, 0.258, 0.016), ch(L0, T(0, -0.383, 0.035)), blk)
        sh.add(rbox(0.12, 0.05, 0.05, 0.022), ch(L0, T(0, -0.3, 0.14)), arm2)
        sh.add(rbox(0.008, 0.024, 0.15, 0.004), ch(L0, T(0.081 * sd, -0.31, 0.03)), cy)
        sh.add(rbox(0.09, 0.012, 0.008, 0.004), ch(L0, T(0, -0.255, 0.1)), cy)
    bd = part("Body", "spine")
    bd.add(lathe([[0, -0.06], [0.12, -0.055], [0.158, -0.01], [0.166, 0.06], [0.156, 0.12], [0, 0.13]], 20), ch(HIP, S(1, 1, 0.8)), cloth)
    bd.add(rbox(0.31, 0.17, 0.235, 0.08), ch(HIP, T(0, 0.205, 0)), arm)
    bd.add(rbox(0.405, 0.215, 0.28, 0.095), ch(HIP, T(0, 0.355, 0)), arm)
    bd.add(rbox(0.25, 0.065, 0.2, 0.03), ch(HIP, T(0, 0.465, -0.01)), arm2)
    for sd in (1, -1):
        bd.add(rbox(0.17, 0.125, 0.035, 0.026), ch(HIP, T(0.088 * sd, 0.372, 0.13), RY(0.2 * sd)), arm2)
        bd.add(rbox(0.12, 0.08, 0.03, 0.02), ch(HIP, T(0.09 * sd, 0.22, 0.105), RY(0.15 * sd)), arm2)
        bd.add(rbox(0.09, 0.012, 0.014, 0.006), ch(HIP, T(0.1 * sd, 0.43, 0.145), RZ(-0.35 * sd)), cy)
        bd.add(rbox(0.012, 0.1, 0.016, 0.006), ch(HIP, T(0.065 * sd, 0.205, 0.12)), cy)
        bd.add(rbox(0.075, 0.085, 0.065, 0.02), ch(HIP, T(0.135 * sd, 0.09, 0.095)), strap)
        bd.add(rbox(0.06, 0.02, 0.02, 0.006), ch(HIP, T(0.135 * sd, 0.128, 0.13)), steel)
        bd.add(rbox(0.04, 0.012, 0.012, 0.005), ch(HIP, T(0.135 * sd, 0.09, 0.13)), cy)
    bd.add(rbox(0.3, 0.013, 0.016, 0.006), ch(HIP, T(0, 0.3, 0.143)), cy)
    bd.add(rbox(0.05, 0.05, 0.02, 0.01), ch(HIP, T(0, 0.37, 0.145)), arm2)
    bd.add(sphere(12, 8), ch(HIP, T(0, 0.37, 0.153), S(0.016, 0.016, 0.006)), cy)
    bd.add(rbox(0.345, 0.056, 0.255, 0.025), ch(HIP, T(0, 0.105, 0)), strap)
    bd.add(rbox(0.075, 0.05, 0.02, 0.008), ch(HIP, T(0, 0.105, 0.13)), steel)
    bd.add(rbox(0.042, 0.33, 0.02, 0.01), ch(HIP, T(-0.075, 0.33, 0.142), RZ(-0.3)), strap)
    bd.add(rbox(0.3, 0.3, 0.15, 0.05), ch(HIP, T(0.02, 0.34, -0.2)), arm2)
    bd.add(rbox(0.24, 0.12, 0.04, 0.02), ch(HIP, T(0.02, 0.26, -0.28)), arm)
    bd.add(rbox(0.012, 0.18, 0.012, 0.005), ch(HIP, T(0.02, 0.36, -0.277)), cy)
    for x, y, z, h in ((0.13, 0.56, -0.24, 0.38), (0.05, 0.62, -0.27, 0.46), (0.17, 0.5, -0.17, 0.3), (-0.05, 0.52, -0.25, 0.3)):
        bd.add(capsule(0.04, h - 0.08, 14, 4), ch(HIP, T(x, y, z)), tubem)
        bd.add(torus(0.043, 0.008, 16, 6), ch(HIP, T(x, y - h * 0.18, z)), steel)
        bd.add(torus(0.043, 0.006, 16, 6), ch(HIP, T(x, y + h * 0.1, z)), arm)
        bd.add(cyl(0.028, 0.028, 0.02, 12), ch(HIP, T(x, y + h / 2 - 0.004, z)), cy)
    bd.add(cyl(0.072, 0.078, 0.11, 16, False), ch(HIP, T(0, 0.5, 0)), skin)
    for sd, s in ((1, "L"), (-1, "R")):
        ua, fa, A0 = part("UpperArm." + s, "upper_arm." + s), part("Forearm." + s, "forearm." + s), ARM(sd)
        ua.add(rbox(0.2, 0.12, 0.23, 0.055), ch(A0, T(0.025 * sd, 0.045, 0), RZ(-0.38 * sd)), arm)
        ua.add(rbox(0.16, 0.07, 0.19, 0.03), ch(A0, T(0.075 * sd, -0.035, 0), RZ(-0.7 * sd)), arm2)
        ua.add(rbox(0.012, 0.014, 0.2, 0.005), ch(A0, T(0.105 * sd, 0.02, 0), RZ(-0.38 * sd)), cy)
        ua.add(rbox(0.09, 0.012, 0.012, 0.005), ch(A0, T(0.02 * sd, 0.105, 0.07), RZ(-0.38 * sd)), cy)
        if sd > 0:
            ua.add(capsule(0.061, 0.1, 16, 5), ch(A0, T(0, -0.105, 0)), tat)
        else:
            ua.add(capsule(0.064, 0.1, 16, 5), ch(A0, T(0, -0.105, 0)), cloth)
            ua.add(rbox(0.012, 0.08, 0.012, 0.005), ch(A0, T(-0.064, -0.11, 0)), cy)
        fa.add(capsule(0.07, 0.065, 16, 5), ch(A0, T(0, -0.215, 0)), arm2)
        fa.add(torus(0.071, 0.006, 22, 6), ch(A0, T(0, -0.19, 0)), cy)
        fa.add(rbox(0.05, 0.11, 0.03, 0.012), ch(A0, T(0.05 * sd, -0.22, 0.03)), arm)
        fa.add(sphere(16, 12), ch(A0, T(0, -0.3, 0.005), S(0.074, 0.08, 0.074)), arm)
        fa.add(rbox(0.055, 0.03, 0.065, 0.012), ch(A0, T(0, -0.275, 0.04)), arm2)
    tb = part("Tablet", "hand.R")
    TAB = ch(HAND, T(0.0, -0.035, 0.07), RY(-0.3), RX(1.2), RZ(0.15))
    tb.add(rbox(0.27, 0.006, 0.19, 0.003), TAB, holo)
    tb.add(rbox(0.04, 0.014, 0.03, 0.006), ch(TAB, T(0, -0.008, -0.07)), arm2)
    # head, beard and hair
    RXh, RYh, RZh = 0.345, 0.322, 0.33
    hd, hr, bdp = part("Head", "head"), part("Hair", "head"), part("Beard", "head")
    hd.add(sphere(44, 30), ch(HC, S(RXh, RYh, RZh)), face)
    for sd in (1, -1):
        hd.add(sphere(14, 10), ch(HC, T(0.33 * sd, -0.03, -0.02), RY(0.3 * sd), S(0.045, 0.068, 0.032)), skin)
        hd.add(sphere(10, 8), ch(HC, T(0.338 * sd, -0.03, -0.012), RY(0.3 * sd), S(0.022, 0.04, 0.02)), inner)
    hd.add(sphere(12, 8), ch(HC, T(0, -0.088, 0.322), S(0.018, 0.015, 0.014)), skin)
    bs = cull(sphere(110, 74), lambda x, y, z: z > -0.12 and y < lerp(-0.6, -0.04, sstep(0.12, 0.9, abs(x))) + 0.025 * math.sin(math.atan2(x, z) * 38))
    bdp.add(bs, ch(HC, S(RXh * 1.035, RYh * 1.035, RZh * 1.055)), beard, lambda wx, wy, wz, x, y, z, u, v: mulc(beard["c"], 0.8 + 0.4 * h3(x * 31, y * 37, z * 41)))
    bdp.add(sphere(18, 12), ch(HC, T(0, -0.282, 0.205), RX(0.45), S(0.095, 0.07, 0.075)), beard)
    ms = bez([-0.085, -0.178, 0.27], [-0.045, -0.138, 0.318], [0.045, -0.138, 0.318], [0.085, -0.178, 0.27], 16)
    bdp.add(tube(ms, lambda t: 0.008 + 0.011 * math.sin(PI * t), seg=8, flat=0.6, up=lambda k, p: vsub(p, [0, -0.05, 0])), HC, beard)
    cap = cull(sphere(44, 30), lambda x, y, z: (y > -0.2 or (z < -0.15 and y > -0.82)) and not (z > 0.3 and y < 0.38))
    fade = lin("#4a3a33")
    hr.add(cap, ch(HC, S(RXh * 1.04, RYh * 1.05, RZh * 1.045)), hair, lambda wx, wy, wz, x, y, z, u, v: mixc(fade, hair["c"], sstep(-0.62, 0.25, y)))
    hr.add(sphere(26, 18), ch(HC, T(0, 0.225, -0.03), RX(-0.12), S(0.32, 0.17, 0.335)), hair)
    rr, C0 = rng(11), [0, -0.02, -0.02]

    def strand(pts, w, blue):
        hlock(hr, pts, w, hair, BLUE if blue else None, ts=0.3, tp=1.0, c0=C0, M=HC)
    for i in range(12):
        u = i / 11 * 2 - 1
        az = u * 0.98
        s0 = sc(RXh, RYh, RZh, az, 0.4, 0.95)
        x = math.sin(az) * RXh
        h = rr()
        tip = [x * 0.9 - 0.07 + (rr() - 0.5) * 0.08, 0.4 + h * 0.12, -0.18 - rr() * 0.12]
        strand(bez(s0, vadd(s0, [-0.01, 0.1, 0.06]), [x * 0.85 - 0.03, 0.4 + h * 0.05, 0.06], tip, 12), 0.08 + h * 0.02, (u > 0.2 and i % 2 == 0) or i == 9)
    for i, az in enumerate((-0.55, -0.1, 0.25, 0.6)):
        s0 = sc(RXh, RYh, RZh, az, 0.5, 0.97)
        h = rr()
        tip = vadd(s0, [-0.06 + (rr() - 0.5) * 0.05, 0.12 + h * 0.07, 0.02 - rr() * 0.05])
        strand(bez(s0, vadd(s0, [0, 0.05, 0.05]), vadd(tip, [0.02, -0.05, 0.04]), tip, 8), 0.056, i == 3)
    for i in range(8):
        az = -PI + (i + rr() * 0.5) / 8 * TAU
        s0 = sc(RXh, RYh, RZh, az, 1.0 + rr() * 0.15, 0.96)
        n = vnorm(vsub(s0, C0))
        tip = vadd(s0, vadd(vmul(n, 0.1), [0, 0.06, -0.1]))
        strand(bez(s0, vadd(s0, vmul(n, 0.05)), vadd(tip, [0, -0.02, 0.04]), tip, 8), 0.062, False)
    for i in range(9):
        az = PI * 0.5 + i / 8 * PI
        s0 = sc(RXh, RYh, RZh, az, 0.55 + rr() * 0.1, 0.94)
        n = vnorm(vsub(s0, C0))
        tip = vadd(s0, vadd(vmul(n, 0.12), [0, 0.03, -0.04]))
        strand(bez(s0, vadd(s0, vmul(n, 0.05)), vadd(tip, vmul(n, -0.03)), tip, 8), 0.064, False)
    head_center = pt(HC, [0, 0, 0])
    return dict(name="Maddox", o=o, bones=std_bones(o), parts=parts, pose=maddox_pose,
                face=dict(painter=paint_maddox, S=RXh, bg="#e6b08f", center=head_center, img="Maddox_Face"),
                lights=[("Maddox_TabletLight", "hand.R", pt(TAB, [0, 0.05, 0]), (0.25, 0.85, 1.0), 8.0, 0.08)],
                buddy=build_drone(), buddy_off=(-0.68, 0.25, 1.15))


def build_rose():
    o = dict(name="Rose", hipY=0.36, legX=0.072, shX=0.152, shY=0.355, neckY=0.44, head=(0, 0.275, 0.012), hand=(0, -0.285, 0.015), armOut=0.16)
    hy, ny = o["hipY"], o["hipY"] + o["neckY"]
    HIP = T(0, hy, 0)
    HC = T(o["head"][0], ny + o["head"][1], o["head"][2])
    ARM = lambda sd: T(sd * o["shX"], hy + o["shY"], 0)
    LEG = lambda sd: T(sd * o["legX"], hy, 0)
    HAND = ch(ARM(-1), T(*o["hand"]))
    LAN = ch(HAND, T(0, -0.03, 0))
    COAT = ch(HIP, T(0, 0.34, -0.01))
    skin = mat("Rose_Skin", "#f0cdbf", rough=0.42, coat=0.25, sss=0.15)
    face = mat("Rose_Face", "#f0cdbf", rough=0.42, coat=0.25, sss=0.15, kind="face", img="Rose_Face")
    net = mat("Rose_Fishnet", "#ecc8ba", rough=0.45, sss=0.1, kind="fishnet")
    blk = mat("Rose_Black", "#141117", rough=0.35, coat=0.4)
    blk2 = mat("Rose_BlackMatte", "#1d1820", rough=0.7)
    red = mat("Rose_Red", "#a3122a", rough=0.35, coat=0.3)
    red2 = mat("Rose_Lining", "#6e0d1d", rough=0.6)
    coatm = mat("Rose_Coat", "#141117", rough=0.38, coat=0.35, vcol=True)
    sleeve = mat("Rose_Sleeve", "#141117", rough=0.38, coat=0.35, vcol=True)
    boot = mat("Rose_Boots", "#0f0d11", rough=0.12, coat=0.8)
    lace = mat("Rose_Laces", "#b8152f", rough=0.4)
    silver = mat("Rose_Silver", "#c4c7cf", rough=0.12, metal=1.0)
    hair = mat("Rose_Hair", "#141017", rough=0.3, coat=0.5, vcol=True)
    ruffle = mat("Rose_Ruffle", "#26202a", rough=0.6)
    iron = mat("Rose_Iron", "#19171b", rough=0.25, metal=0.6, coat=0.3)
    glass = mat("Rose_LanternGlass", "#ff2a3c", rough=0.05, emit=5.0)
    flame = mat("Rose_Flame", "#ffc6aa", rough=0.3, emit=14.0)
    bowB = mat("Rose_BowBlack", "#151218", rough=0.2, coat=0.6)
    bowR = mat("Rose_BowRed", "#a8142c", rough=0.2, coat=0.6)
    HRED = lin("#b5162e")
    parts = {}

    def part(name, bone):
        if name not in parts:
            parts[name] = (bone, MB())
        return parts[name][1]

    for sd, s in ((1, "L"), (-1, "R")):
        th, sh, L0 = part("Thigh." + s, "thigh." + s), part("Shin." + s, "shin." + s), LEG(sd)
        th.add(capsule(0.05, 0.07, 16, 5), ch(L0, T(0, -0.06, 0)), net)
        sh.add(capsule(0.048, 0.07, 16, 5), ch(L0, T(0, -0.2, 0)), net)
        th.add(torus(0.052, 0.008, 18, 6), ch(L0, T(0, -0.04, 0)), blk)
        th.add(rbox(0.008, 0.06, 0.006, 0.003), ch(L0, T(0.0, -0.01, 0.05)), blk)
        sh.add(cyl(0.058, 0.064, 0.14, 18), ch(L0, T(0, -0.25, 0)), boot)
        sh.add(torus(0.06, 0.011, 20, 6), ch(L0, T(0, -0.182, 0)), red2)
        sh.add(rbox(0.11, 0.09, 0.18, 0.04), ch(L0, T(0, -0.3, 0.035)), boot)
        sh.add(rbox(0.12, 0.056, 0.205, 0.022), ch(L0, T(0, -0.334, 0.035)), boot)
        sh.add(rbox(0.123, 0.013, 0.208, 0.005), ch(L0, T(0, -0.318, 0.035)), lace)
        for i in range(4):
            sh.add(rbox(0.052, 0.009, 0.01, 0.003), ch(L0, T(0, -0.2 - i * 0.028, 0.062), RZ((1 if i % 2 else -1) * 0.5)), lace)
        sh.add(rbox(0.03, 0.03, 0.02, 0.006), ch(L0, T(0.06 * sd, -0.24, 0.0)), silver)
    bd, sk = part("Body", "spine"), part("Skirt", "spine")
    bd.add(lathe([[0, 0.03], [0.118, 0.035], [0.112, 0.1], [0.128, 0.19], [0.145, 0.26], [0.132, 0.3], [0, 0.305]], 22), ch(HIP, S(1, 1, 0.82)), blk)
    for i in range(5):
        for a in (0.6, -0.6):
            bd.add(rbox(0.06, 0.008, 0.008, 0.003), ch(HIP, T(0, 0.08 + i * 0.042, 0.113), RZ(a)), lace)
    bd.add(torus(0.132, 0.009, 28, 6), ch(HIP, T(0, 0.3, 0), S(1, 1, 0.82)), red)
    bd.add(torus(0.118, 0.008, 28, 6), ch(HIP, T(0, 0.04, 0), S(1, 1, 0.82)), red)
    bd.add(lathe([[0.128, 0.29], [0.152, 0.32], [0.15, 0.355], [0.1, 0.41], [0.05, 0.43], [0, 0.435]], 22), ch(HIP, S(1, 1, 0.8)), skin)
    bd.add(cyl(0.05, 0.055, 0.07, 14, False), ch(HIP, T(0, 0.445, 0)), skin)
    bd.add(torus(0.052, 0.012, 22, 6), ch(HIP, T(0, 0.445, 0)), blk)
    bd.add(sphere(10, 8), ch(HIP, T(0, 0.432, 0.062), S(0.016, 0.02, 0.012)), red)
    bd.add(torus(0.008, 0.003, 8, 4), ch(HIP, T(0, 0.452, 0.058), RX(PI / 2)), silver)
    for i in range(17):
        t = i / 16
        bd.add(torus(0.0085, 0.0025, 8, 4), ch(HIP, T(lerp(-0.11, 0.12, t), 0.075 - math.sin(PI * t) * 0.045, 0.104 + math.sin(PI * t) * 0.018), RY(PI / 2 if i % 2 else 0), RX(PI / 2)), silver)
    sk.add(lathe([[0.30, -0.13], [0.24, -0.06], [0.17, 0.02], [0.125, 0.06]], 32, 0, TAU, jag=lambda a: -0.022 * abs(math.sin(a * 7))), ch(HIP, S(1, 1, 0.85)), red)
    sk.add(lathe([[0.27, -0.085], [0.22, -0.03], [0.16, 0.035], [0.12, 0.065]], 32, 0, TAU, jag=lambda a: -0.016 * abs(math.sin(a * 10 + 0.4))), ch(HIP, S(1, 1, 0.85)), blk2)
    sk.add(lathe([[0.235, -0.05], [0.2, -0.01], [0.15, 0.04]], 32, 0, TAU, rm=lambda a, k: 1 + 0.06 * math.sin(a * 14) if k == 0 else 1), ch(HIP, S(1, 1, 0.85)), ruffle)
    co = part("Coat", "coat")
    a0, a1 = 0.62, TAU - 0.62
    prof = [[0.305, -0.56], [0.282, -0.4], [0.245, -0.2], [0.21, -0.06], [0.198, 0.0], [0.19, 0.02]]
    jag = lambda a: -(0.06 * abs(math.sin(a * 6.5)) + 0.035 * h3(math.floor(a * 9), 1, 2))

    def coatcf(wx, wy, wz, x, y, z, u, v):
        t = sstep(-0.32, -0.56, y)
        a = math.atan2(x, z)
        return mixc(blk["c"], red2["c"], min(1.0, t * (0.45 + 0.45 * math.sin(a * 13)) + 0.15 * sstep(0.6, 1, math.sin(a * 3 + y * 20))))
    co.add(lathe(prof, 40, a0, a1, jag=jag), ch(COAT, S(1, 1, 0.92)), coatm, coatcf)
    co.add(flipG(lathe([[r * 0.95, y] for r, y in prof], 40, a0, a1, jag=jag)), ch(COAT, S(1, 1, 0.92)), red2)
    co.add(torus(0.195, 0.022, 40, 8, a1 - a0), ch(COAT, T(0, 0.02, 0), S(1, 1, 0.92), RY(a1 - PI / 2)), blk2)
    for sd in (1, -1):
        co.add(tube(bez([0.13 * sd, 0.0, 0.14], [0.12 * sd, -0.15, 0.17], [0.15 * sd, -0.3, 0.2], [0.17 * sd, -0.45, 0.22], 10),
                    lambda t: 0.024 * (1 - t * 0.3), seg=6, flat=0.45, up=lambda k, p: [p[0], 0, p[2]]), COAT, red)
    for sd, s in ((1, "L"), (-1, "R")):
        ua, fa, A0 = part("UpperArm." + s, "upper_arm." + s), part("Forearm." + s, "forearm." + s), ARM(sd)
        jg = (lambda sdd: (lambda ang: -0.035 * abs(math.sin(ang * 4 + sdd))))(sd)
        ua.add(sphere(16, 12), ch(A0, S(0.045, 0.044, 0.045)), skin)
        ua.add(lathe([[0.066, -0.17], [0.062, -0.1], [0.054, -0.03]], 24), A0, sleeve)
        ua.add(torus(0.056, 0.008, 20, 6), ch(A0, T(0, -0.035, 0)), red)
        lo = [[0.108, -0.27], [0.082, -0.2], [0.068, -0.14]]
        fa.add(lathe(lo, 24, 0, TAU, jag=jg), A0, sleeve, lambda wx, wy, wz, x, y, z, u, v: mixc(blk["c"], red2["c"], sstep(-0.2, -0.28, y) * 0.6))
        fa.add(flipG(lathe([[r * 0.9, y] for r, y in lo], 24, 0, TAU, jag=jg)), A0, red2)
        fa.add(sphere(14, 10), ch(A0, T(0, -0.285, 0.012), S(0.044, 0.05, 0.044)), skin)
    ln = part("Lantern", "lantern")
    ln.add(torus(0.032, 0.006, 18, 6), ch(LAN, T(0, -0.03, 0), RX(PI / 2)), iron)
    ln.add(cyl(0.014, 0.062, 0.065, 14), ch(LAN, T(0, -0.09, 0)), iron)
    ln.add(cyl(0.072, 0.072, 0.014, 16), ch(LAN, T(0, -0.123, 0)), iron)
    for i in range(6):
        a = i / 6 * TAU
        ln.add(cyl(0.006, 0.006, 0.13, 6), ch(LAN, T(math.sin(a) * 0.058, -0.19, math.cos(a) * 0.058)), iron)
        ln.add(sphere(6, 4), ch(LAN, T(math.sin(a) * 0.066, -0.13, math.cos(a) * 0.066), S(0.012)), iron)
    ln.add(cyl(0.05, 0.05, 0.12, 18, False), ch(LAN, T(0, -0.19, 0)), glass)
    ln.add(sphere(12, 10), ch(LAN, T(0, -0.19, 0), S(0.028, 0.044, 0.028)), flame)
    ln.add(cyl(0.077, 0.06, 0.024, 16), ch(LAN, T(0, -0.262, 0)), iron)
    ln.add(cyl(0.02, 0.0, 0.055, 10), ch(LAN, T(0, -0.3, 0)), iron)
    # head, hair and bow
    RXh, RYh, RZh = 0.33, 0.31, 0.32
    rr = rng(5)
    hd, hr, hb, bw = part("Head", "head"), part("Hair", "head"), part("HairBack", "hair_back"), part("Bow", "head")
    hd.add(sphere(44, 30), ch(HC, S(RXh, RYh, RZh)), face)
    for sd in (1, -1):
        hd.add(sphere(12, 10), ch(HC, T(0.318 * sd, -0.05, -0.02), S(0.035, 0.06, 0.03)), skin)
    hd.add(torus(0.016, 0.004, 14, 5), ch(HC, T(0.33, -0.108, -0.01), RZ(PI / 2)), silver)
    hd.add(sphere(8, 6), ch(HC, T(0.335, -0.125, -0.01), S(0.008)), red)
    cap = cull(sphere(56, 40), lambda x, y, z: not (z > 0.25 and y < 0.2 + 0.13 * abs(math.sin(math.atan2(x, z) * 9))) and not (y < -0.8))
    hr.add(cap, ch(HC, S(RXh * 1.07, RYh * 1.06, RZh * 1.07)), hair)
    for i in range(13):
        u = i / 12 * 2 - 1
        az0, az1 = u * 0.55, u * 0.66 - 0.1
        s0, p1, p2 = sc(RXh, RYh, RZh, az0 * 0.6, 1.05, 0.96), sc(RXh, RYh, RZh, az0, 0.74, 1.17), sc(RXh, RYh, RZh, az1, 0.42, 1.15)
        tip = sc(RXh, RYh, RZh, az1 + (rr() - 0.5) * 0.1, 0.09 + rr() * 0.13 - (0.06 if abs(u) < 0.25 else 0), 1.08)
        hlock(hr, bez(s0, p1, p2, tip, 12), 0.088, hair, HRED if i % 4 == 1 else None, ts=0.6, M=HC)
    for sd in (1, -1):
        for j in range(5):
            az = sd * (0.92 + j * 0.24)
            s0, p1, p2 = sc(RXh, RYh, RZh, az * 0.8, 0.85, 0.96), sc(RXh, RYh, RZh, az, 0.38, 1.2), sc(RXh, RYh, RZh, az + sd * 0.05, -0.35, 1.3)
            out = [math.sin(az), 0, math.cos(az)]
            tip = vadd(sc(RXh, RYh, RZh, az + sd * 0.14, -0.9 - j * 0.07, 1.42), vadd(vmul(out, 0.07), [0, 0.09, 0.02]))
            hlock(hr, wavy(bez(s0, p1, p2, tip, 16), 0.03, 3, [0, 0, 1]), 0.115, hair, HRED, ts=0.38, M=HC)
    for i in range(15):
        az = PI * 0.5 + i / 14 * PI
        s0, p1, p2 = sc(RXh, RYh, RZh, az, 0.82, 0.95), sc(RXh, RYh, RZh, az, 0.28, 1.24), sc(RXh, RYh, RZh, az, -0.5, 1.36)
        out = vnorm([math.sin(az), 0, math.cos(az)])
        tip = vadd(sc(RXh, RYh, RZh, az + (rr() - 0.5) * 0.18, -1.02 - rr() * 0.1, 1.44), vadd(vmul(out, 0.1), [0, 0.09, 0]))
        hlock(hb, wavy(bez(s0, p1, p2, tip, 16), 0.035, 2.5, [math.cos(az), 0, -math.sin(az)]), 0.13, hair, HRED if i % 2 == 0 else mixc(hair["c"], HRED, 0.6), ts=0.3, M=HC)
    hlock(hr, bez([0.0, 0.3, 0.03], [0.02, 0.43, 0.06], [0.07, 0.48, 0.12], [0.1, 0.42, 0.17], 10), 0.022, hair, None, flat=0.6, M=HC)
    bp = sc(RXh, RYh, RZh, 0.95, 0.78, 1.17)
    n = vnorm(bp)
    t1 = vnorm(vcross([0, 1, 0], n))
    t2 = vcross(n, t1)
    BF = ch(HC, [t1[0], t1[1], t1[2], 0, t2[0], t2[1], t2[2], 0, n[0], n[1], n[2], 0, bp[0], bp[1], bp[2], 1])
    BF2 = ch(BF, RZ(PI / 2 - 0.5))
    for sd in (1, -1):
        bw.add(sphere(18, 12), ch(BF2, T(0.118 * sd, 0.012, -0.01), RZ(-0.32 * sd), S(0.135, 0.088, 0.04)), bowB)
        bw.add(sphere(14, 10), ch(BF2, T(0.11 * sd, 0.012, 0.016), RZ(-0.32 * sd), S(0.082, 0.048, 0.02)), bowR)
        bw.add(torus(0.1, 0.007, 22, 5), ch(BF2, T(0.118 * sd, 0.012, 0.0), RX(PI / 2), S(1.3, 1, 0.85)), bowR)
    ld = [-t1[1], -t2[1], -n[1]]
    for sd in (1, -1):
        side = vmul(vnorm(vcross(ld, [0, 0, 1])), 0.05 * sd)
        bw.add(tube(bez([0, 0, 0.01], vadd(vmul(ld, 0.06), vmul(side, 0.6)), vadd(vmul(ld, 0.12), side), vadd(vmul(ld, 0.19), vmul(side, 1.4)), 8),
                    lambda t: 0.022 * (1 - t * 0.35), seg=6, flat=0.35, cap0=False), BF, bowR)
    bw.add(sphere(12, 10), ch(BF, S(0.052, 0.05, 0.045)), bowR)
    bones = std_bones(o)
    hc = pt(HC, [0, 0, 0])
    lan0 = pt(LAN, [0, 0, 0])
    bones += [("hair_back", tuple(hc), (hc[0], hc[1] + 0.25, hc[2]), "head"),
              ("coat", (0, hy + 0.34, -0.01), (0, hy + 0.08, -0.01), "spine"),
              ("lantern", tuple(lan0), (lan0[0], lan0[1] - 0.25, lan0[2]), "hand.R")]
    return dict(name="Rose", o=o, bones=bones, parts=parts, pose=rose_pose,
                face=dict(painter=paint_rose, S=RXh, bg="#f0cdbf", center=hc, img="Rose_Face"),
                lights=[("Rose_LanternLight", "lantern", pt(LAN, [0, -0.19, 0]), (1.0, 0.16, 0.2), 25.0, 0.05)],
                buddy=build_ghost(), buddy_off=(0.68, 0.25, 1.05))


def build_drone():
    shell = mat("Drone_Shell", "#1b1f26", rough=0.12, metal=0.4, coat=0.8)
    visor = mat("Drone_Visor", "#05070a", rough=0.05, coat=1.0)
    cy = mat("Drone_Glow", "#3ddcff", rough=0.3, emit=8.0)
    joint = mat("Drone_Joint", "#2b313a", rough=0.25, metal=0.5)
    m = MB()
    m.add(sphere(30, 22), S(0.15, 0.14, 0.145), shell)
    m.add(sphere(30, 22), ch(T(0, -0.005, 0.052), S(0.125, 0.097, 0.108)), visor)
    for sd in (1, -1):
        m.add(sphere(14, 10), ch(T(0.05 * sd, 0.005, 0.157), S(0.027, 0.034, 0.012)), cy)
        m.add(cyl(0.066, 0.0, 0.16, 16), ch(T(0.088 * sd, 0.15, -0.01), RZ(-0.42 * sd)), shell)
        m.add(cyl(0.034, 0.0, 0.09, 12), ch(T(0.092 * sd, 0.15, 0.03), RZ(-0.42 * sd)), cy)
        m.add(sphere(10, 8), ch(T(0.1 * sd, -0.045, 0.13), S(0.012, 0.008, 0.006)), cy)
        m.add(capsule(0.024, 0.05, 10, 4), ch(T(0.15 * sd, -0.075, 0), RZ(0.45 * sd)), joint)
        m.add(sphere(12, 8), ch(T(0.172 * sd, -0.12, 0.01), S(0.032)), shell)
        m.add(capsule(0.027, 0.04, 10, 4), T(0.055 * sd, -0.175, 0), joint)
        m.add(sphere(12, 8), ch(T(0.055 * sd, -0.22, 0.015), S(0.036, 0.026, 0.046)), shell)
    m.add(torus(0.148, 0.006, 36, 6), ch(T(0, -0.02, 0), RX(0.1)), cy)
    m.add(rbox(0.05, 0.012, 0.01, 0.005), T(0, -0.055, 0.159), cy)
    return dict(name="Drone", mb=m, face=None)


def build_ghost():
    wm = mat("Ghost_Body", "#f3f1fb", rough=0.35, sss=0.3, emit=0.6, kind="face", img="Ghost_Face")
    arms = mat("Ghost_Arms", "#f3f1fb", rough=0.35, sss=0.3, emit=0.6)
    m = MB()
    prof = [[0.128, -0.125], [0.124, -0.06], [0.119, 0.0], [0.11, 0.06], [0.09, 0.112], [0.055, 0.147], [0.0, 0.16]]
    m.add(lathe(prof, 36, 0, TAU, jag=lambda a: 0.028 * math.sin(a * 6) - 0.01), None, wm)
    for sd in (1, -1):
        m.add(sphere(12, 8), ch(T(0.125 * sd, -0.005, 0.03), RZ(0.6 * sd), S(0.048, 0.03, 0.03)), arms)
    return dict(name="Ghost", mb=m, face=dict(painter=paint_ghost, S=0.13, bg="#f3f1fb", center=(0, 0, 0), img="Ghost_Face"))


# =============================================================================
#  Blender layer
# =============================================================================
MATBL = {}
IMGBL = {}


def setin(node, names, val):
    for nm in names:
        s = node.inputs.get(nm)
        if s is not None:
            try:
                s.default_value = val
                return True
            except Exception:
                pass
    return False


def fresh_collection():
    old = bpy.data.collections.get(COLL)
    if old:
        for ob in list(old.all_objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.collections.remove(old)
    for store_name in ("meshes", "materials", "images", "armatures", "lights", "cameras", "actions"):
        store = getattr(bpy.data, store_name)
        for d in list(store):
            if d.name.startswith(PREFIX) and d.users == 0:
                store.remove(d)
    c = bpy.data.collections.new(COLL)
    bpy.context.scene.collection.children.link(c)
    return c


def bl_image(name, pixels):
    n = pixels.shape[0]
    img = bpy.data.images.new(PREFIX + name, n, n, alpha=False)
    rgba = np.ones((n, n, 4), np.float32)
    rgba[..., :3] = pixels[::-1]          # canvas rows go top-down, Blender bottom-up
    img.pixels.foreach_set(rgba.ravel())
    try:
        img.pack()
    except Exception as e:
        print("Note: could not pack image", name, e)
    return img


def bl_material(spec):
    m = bpy.data.materials.new(PREFIX + spec["name"])
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    N, Lk = nt.nodes, nt.links
    bsdf = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = N.new("ShaderNodeBsdfPrincipled")
        out = next((n for n in N if n.type == "OUTPUT_MATERIAL"), None) or N.new("ShaderNodeOutputMaterial")
        Lk.new(bsdf.outputs[0], out.inputs[0])
    col = tuple(spec["c"]) + (1.0,)
    setin(bsdf, ("Base Color",), col)
    setin(bsdf, ("Roughness",), spec["rough"])
    setin(bsdf, ("Metallic",), spec["metal"])
    setin(bsdf, ("Coat Weight", "Clearcoat"), spec["coat"])
    setin(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.06)
    if spec["sss"]:
        setin(bsdf, ("Subsurface Weight", "Subsurface"), spec["sss"])
        setin(bsdf, ("Subsurface Color",), col)
        setin(bsdf, ("Subsurface Scale",), 0.03)
        setin(bsdf, ("Subsurface Radius",), (0.06, 0.025, 0.015))
    if spec["emit"]:
        setin(bsdf, ("Emission Color", "Emission"), col)
        setin(bsdf, ("Emission Strength",), spec["emit"])
    if spec["alpha"] < 1.0:
        setin(bsdf, ("Alpha",), spec["alpha"])
        for attr, val in (("blend_method", "BLEND"), ("surface_render_method", "BLENDED")):
            try:
                setattr(m, attr, val)
            except Exception:
                pass
    try:
        m.diffuse_color = col
    except Exception:
        pass
    base_in = bsdf.inputs.get("Base Color")
    kind = spec.get("kind")
    if spec["vcol"]:
        vc = N.new("ShaderNodeVertexColor")
        vc.layer_name = "Col"
        vc.location = (-420, 260)
        Lk.new(vc.outputs["Color"], base_in)
    if kind == "face" and spec.get("img") in IMGBL:
        tx = N.new("ShaderNodeTexImage")
        tx.image = IMGBL[spec["img"]]
        tx.location = (-460, 260)
        Lk.new(tx.outputs["Color"], base_in)
    if kind == "tattoo":           # procedural ink sleeve (Blender renders only)
        tc = N.new("ShaderNodeTexCoord")
        wv = N.new("ShaderNodeTexWave")
        try:
            wv.wave_type = "BANDS"
        except Exception:
            pass
        for nm, v in (("Scale", 38.0), ("Distortion", 14.0), ("Detail", 4.0), ("Detail Scale", 1.5)):
            setin(wv, (nm,), v)
        rp = N.new("ShaderNodeValToRGB")
        cr = rp.color_ramp
        cr.interpolation = "CONSTANT"
        cr.elements[0].position, cr.elements[0].color = 0.0, col
        cr.elements[1].position, cr.elements[1].color = 0.4, (0.012, 0.014, 0.02, 1.0)
        e = cr.elements.new(0.6)
        e.color = col
        tc.location, wv.location, rp.location = (-900, 200), (-700, 200), (-460, 200)
        Lk.new(tc.outputs["Object"], wv.inputs["Vector"])
        Lk.new(wv.outputs["Fac"], rp.inputs["Fac"])
        Lk.new(rp.outputs["Color"], base_in)
    if kind == "fishnet":          # procedural fishnet stockings (Blender renders only)
        tc = N.new("ShaderNodeTexCoord")
        mx = N.new("ShaderNodeMath")
        mx.operation = "MAXIMUM"
        for i, ang in enumerate((PI / 4, -PI / 4)):
            mp = N.new("ShaderNodeMapping")
            setin(mp, ("Rotation",), (0.0, ang, 0.0))
            wv = N.new("ShaderNodeTexWave")
            try:
                wv.wave_type = "BANDS"
                wv.bands_direction = "X"
            except Exception:
                pass
            setin(wv, ("Scale",), 85.0)
            setin(wv, ("Distortion",), 0.0)
            mp.location, wv.location = (-1100, 300 - 220 * i), (-880, 300 - 220 * i)
            Lk.new(tc.outputs["Object"], mp.inputs["Vector"])
            Lk.new(mp.outputs["Vector"], wv.inputs["Vector"])
            Lk.new(wv.outputs["Fac"], mx.inputs[i])
        rp = N.new("ShaderNodeValToRGB")
        cr = rp.color_ramp
        cr.interpolation = "CONSTANT"
        cr.elements[0].position, cr.elements[0].color = 0.0, col
        cr.elements[1].position, cr.elements[1].color = 0.86, (0.01, 0.008, 0.012, 1.0)
        tc.location, mx.location, rp.location = (-1300, 200), (-660, 200), (-460, 200)
        Lk.new(mx.outputs[0], rp.inputs["Fac"])
        Lk.new(rp.outputs["Color"], base_in)
    return m


def bl_object(name, mb, coll, loc, uvfn=None, smooth=True):
    P, C, tris, mats = mb.compact()
    me = bpy.data.meshes.new(PREFIX + name)
    me.from_pydata([B(p) for p in P], [], tris)
    me.update()
    for mn in mb.mats:
        me.materials.append(MATBL[mn])
    me.polygons.foreach_set("material_index", mats)
    me.polygons.foreach_set("use_smooth", [True] * len(tris))
    if any(MATSPEC[mn]["vcol"] for mn in mb.mats):
        flat = []
        for c in C:
            flat += (c[0], c[1], c[2], 1.0)
        try:
            at = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
            at.data.foreach_set("color", flat)
        except AttributeError:     # very old Blender: per-corner vertex colors
            vc = me.vertex_colors.new(name="Col")
            lc = []
            for t in tris:
                for v in t:
                    lc += (C[v][0], C[v][1], C[v][2], 1.0)
            vc.data.foreach_set("color", lc)
    if uvfn:
        uvl = me.uv_layers.new(name="UVMap")
        uv = []
        for t in tris:
            for v in t:
                uv += uvfn(P[v])
        uvl.data.foreach_set("uv", uv)
    me.update()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.location = loc
    if smooth and (SMOOTH_VIEWPORT or SMOOTH_RENDER):
        md = ob.modifiers.new("Smooth", "SUBSURF")
        md.levels = SMOOTH_VIEWPORT
        md.render_levels = SMOOTH_RENDER
    return ob


def bl_rig(name, bones, coll, loc):
    ad = bpy.data.armatures.new(PREFIX + name + "_Rig")
    rig = bpy.data.objects.new(name + "_Rig", ad)
    coll.objects.link(rig)
    rig.location = loc
    rig.show_in_front = True
    for o in list(bpy.context.selected_objects):
        try:
            o.select_set(False)
        except Exception:
            pass
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, head, tail, parent in bones:
        eb = ad.edit_bones.new(bname)
        eb.head = B(head)
        eb.tail = B(tail)
        eb.roll = 0.0
        if parent:
            eb.parent = ad.edit_bones[parent]
            eb.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()
    return rig


def parent_to_bone(ob, rig, bone):
    """bone-parent ob to rig while keeping its current world placement"""
    b = rig.data.bones[bone]
    M = Matrix.Translation(rig.location) @ Matrix.Translation(b.tail_local) @ b.matrix_local.to_3x3().to_4x4()
    ob.parent = rig
    ob.parent_type = "BONE"
    ob.parent_bone = bone
    ob.matrix_parent_inverse = M.inverted()


def bl_animate(rig, frames, name):
    prev = {}
    for frame, rots, locs in frames:
        for bn, (rx, ry, rz) in rots.items():
            pb = rig.pose.bones.get(bn)
            if pb is None:
                continue
            Rr = rig.data.bones[bn].matrix_local.to_3x3()
            Rw = Matrix.Rotation(ry, 3, "Z") @ Matrix.Rotation(rx, 3, "X") @ Matrix.Rotation(-rz, 3, "Y")
            q = (Rr.inverted() @ Rw @ Rr).to_quaternion()
            if bn in prev and float(q.dot(prev[bn])) < 0:
                q.negate()
            prev[bn] = q.copy()
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = q
            pb.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=bn)
        for bn, d in locs.items():
            pb = rig.pose.bones.get(bn)
            if pb is None:
                continue
            Rr = rig.data.bones[bn].matrix_local.to_3x3()
            pb.location = Rr.inverted() @ Vector(B(d))
            pb.keyframe_insert(data_path="location", frame=frame, group=bn)
    ad = rig.animation_data
    if ad and ad.action:
        ad.action.name = PREFIX + name + "_Anim"


def bl_point_light(name, coll, pos, color, watts, radius, loc):
    ld = bpy.data.lights.new(PREFIX + name, "POINT")
    ld.energy = watts
    ld.color = color
    ld.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, ld)
    coll.objects.link(ob)
    p = B(pos)
    ob.location = (loc[0] + p[0], loc[1] + p[1], loc[2] + p[2])
    return ob


def hover(ob, base, amp, phase):
    for f in range(1, 112, 6):
        t = (f - 1) / 48.0
        ob.location = (base[0], base[1], base[2] + amp * math.sin(TAU * t + phase))
        ob.rotation_euler = (0.0, 0.0, 0.12 * math.sin(TAU * t * 0.5 + phase))
        ob.keyframe_insert(data_path="location", frame=f)
        ob.keyframe_insert(data_path="rotation_euler", frame=f)


def realize(C, coll, loc):
    name = C["name"]
    faces = [C["face"]] + ([C["buddy"]["face"]] if C["buddy"]["face"] else [])
    for fc in faces:
        IMGBL[fc["img"]] = bl_image(fc["img"], paint_face(fc["painter"], fc["S"], fc["bg"]))
    used = set()
    for _, (_, mb) in C["parts"].items():
        used.update(mb.mats)
    used.update(C["buddy"]["mb"].mats)
    for mn in used:
        if mn not in MATBL:
            MATBL[mn] = bl_material(MATSPEC[mn])
    rig = bl_rig(name, C["bones"], coll, loc)
    uv_head = planar_uv(C["face"]["center"], C["face"]["S"])
    for pname, (bone, mb) in C["parts"].items():
        ob = bl_object(name + "_" + pname, mb, coll, loc, uv_head if pname == "Head" else None)
        parent_to_bone(ob, rig, bone)
    for lname, bone, pos, color, watts, radius in C["lights"]:
        parent_to_bone(bl_point_light(lname, coll, pos, color, watts, radius, loc), rig, bone)
    bl_animate(rig, anim_frames(C), name)
    bd = C["buddy"]
    fuv = planar_uv(bd["face"]["center"], bd["face"]["S"]) if bd["face"] else None
    off = C["buddy_off"]
    base = (loc[0] + off[0], loc[1] + off[1], loc[2] + off[2])
    bob = bl_object(bd["name"], bd["mb"], coll, base, fuv)
    hover(bob, base, 0.06, 0.0 if name == "Maddox" else 1.7)
    return rig


def aim(ob, target):
    d = Vector(target) - Vector(ob.location)
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def studio(coll):
    scn = bpy.context.scene
    floor_spec = mat("Studio_Floor", "#16141b", rough=0.32, coat=0.2)
    MATBL["Studio_Floor"] = bl_material(floor_spec)
    fm = MB()
    g = G()
    g["p"] += [0, 0, 0]
    g["uv"] += [0.5, 0.5]
    for i in range(65):
        a = i / 64 * TAU
        g["p"] += [math.sin(a) * 7, 0, math.cos(a) * 7]
        g["uv"] += [0, 0]
    for i in range(64):
        g["i"] += [0, i + 1, i + 2]
    fm.add(g, None, floor_spec)
    bl_object("Studio_Floor", fm, coll, (0, 0, 0), smooth=False)

    def area(name, loc, energy, size, color):
        ld = bpy.data.lights.new(PREFIX + name, "AREA")
        ld.energy, ld.size, ld.color = energy, size, color
        ob = bpy.data.objects.new(name, ld)
        coll.objects.link(ob)
        ob.location = loc
        aim(ob, (0, 0, 0.7))
    area("Key_Light", (-2.3, -2.7, 3.1), 320.0, 2.2, (1.0, 0.95, 0.9))
    area("Fill_Light", (2.8, -2.2, 1.5), 90.0, 2.6, (0.7, 0.8, 1.0))
    area("Rim_Light", (0.6, 2.9, 2.7), 260.0, 1.6, (0.55, 0.62, 1.0))
    cd = bpy.data.cameras.new(PREFIX + "Camera")
    cd.lens = 50
    cam = bpy.data.objects.new("MR_Camera", cd)
    coll.objects.link(cam)
    cam.location = (0.0, -4.9, 1.3)
    aim(cam, (0.0, 0.0, 0.72))
    scn.camera = cam
    w = scn.world or bpy.data.worlds.new("World")
    scn.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    try:
        bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
        bg.inputs[0].default_value = (0.01, 0.01, 0.016, 1.0)
        bg.inputs[1].default_value = 1.0
    except Exception:
        pass
    for eng in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scn.render.engine = eng
            break
        except Exception:
            pass
    for vt in ("AgX", "Filmic"):
        try:
            scn.view_settings.view_transform = vt
            break
        except Exception:
            pass
    scn.render.resolution_x, scn.render.resolution_y = 1920, 1080


def main():
    if not IN_BLENDER:
        raise SystemExit("Run this script inside Blender (Scripting tab > Run Script).")
    t0 = time.time()
    ob = bpy.context.object
    if ob is not None and ob.mode != "OBJECT":
        try:
            bpy.ops.object.mode_set(mode="OBJECT")
        except Exception:
            pass
    MATSPEC.clear()
    MATBL.clear()
    IMGBL.clear()
    coll = fresh_collection()
    chars = []
    if "maddox" in BUILD:
        chars.append(build_maddox())
    if "rose" in BUILD:
        chars.append(build_rose())
    xs = [-0.62, 0.62] if len(chars) == 2 else [0.0]
    for C, x in zip(chars, xs):
        realize(C, coll, (x, 0.0, 0.0))
    if ADD_STUDIO:
        studio(coll)
    scn = bpy.context.scene
    scn.render.fps = 24
    scn.frame_start, scn.frame_end = 1, 110
    for m in list(scn.timeline_markers):
        if m.name in ("Idle", "Run", "Attack"):
            scn.timeline_markers.remove(m)
    for label, f in (("Idle", 1), ("Run", 60), ("Attack", 90)):
        scn.timeline_markers.new(label, frame=f)
    scn.frame_set(1)
    try:
        for area_ in bpy.context.screen.areas:
            if area_.type == "VIEW_3D":
                area_.spaces[0].shading.type = "MATERIAL"
    except Exception:
        pass
    print("Maddox & Rose built in %.1f s" % (time.time() - t0))


if __name__ == "__main__":
    main()
