# =============================================================================
#  MADDOX & ROSE  -  export for Godot  (script 2 of 2)
# -----------------------------------------------------------------------------
#  Run this after script 1, and again after any changes you make in Blender.
#  Save your .blend file first: maddox.glb and rose.glb are written next to it
#  (if the file isn't saved yet, they go to your home folder).
#
#  IN GODOT 4
#    - Drag maddox.glb and rose.glb into the FileSystem panel, then drag one
#      into a scene. Each comes with its skeleton, companion and animations.
#    - All animations are one clip: Idle = frames 1-48, Run = 60-76,
#      Attack = 90-110. To split them: double-click the .glb, select the
#      AnimationPlayer's animation, and add "Slices" with those frame ranges.
#    - If the hair looks flat grey, open the hair material and turn on
#      Vertex Color > Use As Albedo.
#    - Tattoo and fishnet patterns are Blender-only shader effects; in Godot
#      those parts come through as plain skin until they are baked to textures.
# =============================================================================
import os

import bpy

EXPORT_SMOOTH = 0   # 0 = lightest (best for phones), 1 = smoother but 4x the triangles


def export():
    ob = bpy.context.object
    if ob is not None and ob.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    folder = bpy.path.abspath("//") if bpy.data.filepath else os.path.expanduser("~")
    saved = []
    for o in bpy.data.objects:
        for md in o.modifiers:
            if md.type == "SUBSURF" and md.name == "Smooth":
                saved.append((md, md.levels))
                md.levels = EXPORT_SMOOTH
    written = []
    try:
        for cname, buddy in (("Maddox", "Drone"), ("Rose", "Ghost")):
            rig = bpy.data.objects.get(cname + "_Rig")
            if rig is None:
                continue
            for o in list(bpy.context.selected_objects):
                o.select_set(False)
            objs = [rig] + [o for o in rig.children if o.type == "MESH"]
            b = bpy.data.objects.get(buddy)
            if b is not None:
                objs.append(b)
            for o in objs:
                o.select_set(True)
            bpy.context.view_layer.objects.active = rig
            path = os.path.join(folder, cname.lower() + ".glb")
            bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True)
            written.append(path)
    finally:
        for md, lv in saved:
            md.levels = lv
    if written:
        print("Exported:\n  " + "\n  ".join(written))
    else:
        print("Nothing exported: run script 1 (1_build_maddox_rose.py) first.")


export()
