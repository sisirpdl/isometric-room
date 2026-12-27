"""Builds and renders two of the landscapes behind the room: himalaya and prairie.
The nepal, rushmore and chicago pictures were made in Blender on a Mac, with other scripts.

    pip install bpy numpy pillow
    python blender/landscapes.py <name> <out folder> [scale] [samples]

The pictures in src/lib/images/places were made with scale 0.8 and 40 samples, then
saved as WebP. <name>_near is how near each part is, white being closest.
"""
import sys, math, time
import bpy
import numpy as np
from mathutils import Matrix, Euler, Vector

NAME, OUT = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 48
W, H = int(2560 * SCALE), int(1440 * SCALE)
rng = np.random.default_rng(7)


# ---------- noise ----------
def perlin(x, y, seed=0):
    r = np.random.default_rng(seed)
    angle = r.random((256, 256)) * 2 * np.pi
    gx, gy = np.cos(angle), np.sin(angle)
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    xf, yf = x - xi, y - yi
    u, v = xf**3 * (xf * (xf * 6 - 15) + 10), yf**3 * (yf * (yf * 6 - 15) + 10)

    def corner(dx, dy):
        i, j = (xi + dx) & 255, (yi + dy) & 255
        return gx[i, j] * (xf - dx) + gy[i, j] * (yf - dy)

    a = corner(0, 0) * (1 - u) + corner(1, 0) * u
    b = corner(0, 1) * (1 - u) + corner(1, 1) * u
    return (a * (1 - v) + b * v) * 1.5


def fbm(x, y, octaves=5, seed=0):
    total, amp = 0, 0.5
    for o in range(octaves):
        total = total + amp * perlin(x, y, seed + o)
        x, y, amp = x * 2.03 + 11.3, y * 2.03 + 5.7, amp * 0.5
    return total


def ridged(x, y, octaves=8, seed=0):
    """Sharp crests, with detail gathering on the high ground, like real mountains."""
    total, amp, weight = 0, 0.5, 1
    for o in range(octaves):
        n = (1 - np.abs(perlin(x, y, seed + o))) ** 2
        n = n * weight
        weight = np.clip(n * 1.9, 0, 1)
        total = total + n * amp
        x, y, amp = x * 2.07 + 3.1, y * 2.07 + 7.9, amp * 0.5
    return total


# ---------- blender helpers ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def link(obj):
    scene.collection.objects.link(obj)
    return obj


def mesh(name, verts, faces, material=None, smooth=False):
    me = bpy.data.meshes.new(name)
    verts, faces = np.asarray(verts, dtype=np.float32), np.asarray(faces, dtype=np.int32)
    n = faces.shape[1]
    me.vertices.add(len(verts))
    me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set('vertex_index', faces.ravel())
    me.polygons.add(len(faces))
    me.polygons.foreach_set('loop_start', np.arange(0, faces.size, n, dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.full(len(faces), smooth))
    if material:
        me.materials.append(material)
    return link(bpy.data.objects.new(name, me))


def terrain(name, height, xr, yr, nx, ny, material, smooth=True):
    x, y = np.meshgrid(np.linspace(*xr, nx), np.linspace(*yr, ny))
    z = height(x, y)
    i = np.arange(nx * ny).reshape(ny, nx)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return mesh(name, np.stack([x, y, z], -1).reshape(-1, 3), faces, material, smooth)


BOX = np.array([[x, y, z] for z in (-0.5, 0.5) for y in (-0.5, 0.5) for x in (-0.5, 0.5)])
BOX_FACES = np.array([[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]])


def copies(name, shape, position, size, rotation, material):
    """Many copies of a small shape as one mesh. rotation is n x 3 euler angles."""
    verts, faces = shape
    n = len(position)
    size = np.broadcast_to(size, (n, 3))
    rx, ry, rz = np.asarray(rotation, dtype=float).T
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    rot = np.stack([
        np.stack([cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz], -1),
        np.stack([cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz], -1),
        np.stack([-sy, sx * cy, cx * cy], -1)], 1)
    out = np.einsum('nij,nvj->nvi', rot, verts[None] * size[:, None]) + position[:, None]
    f = faces[None] + (np.arange(n) * len(verts))[:, None, None]
    # triangles are stored as quads with a repeated corner, so split them out
    f = f.reshape(-1, 4)
    tri = f[:, 2] == f[:, 3]
    if tri.any():
        mesh(name + '_t', out.reshape(-1, 3), f[tri][:, :3], material)
        f = f[~tri]
    return mesh(name, out.reshape(-1, 3), f, material)


def rgb(hexa, strength=1):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) * strength for v in c] + [1]


def plain(name, color, rough=0.8, metal=0.0, glow=0.0, vary=0.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = rgb(color)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if glow:
        p.inputs['Emission Color'].default_value = rgb(color)
        p.inputs['Emission Strength'].default_value = glow
    if vary:
        geo = nt.nodes.new('ShaderNodeNewGeometry')
        hsv = nt.nodes.new('ShaderNodeHueSaturation')
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 1 - vary, 1 + vary
        nt.links.new(geo.outputs['Random Per Island'], mr.inputs['Value'])
        nt.links.new(mr.outputs[0], hsv.inputs['Value'])
        hsv.inputs['Color'].default_value = rgb(color)
        nt.links.new(hsv.outputs[0], p.inputs['Base Color'])
    return m


def camera(height, pitch, lens=32, y=0, shift=0.0):
    cam = bpy.data.cameras.new('camera')
    cam.lens, cam.clip_end, cam.shift_x = lens, 5000, shift
    obj = link(bpy.data.objects.new('camera', cam))
    obj.location = (0, y, height)
    obj.rotation_euler = (math.radians(90 + pitch), 0, 0)
    scene.camera = obj


def sun(azimuth, elevation, color, power, angle=1.5):
    """azimuth 0 shines away from the camera, 90 comes from the right, 180 is behind the peaks."""
    light = bpy.data.lights.new('sun', 'SUN')
    light.color, light.energy, light.angle = rgb(color)[:3], power, math.radians(angle)
    obj = link(bpy.data.objects.new('sun', light))
    a, e = math.radians(azimuth), math.radians(elevation)
    source = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    obj.rotation_euler = source.to_track_quat('Z', 'Y').to_euler()


def sky(stops, power=1.0):
    """A gradient from the horizon up. stops are (height 0 to 1, colour)."""
    world = bpy.data.worlds.new('sky')
    scene.world = world
    nt = world.node_tree
    bg = nt.nodes['Background']
    coord = nt.nodes.new('ShaderNodeTexCoord')
    split = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(coord.outputs['Generated'], split.inputs[0])
    nt.links.new(split.outputs['Z'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = power
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = stops[0][0], rgb(stops[0][1])
    el[1].position, el[1].color = stops[-1][0], rgb(stops[-1][1])
    for pos, c in stops[1:-1]:
        el.new(pos).color = rgb(c)


FOG = ('#8fb4dd', 60, 400, 0.8)  # colour, start, full, most
STARS = 0


def slope_mix(name, low, high, z0, z1, steep=(0.55, 0.8), rock_rough=0.95):
    """Snow (high) on flat and high ground, rock (low) on steep ground."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = rock_rough
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    n, pos = nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Normal'], n.inputs[0])
    nt.links.new(geo.outputs['Position'], pos.inputs[0])

    def ramp(out, a, b):
        r = nt.nodes.new('ShaderNodeMapRange')
        r.interpolation_type = 'SMOOTHSTEP'
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = a, b
        nt.links.new(out, r.inputs['Value'])
        return r.outputs[0]

    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 0.25
    noise.inputs['Detail'].default_value = 8
    nt.links.new(geo.outputs['Position'], noise.inputs['Vector'])
    add = nt.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = (z1 - z0) * 1.2
    nt.links.new(noise.outputs[0], add.inputs[0])
    nt.links.new(pos.outputs['Z'], add.inputs[2])
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    nt.links.new(ramp(n.outputs['Z'], *steep), mul.inputs[0])
    nt.links.new(ramp(add.outputs[0], z0 + (z1 - z0) * 0.6, z1 + (z1 - z0) * 0.6), mul.inputs[1])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(mul.outputs[0], mix.inputs[0])
    mix.inputs[6].default_value, mix.inputs[7].default_value = rgb(low), rgb(high)
    nt.links.new(mix.outputs[2], p.inputs['Base Color'])
    return m


def range_height(tall, seed, near=70, far=230, scale=0.013, base=0.0, valley=0.55):
    """Foothills in front, a wall of peaks behind, and lower ground in the middle of the frame."""
    def height(x, y):
        wx, wy = x + 14 * fbm(x * 0.02, y * 0.02, 3, 90), y + 14 * fbm(x * 0.02, y * 0.02, 3, 95)
        rise = np.clip((y - near) / (far - near), 0, 1)
        rise = rise * rise * (3 - 2 * rise)
        r = ridged(wx * scale, wy * scale, 9, seed)
        return base + (r - 0.35) * tall * (0.12 + 0.88 * rise) * (1 - valley * np.exp(-(x / 45.0) ** 2) * (1 - rise))
    return height


def scatter(height, xr, yr, count, seed=0, falloff=1.6):
    """Random spots on the ground that a camera can see, closer together near the camera."""
    r = np.random.default_rng(seed)
    y = yr[0] + (yr[1] - yr[0]) * r.random(count) ** falloff
    x = (r.random(count) * 2 - 1) * (y * 0.62 + 8)
    x = np.clip(x, *xr)
    return np.stack([x, y, height(x, y)], -1)


# ---------- the places ----------
def himalaya():
    global FOG
    camera(16, 5, 30, shift=0.15)
    sharp = range_height(150, 21, 60, 270, 0.0062, -12)

    def h(x, y):
        # Three tall summits stand above the rest of the wall
        z = sharp(x, y)
        for px, py, tall, wide in [(-128, 300, 62, 62), (28, 330, 78, 70), (190, 290, 52, 58)]:
            z = z + tall * np.exp(-(np.hypot(x - px, (y - py) * 0.9) / wide) ** 1.35) * (0.75 + 0.5 * ridged(x * 0.02, y * 0.02, 5, 31))
        return z
    snow = slope_mix('mountain', '#4a5468', '#f7faff', -14, 6, (0.24, 0.5))
    terrain('range', h, (-330, 440), (12, 520), 1700, 1150, snow)
    sun(64, 27, '#ffdcb4', 5.6, 0.8)
    sky([(0, '#cfe2f5'), (0.12, '#7fb0e2'), (0.5, '#2c62ae')], 0.85)
    FOG = ('#b9d3ee', 70, 560, 0.72)


def prairie():
    global FOG
    camera(5.5, 4, 30)

    def h(x, y):
        return fbm(x * 0.009, y * 0.012, 4, 5) * 13 * np.clip((y - 10) / 120, 0.1, 1) - 1

    m = plain('field', '#c98f35', 1)
    nt = m.node_tree
    geo, wave, noise = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeValToRGB')
    wave.inputs['Scale'].default_value, wave.inputs['Detail'].default_value = 0.05, 9
    nt.links.new(geo.outputs['Position'], wave.inputs['Vector'])
    nt.links.new(wave.outputs[0], noise.inputs[0])
    e = noise.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.36, rgb('#6e6a26'), 0.62, rgb('#e3a53d')
    nt.links.new(noise.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    terrain('field', h, (-420, 420), (4, 620), 900, 900, m)
    # Grass: thin blades, thickest near the camera
    blade = (np.array([[-0.5, 0, 0], [0.5, 0, 0], [0.32, 0.25, 0.55], [-0.32, 0.25, 0.55], [0.05, 0.8, 1.0], [-0.05, 0.8, 1.0]]), np.array([[0, 1, 2, 3], [3, 2, 4, 5]]))
    for k, (yr, n, wide, tall) in enumerate([((6, 24), 90000, 0.035, 0.95), ((24, 70), 130000, 0.08, 1.25), ((70, 190), 120000, 0.22, 1.7)]):
        p = scatter(h, (-400, 400), yr, n, 300 + k, 1.2)
        r = np.random.default_rng(k + 60)
        gust = fbm(p[:, 0] * 0.06, p[:, 1] * 0.06, 3, 8)
        size = np.c_[np.full(n, wide), np.full(n, tall * 0.6), tall * r.uniform(0.6, 1.2, n) * (1 + gust * 0.6)]
        rot = np.c_[np.zeros(n), np.zeros(n), -1.3 + r.normal(0, 0.45, n)]
        pick = r.random(n)
        for i, c in enumerate(['#e8b04a', '#c08a2e', '#8d8433']):
            mm = (pick * 3).astype(int) == i
            copies(f'grass{k}{i}', blade, p[mm], size[mm], rot[mm], plain(f'grass{k}{i}', c, 0.9, vary=0.2))
    white = plain('white', '#f5f1ea', 0.5)

    def turbine(x, y, tall, spin):
        z = float(h(np.array([x]), np.array([y]))[0])
        bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=tall * 0.022, radius2=tall * 0.012, depth=tall, location=(x, y, z + tall / 2))
        bpy.context.object.data.materials.append(white)
        for i in range(3):
            a = spin + i * 2 * math.pi / 3
            v = [(-0.016, -0.03, 0.02), (0.022, -0.03, 0.05), (0.030, -0.03, 0.16), (0.004, -0.03, 0.62), (-0.006, -0.03, 0.62), (-0.014, -0.03, 0.16)]
            o = mesh('blade', np.array(v) * tall, [[0, 1, 2, 3, 4, 5]], white)
            o.matrix_world = Matrix.Translation((x, y, z + tall)) @ Matrix.Rotation(a, 4, 'Y')
    for x, y, t, s in [(-62, 150, 58, 0.3), (-120, 235, 60, 1.1), (-30, 300, 62, 0.7), (128, 210, 60, 1.6), (176, 330, 60, 0.2), (-205, 340, 60, 0.9), (62, 380, 60, 1.3)]:
        turbine(x, y, t, s)
    # A red barn with two silos
    red, roof, steel = plain('barn', '#8e2a20', 0.9), plain('roof', '#4a4d55', 0.6), plain('steel', '#c9ced4', 0.35, 0.8)
    bx, by = -46, 100
    bz = float(h(np.array([bx]), np.array([by]))[0])
    copies('barn', (BOX, BOX_FACES), np.array([[bx, by, bz + 3]]), [13, 9, 7], np.zeros((1, 3)), red)
    v = np.array([[-7, -5.2, 6], [7, -5.2, 6], [7, -3, 9], [-7, -3, 9], [7, 0, 10.6], [-7, 0, 10.6], [7, 3, 9], [-7, 3, 9], [7, 5.2, 6], [-7, 5.2, 6]]) + [bx, by, bz]
    mesh('roof', v, [[0, 1, 2, 3], [3, 2, 4, 5], [5, 4, 6, 7], [7, 6, 8, 9]], roof)
    mesh('gable', v[[0, 3, 5, 7, 9]], [[0, 1, 2, 3, 4]], red)
    mesh('gable2', v[[1, 2, 4, 6, 8]], [[0, 1, 2, 3, 4]], red)
    for i, t in enumerate([13, 10]):
        bpy.ops.mesh.primitive_cylinder_add(radius=2.3, depth=t, location=(bx + 11 + i * 5.2, by + 1, bz + t / 2))
        bpy.context.object.data.materials.append(steel)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=2.3, location=(bx + 11 + i * 5.2, by + 1, bz + t))
        bpy.context.object.data.materials.append(steel)
    sun(122, 9, '#ffab5e', 5.5, 1.5)
    sky([(0, '#ffd49a'), (0.07, '#f5a765'), (0.2, '#b98a96'), (0.5, '#4a6da3')], 0.9)
    FOG = ('#f6b67c', 80, 620, 0.75)


started = time.time()
globals()[NAME]()
print('built', NAME, round(time.time() - started), 's')

# ---------- render ----------
scene.render.engine = 'CYCLES'
c = scene.cycles
c.samples, c.use_denoising, c.use_adaptive_sampling, c.adaptive_threshold = SAMPLES, True, True, 0.03
c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 4, 2, 2
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = W, H, 100
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.file_format = 'PNG'
scene.render.film_transparent = False
scene.render.filepath = f'{OUT}/{NAME}_color.png'
bpy.ops.render.render(write_still=True)

# distance from the camera, 0 to 1 for 0 to FAR, drawn as plain light
FAR = 700.0
m = bpy.data.materials.new('distance')
nt = m.node_tree
nt.nodes.clear()
cam, div, em, out = nt.nodes.new('ShaderNodeCameraData'), nt.nodes.new('ShaderNodeMath'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
div.operation = 'DIVIDE'
div.inputs[1].default_value = FAR
nt.links.new(cam.outputs['View Z Depth'], div.inputs[0])
nt.links.new(div.outputs[0], em.inputs['Color'])
nt.links.new(em.outputs[0], out.inputs['Surface'])
bpy.context.view_layer.material_override = m
white = bpy.data.worlds.new('far')
white.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1)
scene.world = white
c.samples, c.use_denoising, c.max_bounces = 4, False, 0
scene.view_settings.view_transform = 'Raw'
scene.view_settings.look = 'None'
scene.render.image_settings.color_depth = '16'
scene.render.image_settings.color_mode = 'BW'
scene.render.filepath = f'{OUT}/{NAME}_depth.png'
bpy.ops.render.render(write_still=True)

# ---------- air, stars and grain, added afterwards ----------
from PIL import Image
img = np.asarray(Image.open(f'{OUT}/{NAME}_color.png').convert('RGB')).astype(np.float32) / 255
dep = np.asarray(Image.open(f'{OUT}/{NAME}_depth.png')).astype(np.float32) / 65535
far = dep * FAR
color, start, full, most = FOG
air = np.array([int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)
amount = np.clip((far - start) / (full - start), 0, 1) ** 0.85 * most
rows = np.linspace(1, 0, H, dtype=np.float32)[:, None]
amount = amount * np.clip(1.25 - rows * 0.95, 0.25, 1)  # thicker low down
is_sky = dep > 0.985
amount = np.where(is_sky, 0, amount)[..., None]
img = img * (1 - amount) + air * amount
if STARS:
    r = np.random.default_rng(1)
    ys, xs = (r.random(STARS) ** 1.5 * H * 0.6).astype(int), (r.random(STARS) * W).astype(int)
    for a, b in zip(ys, xs):
        if is_sky[a, b]:
            img[a:a + 2, b:b + 2] += r.random() ** 2 * 0.7
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{NAME}.png')
near = np.clip(1 - np.log(np.clip(far, 8, FAR) / 8) / np.log(FAR / 8), 0, 1)
Image.fromarray((near * 255).astype(np.uint8)).resize((640, 360), Image.BOX).save(f'{OUT}/{NAME}_near.png')
print('done', NAME, round(time.time() - started), 's')
