"""Prep a Tripo Studio VRM-rigged export for jamesdare.com's build_monarch_anime.py.
Blender -b -P vrm_to_tripo_prep.py -- in.glb out.glb out-basecolor.png [--tris=7500]
- renames VRoid J_Bip_* bones to Tripo auto-rig names (Head, L_Eye, Hip, Waist, Spine01/02, L_Thigh...)
- turns the character to face +X (what the build script assumes; it then turns it -90 deg about Z)
- drops the animation, decimates to --tris, writes the base colour at 2048 px for the build's texture arg
Refuses if any bone the build needs is missing after the rename."""
import bpy, sys, math

A = sys.argv[sys.argv.index('--') + 1:]
SRC, DST, TEX = A[0], A[1], A[2]
TRIS = int(next((a.split('=')[1] for a in A if a.startswith('--tris=')), 7500))
MAP = {'J_Bip_C_Hips': 'Hip', 'J_Bip_C_Spine': 'Waist', 'J_Bip_C_Chest': 'Spine01', 'J_Bip_C_UpperChest': 'Spine02',
       'J_Bip_C_Neck': 'NeckTwist01', 'J_Bip_C_Head': 'Head'}
for s in 'LR':
    MAP.update({f'J_Adj_{s}_FaceEye': f'{s}_Eye', f'J_Bip_{s}_Shoulder': f'{s}_Clavicle', f'J_Bip_{s}_UpperArm': f'{s}_Upperarm',
                f'J_Bip_{s}_LowerArm': f'{s}_Forearm', f'J_Bip_{s}_Hand': f'{s}_Hand', f'J_Bip_{s}_UpperLeg': f'{s}_Thigh',
                f'J_Bip_{s}_LowerLeg': f'{s}_Calf', f'J_Bip_{s}_Foot': f'{s}_Foot', f'J_Bip_{s}_ToeBase': f'{s}_ToeBase'})
    for vf, tf in (('Thumb', 'Thumb'), ('Index', 'Index'), ('Middle', 'Mid'), ('Ring', 'Ring'), ('Little', 'Pinky')):
        for i in (1, 2, 3):
            MAP[f'J_Bip_{s}_{vf}{i}'] = f'{s}_{tf}{i}'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
for o in list(bpy.data.objects):
    if o not in (arm, mesh) and o.type == 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)
if arm.animation_data:
    arm.animation_data_clear()
for a in list(bpy.data.actions):
    bpy.data.actions.remove(a)

for b in arm.data.bones:
    if b.name in MAP:
        b.name = MAP[b.name]          # Blender renames the matching vertex groups with the bone
need = ('Head', 'L_Eye', 'R_Eye', 'Hip', 'Waist', 'Spine01', 'Spine02', 'NeckTwist01', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf',
        'L_Foot', 'R_Foot', 'L_Upperarm', 'R_Upperarm', 'L_Forearm', 'R_Forearm', 'L_Hand', 'R_Hand')
missing = [n for n in need if n not in arm.data.bones]
if missing:
    raise SystemExit(f'vrm_to_tripo_prep: REFUSED, bones missing after rename: {missing}')

# facing: VRM looks down -Y in Blender; the build expects +X, so turn +90 deg about Z and apply
for o in (arm, mesh):
    o.select_set(True)
arm.rotation_mode = 'XYZ'
arm.rotation_euler.z += math.pi / 2
bpy.context.view_layer.objects.active = arm
bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
eyes = [(arm.matrix_world @ arm.data.bones[n].head_local) for n in ('L_Eye', 'R_Eye')]
head = arm.matrix_world @ arm.data.bones['Head'].head_local
fwd = (eyes[0] + eyes[1]) / 2 - head
print('vrm_to_tripo_prep: facing after turn', tuple(round(c, 3) for c in fwd))
if fwd.x <= 0:
    raise SystemExit('vrm_to_tripo_prep: REFUSED, character does not face +X after the turn')

# decimate before the armature modifier, then apply
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True); bpy.context.view_layer.objects.active = mesh
tris0 = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
dm = mesh.modifiers.new('decimate', 'DECIMATE'); dm.ratio = min(1.0, TRIS / tris0)
while mesh.modifiers[0] != dm:
    bpy.ops.object.modifier_move_up(modifier=dm.name)
bpy.ops.object.modifier_apply(modifier=dm.name)
tris1 = sum(len(p.vertices) - 2 for p in mesh.data.polygons)

# ---- weight repair for the seated pose (the lap shards and the hand spikes)
B = lambda n: arm.matrix_world @ arm.data.bones[n].head_local
zs = [(mesh.matrix_world @ v.co).z for v in mesh.data.vertices]
HGT = max(zs) - min(zs)
vg = {g.index: g.name for g in mesh.vertex_groups}
HAND = ('Hand', 'Thumb', 'Index', 'Mid', 'Ring', 'Pinky')
hands = {s: B(f'{s}_Hand') for s in 'LR'}
stripped = 0
for v in mesh.data.vertices:
    co = mesh.matrix_world @ v.co
    for g in list(v.groups):
        n = vg[g.group]
        if n[:2] in ('L_', 'R_') and any(k in n for k in HAND) and (co - hands[n[0]]).length > 0.16 * HGT:
            mesh.vertex_groups[n].remove([v.index]); stripped += 1
    if not v.groups:
        mesh.vertex_groups['Hip'].add([v.index], 1.0, 'REPLACE')
# smooth hip/thigh weights through the coat lap: centre band, knees to chest
knee_z = (B('L_Calf').z + B('R_Calf').z) / 2
chest_z = B('Spine01').z
half_w = abs(B('L_Thigh').y - B('R_Thigh').y) * 1.6; mid_y = (B('L_Thigh').y + B('R_Thigh').y) / 2  # after the +90 turn, sideways is Y
for v in mesh.data.vertices:
    co = mesh.matrix_world @ v.co
    v.select = knee_z < co.z < chest_z and abs(co.y - mid_y) < half_w
nsel = sum(v.select for v in mesh.data.vertices)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.6, repeat=6)
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
print(f'vrm_to_tripo_prep: stripped {stripped} far hand weights, smoothed {nsel} lap vertices')

# cut the connector triangles that become spikes once the arms reach the knees and the thighs fold:
# corners following an arm bone and a leg bone, or the left thigh and the right thigh
import bmesh
vg = {g.index: g.name for g in mesh.vertex_groups}
def chain(v):
    if not v.groups: return '-'
    n = vg[max(v.groups, key=lambda g: g.weight).group]
    if any(k in n for k in ('Clavicle', 'Upperarm', 'Forearm', 'Hand', 'Thumb', 'Index', 'Mid', 'Ring', 'Pinky')): return 'arm'
    if any(k in n for k in ('Thigh', 'Calf', 'Foot', 'Toe')): return n[0] + 'leg'
    return 'trunk'
ch = [chain(v) for v in mesh.data.vertices]
bm = bmesh.new(); bm.from_mesh(mesh.data)
cut = [f for f in bm.faces if (lambda s: ('arm' in s and ('Lleg' in s or 'Rleg' in s)) or ('Lleg' in s and 'Rleg' in s))({ch[v.index] for v in f.verts})]
bmesh.ops.delete(bm, geom=cut, context='FACES_ONLY'); bm.to_mesh(mesh.data); bm.free()
print(f'vrm_to_tripo_prep: cut {len(cut)} arm-leg / thigh-thigh connector triangles')

# base colour at 2048 for the build's texture argument and the material itself
nodes = mesh.data.materials[0].node_tree.nodes
img = next(n.image for n in nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for l in n.outputs[0].links))
for n in list(nodes):  # the site's toon shader reads only the base colour; normal and roughness maps would collide on export
    if n.type == 'TEX_IMAGE' and n.image is not img:
        nodes.remove(n)
if img.size[0] > 2048:
    img.scale(2048, 2048)
img.filepath_raw = TEX; img.file_format = 'PNG'; img.save()
bpy.ops.export_scene.gltf(filepath=DST, export_format='GLB', export_animations=False, export_yup=True)
print(f'vrm_to_tripo_prep: {tris0} -> {tris1} tris, {len(arm.data.bones)} bones -> {DST}')
