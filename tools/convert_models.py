"""Convert the Maddox & Rose character GLBs into compact files for the web game.

    python3 convert_models.py <maddox.glb> <rose.glb> <out_dir>

What it does (the source GLBs are never modified):
  - keeps the bone hierarchy (rest pose + rig-space rest rotations) so the game can
    pose the bones live with the same maths the Blender script used for keyframes
  - merges each part's primitives that share textures into one draw, with the
    per-material values (base colour, metal, roughness, emission, skin flag) baked
    into the vertices
  - quantizes geometry (int16 positions, octahedral normals, uint16 UVs)
  - resizes and recompresses textures for phones; drops flat normal maps
  - records attachment points (Maddox's tablet screen, Rose's lantern flame)
Output: <who>.json (rig, parts, draws, geometry as base64) and <who>/NN-name.jpg|png textures,
all plain web formats so the files can be served and reviewed like any page asset.
"""
import base64
import hashlib
import re
import io
import json
import math
import os
import struct
import sys

import numpy as np
from PIL import Image

ALB_BIG = ("Head", "Hair", "HairBack", "Beard", "Body", "Coat")  # albedo atlases kept at 1024
ALB_SIZE_BIG, ALB_SIZE, NRM_SIZE = 1024, 512, 512


# ------------------------------------------------------------------ glTF reading
def load_glb(path):
    b = open(path, "rb").read()
    off, js, bn = 12, None, None
    while off < len(b):
        cl, ct = struct.unpack_from("<II", b, off)
        off += 8
        if ct == 0x4E4F534A:
            js = json.loads(b[off:off + cl])
        elif ct == 0x004E4942:
            bn = b[off:off + cl]
        off += cl
    return js, bn


CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8, 5122: np.int16, 5120: np.int8}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def accessor(g, bn, i):
    a = g["accessors"][i]
    bv = g["bufferViews"][a["bufferView"]]
    dt = np.dtype(CT[a["componentType"]]).newbyteorder("<")
    n = NC[a["type"]]
    off = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = bv.get("byteStride", dt.itemsize * n)
    cnt = a["count"]
    raw = np.frombuffer(bn, dtype=np.uint8, count=stride * (cnt - 1) + dt.itemsize * n, offset=off)
    out = np.lib.stride_tricks.as_strided(raw, shape=(cnt, dt.itemsize * n), strides=(stride, 1)).copy()
    out = out.view(dt).reshape(cnt, n).astype(np.float64)
    if a.get("normalized"):
        mx = float(np.iinfo(CT[a["componentType"]]).max)
        out = out / mx if a["componentType"] in (5121, 5123, 5125) else np.maximum(out / mx, -1.0)
    return out


def image_bytes(g, bn, i):
    bv = g["bufferViews"][g["images"][i]["bufferView"]]
    o = bv.get("byteOffset", 0)
    return bn[o:o + bv["byteLength"]]


# ------------------------------------------------------------------ maths
def qmat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def matq(m):
    t = np.trace(m)
    if t > 0:
        s = math.sqrt(t + 1) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = math.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        q = [s / 4, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    elif m[1, 1] > m[2, 2]:
        s = math.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        q = [(m[0, 1] + m[1, 0]) / s, s / 4, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    else:
        s = math.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, s / 4, (m[1, 0] - m[0, 1]) / s]
    q = np.array(q)
    return q / np.linalg.norm(q)


def trs(n):
    M = np.eye(4)
    M[:3, :3] = qmat(n.get("rotation", [0, 0, 0, 1])) @ np.diag(n.get("scale", [1, 1, 1]))
    M[:3, 3] = n.get("translation", [0, 0, 0])
    return M


def srgb_u8(c):
    c = np.clip(np.asarray(c, dtype=np.float64), 0, 1)
    s = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)
    return np.round(s * 255).astype(np.uint8)


def oct_encode(n):
    n = n / np.maximum(np.abs(n).sum(axis=1, keepdims=True), 1e-12)
    x, y, z = n[:, 0].copy(), n[:, 1].copy(), n[:, 2]
    sx, sy = np.where(x >= 0, 1.0, -1.0), np.where(y >= 0, 1.0, -1.0)
    neg = z < 0
    x2, y2 = (1 - np.abs(y)) * sx, (1 - np.abs(x)) * sy
    x[neg], y[neg] = x2[neg], y2[neg]
    return np.round(np.clip(np.stack([x, y], 1), -1, 1) * 32767).astype(np.int16)


# ------------------------------------------------------------------ conversion
def convert(path, who, out_dir, log):
    g, bn = load_glb(path)
    nodes = g["nodes"]
    parent = {}
    for i, n in enumerate(nodes):
        for c in n.get("children", []):
            parent[c] = i
    rig_i = next(i for i, n in enumerate(nodes) if n.get("name", "").endswith("_Rig"))
    rig_scale = nodes[rig_i].get("scale", [1, 1, 1])
    joints = g["skins"][0]["joints"]
    jset = set(joints)

    def depth(i):
        d = 0
        while i in parent and parent[i] in jset:
            i = parent[i]
            d += 1
        return d

    order = sorted(joints, key=depth)
    bidx = {j: k for k, j in enumerate(order)}
    world = {}
    bones = []
    for j in order:
        n = nodes[j]
        p = parent.get(j)
        pb = bidx.get(p, -1) if p in jset else -1
        world[j] = (world[p] if pb >= 0 else np.eye(4)) @ trs(n)
        W = world[j][:3, :3] / np.linalg.norm(world[j][:3, :3], axis=0)
        bones.append({"name": n["name"], "parent": pb,
                      "t": [round(v, 7) for v in n.get("translation", [0, 0, 0])],
                      "q": [round(v, 8) for v in n.get("rotation", [0, 0, 0, 1])],
                      "s": [round(v, 7) for v in n.get("scale", [1, 1, 1])],
                      "W": [round(v, 8) for v in matq(W)],
                      "head": [round(v, 5) for v in world[j][:3, 3]]})

    # parts: meshes hanging off bones, plus the companion (a top-level mesh node)
    parts = []
    for j in order:
        for c in nodes[j].get("children", []):
            if "mesh" in nodes[c]:
                parts.append({"name": nodes[c]["name"], "bone": bidx[j], "node": c, "local": trs(nodes[c])})
    scene_roots = g["scenes"][g.get("scene", 0)]["nodes"]
    buddy = next(i for i in scene_roots if "mesh" in nodes[i])
    parts.append({"name": nodes[buddy]["name"], "bone": -1, "node": buddy, "local": np.eye(4), "buddy": True})

    mats, tex, imgs = g["materials"], g["textures"], g["images"]
    hashes = [hashlib.md5(image_bytes(g, bn, i)).hexdigest() for i in range(len(imgs))]
    img_use = {}          # image index -> role ('alb'|'nrm') and owner part names
    blob = bytearray()

    def put(arr):
        while len(blob) % 4:
            blob.append(0)
        off = len(blob)
        blob.extend(arr.tobytes())
        return off

    def tex_src(t):
        return tex[t["index"]]["source"] if t else None

    draws, attach = [], {}
    tot_v = tot_t = 0
    for pi, part in enumerate(parts):
        mesh = g["meshes"][nodes[part["node"]]["mesh"]]
        groups = {}
        for prim in mesh["primitives"]:
            m = mats[prim["material"]]
            pbr = m.get("pbrMetallicRoughness", {})
            alb = tex_src(pbr.get("baseColorTexture"))
            nrm = tex_src(m.get("normalTexture"))
            etex = tex_src(m.get("emissiveTexture"))
            blend = m.get("alphaMode") == "BLEND"
            if blend and etex is not None and alb is not None and etex != alb:
                alb = etex   # Maddox's holo screen: the PNG base is the same picture as the JPEG emissive
            key = (alb, nrm, blend)
            P = accessor(g, bn, prim["attributes"]["POSITION"])
            N = accessor(g, bn, prim["attributes"]["NORMAL"])
            UV = accessor(g, bn, prim["attributes"]["TEXCOORD_0"]) if "TEXCOORD_0" in prim["attributes"] else np.zeros((len(P), 2))
            I = accessor(g, bn, prim["indices"])[:, 0].astype(np.int64) if "indices" in prim else np.arange(len(P))
            bc = pbr.get("baseColorFactor", [1, 1, 1, 1])
            metal = pbr.get("metallicFactor", 1.0)
            rough = pbr.get("roughnessFactor", 1.0)
            ef = np.array(m.get("emissiveFactor", [0, 0, 0]), dtype=np.float64)
            es = m.get("extensions", {}).get("KHR_materials_emissive_strength", {}).get("emissiveStrength", 1.0)
            e = ef * es
            if e.max() <= 0:
                emis = 0.0
            elif etex is not None:
                emis = float(e.max())                       # emission = albedo texture x strength
            else:
                b3 = np.array(bc[:3])
                emis = float(np.dot(e, b3) / max(np.dot(b3, b3), 1e-6))  # best fit: emission ~ base colour x k
            name = m.get("name", "")
            sss = 0.75 if any(k in name for k in ("Skin", "Face", "EarInner")) else 0.0
            col = np.concatenate([srgb_u8(bc[:3]), [int(round(np.clip(bc[3], 0, 1) * 255))]]).astype(np.uint8)
            mt = np.array([metal, rough, min(emis / 16.0, 1.0), sss]) * 255
            mt = np.round(np.clip(mt, 0, 255)).astype(np.uint8)
            grp = groups.setdefault(key, {"P": [], "N": [], "UV": [], "C": [], "M": [], "I": [], "n": 0, "nscale": None, "names": []})
            grp["I"].append(I + grp["n"])
            grp["n"] += len(P)
            grp["P"].append(P); grp["N"].append(N); grp["UV"].append(UV)
            grp["C"].append(np.tile(col, (len(P), 1))); grp["M"].append(np.tile(mt, (len(P), 1)))
            grp["names"].append(name)
            if nrm is not None:
                grp["nscale"] = m["normalTexture"].get("scale", 1.0)
            if alb is not None:
                img_use.setdefault(alb, {"role": "alb", "parts": set(), "alpha": blend and imgs[alb].get("mimeType") == "image/png"})["parts"].add(part["name"])
            if nrm is not None:
                img_use.setdefault(nrm, {"role": "nrm", "parts": set()})["parts"].add(part["name"])
            # attachment points, in bone space
            if part["bone"] >= 0 and any(k in name for k in ("Holo", "Flame")):
                cen = (part["local"] @ np.append(P.mean(axis=0), 1.0))[:3]
                attach["tablet" if "Holo" in name else "flame"] = {"bone": part["bone"], "p": [round(v, 5) for v in cen]}
        for (alb, nrm, blend), grp in groups.items():
            P, N, UV = np.concatenate(grp["P"]), np.concatenate(grp["N"]), np.concatenate(grp["UV"])
            C, M, I = np.concatenate(grp["C"]), np.concatenate(grp["M"]), np.concatenate(grp["I"])
            nv = len(P)
            assert nv < 65536, (part["name"], nv)
            lo, hi = P.min(axis=0), P.max(axis=0)
            c, h = (lo + hi) / 2, np.maximum((hi - lo) / 2, 1e-6)
            qp = np.round((P - c) / h * 32767).clip(-32767, 32767).astype(np.int16)
            ulo, uhi = UV.min(axis=0), UV.max(axis=0)
            us = np.maximum(uhi - ulo, 1e-6)
            qu = np.round((UV - ulo) / us * 65535).clip(0, 65535).astype(np.uint16)
            qn = oct_encode(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12))
            V = np.zeros(nv, dtype=[("p", "<i2", 4), ("n", "<i2", 2), ("uv", "<u2", 2), ("c", "u1", 4), ("m", "u1", 4)])
            V["p"][:, :3] = qp
            V["n"] = qn
            V["uv"] = qu
            V["c"] = C
            V["m"] = M
            voff = put(V)
            ioff = put(I.astype("<u2"))
            draws.append({"part": pi, "vo": voff, "nv": nv, "io": ioff, "ni": int(len(I)),
                          "qc": [round(v, 6) for v in c], "qs": [round(v, 6) for v in h],
                          "uq": [round(us[0], 6), round(us[1], 6), round(ulo[0], 6), round(ulo[1], 6)],
                          "alb": alb, "nrm": nrm, "ns": round(grp["nscale"] or 1.0, 4), "blend": int(blend),
                          "mats": sorted(set(grp["names"]))})
            tot_v += nv
            tot_t += len(I) // 3

    # textures: resize + recompress; flat normal maps are dropped
    tex_out, remap = [], {}
    os.makedirs(os.path.join(out_dir, who), exist_ok=True)
    for f in os.listdir(os.path.join(out_dir, who)):
        os.remove(os.path.join(out_dir, who, f))
    for i, use in sorted(img_use.items()):
        im = Image.open(io.BytesIO(image_bytes(g, bn, i)))
        im.load()
        if use["role"] == "nrm":
            a = np.asarray(im.convert("RGB"), dtype=np.float32)
            if np.abs(a - np.array([128, 128, 255])).max() < 6 or a.std(axis=(0, 1)).max() < 1.5:
                remap[i] = -1
                log(f"    drop flat normal map {imgs[i].get('name')}")
                continue
        big = any(p.split("_", 1)[-1].split(".")[0] in ALB_BIG for p in use["parts"])
        size = NRM_SIZE if use["role"] == "nrm" else (ALB_SIZE_BIG if big else ALB_SIZE)
        if use.get("alpha"):
            size = min(size, im.size[0])
        size = min(size, im.size[0])
        im2 = im.convert("RGBA" if use.get("alpha") or im.mode == "RGBA" else "RGB")
        if im2.size[0] != size:
            im2 = im2.resize((size, size), Image.LANCZOS)
        buf = io.BytesIO()
        if im2.mode == "RGBA":
            im2.save(buf, "PNG", optimize=True)
            mime = "image/png"
        elif use["role"] == "nrm":
            im2.save(buf, "JPEG", quality=92, subsampling=0, optimize=True)
            mime = "image/jpeg"
        else:
            im2.save(buf, "JPEG", quality=87, subsampling=2, optimize=True)
            mime = "image/jpeg"
        data = buf.getvalue()
        remap[i] = len(tex_out)
        slug = re.sub(r"[^a-z0-9]+", "-", imgs[i].get("name", "tex").lower().replace("v3_", "").replace("v4_", "")).strip("-")
        role = "albedo" if use["role"] == "alb" else "normal"
        slug = re.sub(r"-(nrm|alb)$", "", slug)
        if role not in slug:
            slug += "-" + role
        fn = f"{who}/{len(tex_out):02d}-{slug}.{'png' if mime == 'image/png' else 'jpg'}"
        open(os.path.join(out_dir, fn), "wb").write(data)
        tex_out.append({"name": imgs[i].get("name", ""), "kind": "srgb" if use["role"] == "alb" else "linear",
                        "mime": mime, "w": size, "h": size, "f": fn, "n": len(data)})
    for d in draws:
        d["alb"] = remap.get(d["alb"], -1) if d["alb"] is not None else -1
        d["nrm"] = remap.get(d["nrm"], -1) if d["nrm"] is not None else -1

    out_parts = [{"name": p["name"], "bone": p["bone"], "m": [round(v, 7) for v in p["local"].T.reshape(-1)],
                  **({"buddy": 1} if p.get("buddy") else {})} for p in parts]
    head = {"v": 2, "who": who, "rigScale": rig_scale, "bones": bones, "parts": out_parts, "draws": draws,
            "tex": tex_out, "attach": attach, "src": os.path.basename(path),
            "geoBytes": len(blob), "geo": base64.b64encode(bytes(blob)).decode("ascii")}
    out = json.dumps(head, separators=(",", ":"), default=float).encode()
    open(os.path.join(out_dir, who + ".json"), "wb").write(out)
    texb = sum(t["n"] for t in tex_out)
    log(f"  {who}: {len(bones)} bones, {len(parts)} parts, {len(draws)} draws, {tot_v} verts, {tot_t} tris, "
        f"{len(tex_out)} texture files ({texb / 1e6:.2f} MB), {who}.json {len(out) / 1e6:.2f} MB, rig scale {rig_scale}")
    log(f"    attach {attach}")
    return head


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) != 3:
        sys.exit(__doc__)
    os.makedirs(a[2], exist_ok=True)
    for p in a[:2]:
        convert(p, "maddox" if "maddox" in os.path.basename(p).lower() else "rose", a[2], print)
