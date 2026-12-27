"""Builds and renders the landscapes behind the room. Each one is a mountain range made
of what the project is about, or a real place from the story.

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


def disc(sides=20):
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ring = np.stack([np.cos(a) / 2, np.sin(a) / 2], -1)
    verts = np.concatenate([np.c_[ring, np.full(sides, z)] for z in (-0.5, 0.5)] + [[[0, 0, -0.5], [0, 0, 0.5]]])
    i = np.arange(sides)
    j = (i + 1) % sides
    side = np.stack([i, j, j + sides, i + sides], -1)
    top = np.stack([i + sides, j + sides, np.full(sides, 2 * sides + 1), np.full(sides, 2 * sides + 1)], -1)
    return verts, np.concatenate([side, top])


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


def clutch():
    """Peaks drawn by heartbeats: rows of glowing lines, like a sleep and heart-rate chart."""
    global FOG, STARS
    camera(20, 0.5, 30)
    dark = plain('night', '#071127', 0.9)
    lime = [plain(f'lime{i}', c, glow=g) for i, (c, g) in enumerate([('#d8ff2e', 3.6), ('#8fe32a', 1.6), ('#2f7fd6', 1.1)])]
    ys = np.concatenate([np.arange(26, 110, 3.2), np.arange(110, 330, 6.5)])
    ground = range_height(74, 33, 40, 230, 0.012, -4, 0.5)
    for k, y in enumerate(ys):
        half = y * 0.68 + 14
        x = np.linspace(-half, half, 1100)
        z = ground(x, np.full_like(x, y))
        # a beat every so often: small bump, sharp spike, dip
        period = 26 + (k % 5) * 3
        t = ((x + k * 17.3) % period) - period / 2
        beat = np.exp(-(t / 0.32) ** 2) * 1.0 - np.exp(-((t - 0.95) / 0.38) ** 2) * 0.38 + np.exp(-((t + 3) / 1.0) ** 2) * 0.16
        z = z * 0.86 + beat * (3 + z.clip(0) * 0.28)
        bottom = np.full_like(z, -40)
        v = np.concatenate([np.stack([x, np.full_like(x, y + 0.12), z - 0.05], -1), np.stack([x, np.full_like(x, y + 0.12), bottom], -1)])
        i = np.arange(len(x) - 1)
        mesh(f'wall{k}', v, np.stack([i, i + 1, i + 1 + len(x), i + len(x)], -1), dark)
        width = 0.055 + y * 0.0011
        c = bpy.data.curves.new(f'line{k}', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', width, 1
        s = c.splines.new('POLY')
        s.points.add(len(x) - 1)
        s.points.foreach_set('co', np.c_[x, np.full_like(x, y), z, np.ones_like(x)].ravel())
        c.materials.append(lime[0 if k % 6 == 0 else 1 if k % 3 == 0 else 2])
        link(bpy.data.objects.new(f'line{k}', c))
    sky([(0, '#1b4b93'), (0.18, '#0c2453'), (0.55, '#050d22')], 0.7)
    FOG = ('#163f80', 60, 360, 0.55)
    STARS = 700


def bitlazarus():
    """Mountains of dead files. Some of them are lit again."""
    global FOG
    camera(18, 1, 30)
    h = range_height(105, 47, 40, 230, 0.0115, -10, 0.6)
    stone = plain('dead', '#aeb7c4', 0.75, vary=0.22)
    blue, gold = plain('alive', '#1f78ff', glow=1.7), plain('paid', '#ffa51a', glow=1.7)
    parts = []
    for y0, y1, s in [(16, 70, 1.35), (70, 170, 2.4), (170, 380, 4.4)]:
        y = np.arange(y0, y1, s)
        x = np.arange(-(y1 * 0.66 + 10), y1 * 0.66 + 10, s)
        gx, gy = np.meshgrid(x, y)
        keep = np.abs(gx) < gy * 0.66 + 10
        gx, gy = gx[keep], gy[keep]
        z = np.round(h(gx, gy) / (s * 0.5)) * s * 0.5 + rng.random(len(gx)) ** 3 * s * 1.2
        parts.append((gx, gy, z, s))
    for k, (x, y, z, s) in enumerate(parts):
        r = rng.random(len(x))
        cluster = fbm(x * 0.05, y * 0.05, 3, 60) > 0.12
        lit = (r < 0.13) & cluster | (r < 0.006)
        paid = lit & (rng.random(len(x)) < 0.25)
        size = np.c_[np.full(len(x), s * 0.9), np.full(len(x), s * 0.9), np.full(len(x), 40.0)]
        for name, pick, mat in [('dead', ~lit, stone), ('alive', lit & ~paid, blue), ('paid', paid, gold)]:
            pos = np.c_[x, y, z - 20][pick]
            if name == 'dead':
                copies(f'{name}{k}', (BOX, BOX_FACES), pos, size[pick], np.zeros((len(pos), 3)), mat)
            else:
                copies(f'base{k}{name}', (BOX, BOX_FACES), pos, size[pick], np.zeros((len(pos), 3)), stone)
                up = np.c_[x, y, z + s * 0.45][pick]
                copies(f'{name}{k}', (BOX, BOX_FACES), up, np.full((len(up), 3), s * 0.8), np.zeros((len(up), 3)), mat)
    sun(62, 26, '#fff3df', 4.6, 4)
    sky([(0, '#e9eef5'), (0.2, '#a9bcd6'), (0.6, '#5d7ba8')], 0.75)
    FOG = ('#dbe4ef', 60, 420, 0.8)


def llmhub():
    """Phones standing like peaks at dusk, each one running its own model."""
    global FOG, STARS
    camera(14, 4, 30)
    h = range_height(50, 58, 40, 230, 0.012, -9, 0.6)
    terrain('sand', h, (-330, 330), (8, 420), 700, 500, plain('red rock', '#7c2a22', 0.95))
    body = plain('body', '#2a0f12', 0.35, 0.6)
    screen = plain('screen', '#8f2f2a', glow=0.25, vary=0.4)
    text, user = plain('text', '#fff1e0', glow=2.2), plain('question', '#ffb52b', glow=3.0)
    spots = []
    r = np.random.default_rng(12)
    for y0, y1, n, tall in [(50, 80, 5, 13), (80, 130, 9, 27), (130, 220, 15, 58), (220, 330, 17, 98)]:
        for _ in range(n * 30):
            if sum(1 for s in spots if y0 <= s[1] < y1) >= n:
                break
            y = r.uniform(y0, y1)
            x = r.uniform(-1, 1) * y * 0.68
            t = tall * r.uniform(0.55, 1.15) * (0.55 + 0.45 * min(1, abs(x) / (y * 0.3)))
            if all(abs(x - s[0]) > (t + s[2]) * 0.29 or abs(y - s[1]) > 40 for s in spots):
                spots.append((x, y, t, r.uniform(-0.45, 0.45), r.uniform(-0.05, 0.05)))
    for k, (x, y, t, turn, lean) in enumerate(spots):
        base = float(h(np.array([x]), np.array([y]))[0]) - 1.5
        w = t * 0.48
        root = Matrix.Translation((x, y, base + t / 2)) @ Euler((0, lean, turn)).to_matrix().to_4x4()
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.data.transform(Matrix.Diagonal((w, t * 0.045, t, 1)))
        o.matrix_world = root
        bev = o.modifiers.new('round', 'BEVEL')
        bev.width, bev.segments = t * 0.022, 3
        o.data.materials.append(body)
        yy = 0.40
        slabs = [(0, 0, w * 0.91, t * 0.95, 0.0245, screen)]
        while yy > -0.42:
            ask = r.random() < 0.28
            for _ in range(1 if ask else r.integers(2, 5)):
                if yy < -0.42:
                    break
                ln = r.uniform(0.25, 0.45) if ask else r.uniform(0.45, 0.8)
                cx = (0.40 - ln / 2) if ask else (-0.40 + ln / 2)
                slabs.append((cx * w, yy * t, ln * w, t * 0.016, 0.0275, user if ask else text))
                yy -= 0.036
            yy -= 0.03
        for cx, cz, sw, sh, off, mat in slabs:
            v = np.array([[cx + a * sw / 2, -off * t, cz + b * sh / 2] for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]])
            s = mesh('slab', v, [[0, 1, 2, 3]], mat)
            s.matrix_world = root
    sun(118, 12, '#ff8a4c', 4.2, 2)
    sky([(0, '#ff9a5a'), (0.1, '#d8503a'), (0.3, '#7a1f2e'), (0.65, '#2a0d1f')], 0.75)
    FOG = ('#d9563c', 60, 420, 0.6)
    STARS = 250


def agentpay():
    """A range piled up from coins."""
    global FOG
    camera(15, 2.5, 30)
    h = range_height(100, 71, 40, 230, 0.0105, -11, 0.6)
    green = plain('hill', '#0d3b27', 0.9)
    terrain('hill', lambda x, y: h(x, y) - 0.5, (-300, 300), (8, 430), 900, 700, green)
    gold, deep = plain('gold', '#ffc23a', 0.32, 0.55, vary=0.12), plain('old gold', '#eb9d1f', 0.38, 0.55, vary=0.15)
    shape = disc(18)
    for k, (yr, n, s) in enumerate([((9, 46), 9000, 1.5), ((46, 120), 20000, 2.5), ((120, 400), 42000, 5.2)]):
        p = scatter(h, (-300, 300), yr, n, 100 + k, 1.25)
        # coins gather on the peaks and leave green valleys
        keep = p[:, 2] + 9 * fbm(p[:, 0] * 0.03, p[:, 1] * 0.03, 3, 44) > (-3 if k else -1)
        p = p[keep]
        r = np.random.default_rng(k)
        e = s * 0.7
        gx = (h(p[:, 0] + e, p[:, 1]) - h(p[:, 0] - e, p[:, 1])) / (2 * e)
        gy = (h(p[:, 0], p[:, 1] + e) - h(p[:, 0], p[:, 1] - e)) / (2 * e)
        rot = np.c_[np.arctan(gy) + r.normal(0, 0.3, len(p)), -np.arctan(gx) + r.normal(0, 0.3, len(p)), r.random(len(p)) * 6]
        size = np.c_[np.full((len(p), 2), s), np.full(len(p), s * 0.13)] * r.uniform(0.75, 1.15, (len(p), 1))
        p[:, 2] += r.random(len(p)) * s * 0.35
        half = r.random(len(p)) < 0.7
        copies(f'coin{k}', shape, p[half], size[half], rot[half], gold)
        copies(f'old{k}', shape, p[~half], size[~half], rot[~half], deep)
    sun(48, 30, '#ffeecb', 5.5, 3)
    sky([(0, '#d7ecc9'), (0.12, '#7cc3a0'), (0.35, '#2c8463'), (0.7, '#0f4a3a')], 0.9)
    FOG = ('#a9d8b4', 60, 460, 0.7)


def notes():
    """Hills of paper, with the right notes marked in yellow."""
    global FOG
    camera(15, 2.5, 30)
    h = range_height(100, 83, 40, 230, 0.0105, -11, 0.6)
    terrain('pile', lambda x, y: h(x, y) - 0.6, (-300, 300), (8, 430), 900, 700, plain('shade', '#a97b3a', 1))
    paper = [plain('white', '#fbf6ea', 0.9, vary=0.06), plain('cream', '#f1dfb8', 0.9, vary=0.08), plain('found', '#ffa800', 0.8, glow=0.5)]
    sheet = (np.array([[-0.5, -0.7, 0], [0.5, -0.7, 0], [0.5, -0.23, 0.06], [-0.5, -0.23, 0.06], [0.5, 0.23, 0.06], [-0.5, 0.23, 0.06], [0.5, 0.7, 0.0], [-0.5, 0.7, 0.0]]),
             np.array([[0, 1, 2, 3], [3, 2, 4, 5], [5, 4, 6, 7]]))
    for k, (yr, n, s) in enumerate([((9, 46), 9000, 1.7), ((46, 120), 20000, 2.9), ((120, 400), 40000, 6.2)]):
        p = scatter(h, (-300, 300), yr, n, 200 + k, 1.25)
        r = np.random.default_rng(20 + k)
        e = s * 0.7
        gx = (h(p[:, 0] + e, p[:, 1]) - h(p[:, 0] - e, p[:, 1])) / (2 * e)
        gy = (h(p[:, 0], p[:, 1] + e) - h(p[:, 0], p[:, 1] - e)) / (2 * e)
        rot = np.c_[np.arctan(gy) + r.normal(0, 0.28, len(p)), -np.arctan(gx) + r.normal(0, 0.28, len(p)), r.random(len(p)) * 6]
        size = np.c_[np.full((len(p), 2), s), np.full(len(p), s)] * r.uniform(0.8, 1.15, (len(p), 1))
        p[:, 2] += r.random(len(p)) * s * 0.4
        pick = r.random(len(p))
        for i, (a, b) in enumerate([(0, 0.6), (0.6, 0.9), (0.9, 1)]):
            m = (pick >= a) & (pick < b)
            copies(f'sheet{k}{i}', sheet, p[m], size[m], rot[m], paper[i])
    sun(52, 28, '#ffedc9', 5.2, 2)
    sky([(0, '#ffe7ae'), (0.12, '#f7bd55'), (0.35, '#cf8420'), (0.7, '#7a4708')], 0.8)
    FOG = ('#ffd27a', 80, 520, 0.55)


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


def windows(name, wall, lights, density, cell=(1.7, 2.7)):
    """A building skin whose windows are lit at random."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value, p.inputs['Roughness'].default_value = rgb(wall), 0.35
    geo, split, comb = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(geo.outputs['Position'], split.inputs[0])

    def op(kind, a, b=None):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = kind
        for i, v in enumerate([a, b]):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    u = op('DIVIDE', op('ADD', split.outputs['X'], op('MULTIPLY', split.outputs['Y'], 0.97)), cell[0])
    v = op('DIVIDE', split.outputs['Z'], cell[1])
    nt.links.new(op('FLOOR', u), comb.inputs[0])
    nt.links.new(op('FLOOR', v), comb.inputs[1])
    white = nt.nodes.new('ShaderNodeTexWhiteNoise')
    white.noise_dimensions = '3D'
    nt.links.new(comb.outputs[0], white.inputs['Vector'])
    pane = op('MULTIPLY', op('LESS_THAN', op('ABSOLUTE', op('SUBTRACT', op('FRACT', u), 0.5)), 0.33), op('LESS_THAN', op('ABSOLUTE', op('SUBTRACT', op('FRACT', v), 0.5)), 0.27))
    normal = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Normal'], normal.inputs[0])
    side = op('LESS_THAN', op('ABSOLUTE', normal.outputs['Z']), 0.5)
    lit = op('MULTIPLY', op('LESS_THAN', white.outputs['Value'], density), op('MULTIPLY', pane, side))
    p.inputs['Emission Color'].default_value = rgb(lights)
    nt.links.new(op('MULTIPLY', lit, 3.4), p.inputs['Emission Strength'])
    return m


def water(color, z=0, size=900, wave=0.06):
    m = plain('water', color, 0.09)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    noise, bump, coord, mp = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump'), nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.09, 0.34, 1)
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 1, 5
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.6, wave * 10
    nt.links.new(coord.outputs['Position'], mp.inputs[0])
    nt.links.new(mp.outputs[0], noise.inputs['Vector'])
    nt.links.new(noise.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs[0], p.inputs['Normal'])
    mesh('water', np.array([[-size, -170, z], [size, -170, z], [size, size, z], [-size, size, z]]), [[0, 1, 2, 3]], m)


def tower(x, y, w, d, t, mat, base=0):
    copies('tower', (BOX, BOX_FACES), np.array([[x, y, base + t / 2]]), [w, d, t], np.zeros((1, 3)), mat)


def chicago():
    global FOG, STARS
    camera(9, 8.5, 26, -150)
    water('#0c2038')
    skins = [windows('glass', '#2a3b57', '#ffcf87', 0.42), windows('stone', '#5b5560', '#ffdca0', 0.36), windows('dark', '#161d2c', '#ffc36b', 0.38), windows('blue', '#34587f', '#ffe3b0', 0.34)]
    r = np.random.default_rng(5)
    tower(0, 192, 700, 8, 3.2, plain('shore', '#1a2434', 0.9))
    for row, (y, n, lo, hi) in enumerate([(205, 40, 12, 46), (232, 44, 30, 84), (268, 44, 46, 116), (310, 44, 50, 128)]):
        for x in np.linspace(-250, 250, n) + r.normal(0, 2.5, n):
            peak = 0.42 + 0.58 * math.exp(-((x + 40) / 105) ** 2)
            peak = max(peak, 0.36 + 0.5 * math.exp(-((x - 118) / 40) ** 2))
            t = r.uniform(lo, hi) * peak
            w = r.uniform(8, 14)
            tower(x, y + r.uniform(-5, 5), w, w, t, skins[r.integers(4)])
            if r.random() < 0.3:
                tower(x, y, w * 0.6, w * 0.6, t * 1.14, skins[r.integers(4)])
    black = windows('willis', '#0e131d', '#ffd08a', 0.4, (1.6, 2.6))
    # Willis Tower: nine tubes that stop at different heights, and two white masts
    wx, wy, s = -88, 226, 9
    heights = [[104, 134, 104], [168, 168, 134], [104, 134, 104]]
    for i in range(3):
        for j in range(3):
            tower(wx + (i - 1) * s, wy + (j - 1) * s, s * 0.98, s * 0.98, heights[j][i], black)
    mast = plain('mast', '#f3f4f6', 0.5, glow=0.35)
    for dx in (-6.5, 0.5):
        tower(wx + dx, wy, 1.1, 1.1, 38, mast, 168)
    # 875 North Michigan (the Hancock): a taper with crossed braces
    hx, hy, ht = 124, 214, 132
    b, t = 15, 9
    v = np.array([[-b, -b, 0], [b, -b, 0], [b, b, 0], [-b, b, 0], [-t, -t, ht], [t, -t, ht], [t, t, ht], [-t, t, ht]]) + [hx, hy, 0]
    mesh('hancock', v, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], windows('hancock', '#0f141e', '#ffce86', 0.36, (1.6, 2.6)))
    brace = plain('brace', '#59647a', 0.5)
    for i in range(5):
        z0, z1 = ht * i / 5, ht * (i + 1) / 5
        w0, w1 = b + (t - b) * i / 5, b + (t - b) * (i + 1) / 5
        for sgn in (-1, 1):
            a, c = Vector((hx - sgn * w0, hy - w0 - 0.25, z0)), Vector((hx + sgn * w1, hy - w1 - 0.25, z1))
            mid, d = (a + c) / 2, c - a
            o = copies('brace', (BOX, BOX_FACES), np.zeros((1, 3)), [1.0, 0.5, d.length], np.zeros((1, 3)), brace)
            o.matrix_world = Matrix.Translation(mid) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for dx in (-5, 5):
        tower(hx + dx, hy, 1, 1, 34, mast, ht)
    # Aon Center, Trump Tower and Two Prudential
    tower(-10, 214, 17, 17, 128, windows('aon', '#b9bdc6', '#ffe2ab', 0.4, (1.6, 2.6)))
    glass = windows('trump', '#4b6c92', '#ffe0a8', 0.42)
    for w, t in [(24, 74), (20, 100), (15, 128)]:
        tower(48, 224, w, 14, t, glass)
    tower(48, 224, 1.2, 1.2, 28, mast, 128)
    pr = windows('prudential', '#77808f', '#ffdb9c', 0.4)
    tower(-34, 210, 15, 15, 92, pr)
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=10.6, depth=26, location=(-34, 210, 105), rotation=(0, 0, math.pi / 4))
    bpy.context.object.data.materials.append(pr)
    sun(112, 10, '#ff9d6b', 2.0, 3)
    sky([(0, '#ffb27a'), (0.07, '#e8798a'), (0.2, '#7d5a9c'), (0.45, '#2c3f80'), (0.8, '#0f1d47')], 0.85)
    FOG = ('#c97f93', 340, 640, 0.6)
    STARS = 160


def boston():
    """MIT's Great Dome across the Charles River, in April."""
    global FOG
    camera(7, 6, 30, shift=0.29)
    water('#1f4f78')
    stone, trim, dark = plain('limestone', '#e9e0cd', 0.85), plain('trim', '#d6cab2', 0.85), plain('glass', '#3a4a5e', 0.3)
    y = 128
    tower(0, y - 6, 1200, 4, 3.2, plain('bank', '#8a8171', 0.95))
    grass = plain('lawn', '#5f8c43', 1)
    tower(0, y + 40, 1200, 88, 3.4, grass)
    # main hall
    tower(0, y + 26, 46, 26, 20, stone, 3.4)
    tower(0, y + 24, 50, 30, 2, trim, 23.4)
    for x in np.linspace(-18, 18, 10):
        bpy.ops.mesh.primitive_cylinder_add(radius=1.05, depth=16.5, location=(x, y + 9, 13.6))
        bpy.context.object.data.materials.append(stone)
    tower(0, y + 9.5, 42, 5, 2.4, trim, 3.0)
    tower(0, y + 9.5, 42, 5, 3.4, trim, 21.8)
    tower(0, y + 13.5, 38, 0.6, 16, dark, 5)
    for i, (r0, t) in enumerate([(20, 5), (18.6, 1.6), (17.4, 1.6), (16.2, 1.6)]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r0, depth=t, location=(0, y + 26, 25.4 + [2.5, 5.8, 7.4, 9][i]))
        bpy.context.object.data.materials.append(stone)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=15.6, location=(0, y + 26, 34.5))
    bpy.context.object.scale = (1, 1, 0.72)
    bpy.context.object.data.materials.append(trim)
    bpy.ops.object.shade_smooth()
    # wings with tall windows
    for sgn in (-1, 1):
        tower(sgn * 62, y + 28, 78, 18, 15.5, stone, 3.4)
        tower(sgn * 62, y + 28, 80, 20, 1.5, trim, 18.9)
        tower(sgn * 104, y + 18, 18, 38, 18, stone, 3.4)
        tower(sgn * 104, y + 18, 20, 40, 1.6, trim, 21.4)
        for x in np.arange(28, 92, 5.2):
            tower(sgn * x, y + 18.9, 2.5, 0.4, 11.5, dark, 5.4)
        for x in (-5.5, 0, 5.5):
            tower(sgn * 104 + x, y - 1.2, 2.7, 0.4, 13, dark, 5.4)
    # far city
    r = np.random.default_rng(9)
    far = windows('far', '#8fa6bf', '#ffffff', 0.0)
    for x in np.linspace(-200, 560, 54):
        t = r.uniform(14, 46) * (1.5 if abs(abs(x) - 190) < 50 else 0.8)
        tower(x, y + 220 + r.uniform(-10, 10), r.uniform(10, 18), 12, t, far)
    # blossom trees
    pinks = [plain(f'leaf{i}', c, 0.95, vary=0.15) for i, c in enumerate(['#f3b6c6', '#f7d3dc', '#9dbb5a', '#c6d777'])]
    trunk = plain('trunk', '#4b3a30', 1)
    for x in np.r_[np.arange(-190, -118, 7.5), np.arange(-88, -24, 8.5), np.arange(24, 90, 8.5), np.arange(118, 330, 7.5)]:
        ty, s = y - 0.5 + r.uniform(-1, 3), r.uniform(2.9, 4.4)
        tower(x, ty, 0.6, 0.6, 5, trunk, 3.4)
        mat = pinks[r.choice(4, p=[0.38, 0.27, 0.2, 0.15])]
        a, b = r.normal(size=(260, 3)), r.random(260) ** 0.35
        a = a / np.linalg.norm(a, axis=1)[:, None] * b[:, None] * s * [1, 1, 0.85]
        copies('leaves', (BOX, BOX_FACES), a + [x, ty, 9 + s * 0.4], np.full((260, 3), 0.85), r.random((260, 3)) * 6, mat)
    # a few sails
    sail = plain('sail', '#ffffff', 0.7)
    for x, sy, t in [(-50, 78, 9), (-38, 100, 7), (47, 88, 8), (30, 64, 8.5), (92, 84, 9), (120, 104, 8)]:
        mesh('sail', np.array([[x, sy, 1.2], [x + t * 0.5, sy, 1.2], [x, sy, t + 1]]), [[0, 1, 2]], sail)
        mesh('jib', np.array([[x - 0.3, sy, 1.2], [x - t * 0.28, sy, 1.2], [x - 0.3, sy, t * 0.8]]), [[0, 1, 2]], sail)
        tower(x + 0.6, sy, t * 0.75, 1.1, 0.8, plain('hull', '#b92b27', 0.5), 0.1)
    sun(52, 32, '#fff0d2', 4.2, 1.5)
    sky([(0, '#dcecf8'), (0.12, '#9cc8ec'), (0.5, '#3a7cc4')], 0.9)
    FOG = ('#cfe3f4', 140, 560, 0.7)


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
