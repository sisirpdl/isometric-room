import {
	Box3,
	BufferGeometry,
	Group,
	HalfFloatType,
	MathUtils,
	Mesh,
	MeshBasicMaterial,
	PerspectiveCamera,
	Points,
	Raycaster,
	Scene,
	SphereGeometry,
	SRGBColorSpace,
	Sphere,
	TextureLoader,
	Vector2,
	Vector3,
	WebGLRenderTarget,
	type Material,
	type Object3D,
	type Texture,
	type WebGLRenderer
} from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ease, world } from '$lib/world';
import { air, birds, hangFlags, lampGlow, letItSnow, looseSnow, powder, snowPuff } from './life';
import { loadPictures, projected } from './pictures';
import scene from './scene.json';
import skyUrl from './sky.webp';
import type { view as View } from './view.svelte';
import { People } from './walkers';

/** The model only has what a camera can see within 4.6 m to each side of the middle. */
const WALK_M = 4.4;
/** The small room at the bottom left of the main shrine. Shishir's room lives behind it. */
const WINDOW = new Vector3(-11.4, 3.9, -90);
/** How close to the bell a tap counts, as a share of the screen's height. */
const BELL_REACH = 0.05;
/** The most pixels the mountains are drawn with. An upright phone stays below it, so it is sharp. */
const MOST_PIXELS = 3.4e6;
/** Behind the room the picture is out of focus, so a small one is enough. */
const BLURRED_PICTURE = 360;

export type Touch = 'bell' | 'lamps' | 'snow';

interface House {
	name: string;
	meshes: Mesh[];
	lamps: { value: number };
	glow: ReturnType<typeof lampGlow>;
	on: boolean;
}

/** The cliff monastery as a real 3D scene, drawn into a picture that fills the screen. */
export class Monastery {
	readonly target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
	readonly camera = new PerspectiveCamera(32, 1, 0.5, 6000);
	private scene = new Scene();
	private sky: Mesh;
	private houses: House[] = [];
	private people: People;
	private bell = new Group();
	private bellAt = new Vector3().fromArray(scene.moving.Bell);
	private window = lampGlow();
	private point = new Vector3();
	private puff = snowPuff();
	private ray = new Raycaster();
	private screen = new Vector2();

	constructor(
		private model: Object3D,
		sky: Texture,
		pictures: Map<string, Texture>,
		small: boolean
	) {
		// A strip of sky, 110 degrees wide, that follows the camera as if it were endlessly far away
		const { degToRad } = MathUtils;
		const dome = new SphereGeometry(
			5000,
			64,
			32,
			degToRad(215),
			degToRad(110),
			degToRad(57),
			degToRad(55)
		).scale(-1, 1, 1);
		sky.colorSpace = SRGBColorSpace;
		this.sky = new Mesh(dome, new MeshBasicMaterial({ map: sky, depthWrite: false }));
		this.sky.renderOrder = -1;
		const doors = { shrine: { left: [], right: [] }, house: { left: [], right: [] } } as Record<
			'shrine' | 'house',
			{ left: Object3D[]; right: Object3D[] }
		>;
		const shapes = {} as Record<string, BufferGeometry>;
		const meshes: Mesh[] = [];
		model.traverse((object) => {
			if (object instanceof Mesh) meshes.push(object);
		});
		for (const mesh of meshes) {
			// Every shape is named after what it is and the picture that colours it
			const picture = (mesh.material as Material).name;
			const map = pictures.get(picture);
			const name = map ? mesh.name.replace(picture, '') : mesh.name;
			if (!map) {
				mesh.geometry.computeVertexNormals();
				shapes[name] = mesh.geometry;
				mesh.removeFromParent();
				continue;
			}
			mesh.userData.name = name;
			if (/^(House|Monastery)/.test(name)) this.addLamps(name, mesh, picture, pictures);
			else {
				const kind =
					name === 'cards'
						? 'leaves'
						: name === 'Lake'
							? 'lake'
							: name === 'Stream'
								? 'stream'
								: 'plain';
				mesh.material = projected(picture, kind, pictures);
			}
			if (name === 'Bell') hinge(mesh, scene.moving.Bell, this.bell);
			if (name === 'Door_L') doors.shrine.left.push(hinge(mesh, scene.moving.Door_L));
			if (name === 'Door_R') doors.shrine.right.push(hinge(mesh, scene.moving.Door_R));
			if (name === 'Door_L2') doors.house.left.push(hinge(mesh, scene.moving.Door_L2));
			if (name === 'Door_R2') doors.house.right.push(hinge(mesh, scene.moving.Door_R2));
		}
		this.houses.forEach((house) => this.addGlow(house));
		this.people = new People(
			{
				monk: shapes.Monk,
				porter: shapes.Porter_All,
				dog: shapes.Dog_All,
				leopard: shapes.Cat_All
			},
			doors
		);
		this.window.position.copy(WINDOW);
		// The light spills over the wall and the roof around the window
		this.window.material.depthTest = false;
		this.scene.add(model, this.sky, this.people.group, hangFlags(), birds(), powder());
		this.scene.add(...looseSnow(), letItSnow(small ? 800 : 1500), this.puff.puff, this.window);
	}

	/** Lets the windows of a house shine or go dark. Their light is a picture of its own. */
	private addLamps(name: string, mesh: Mesh, picture: string, pictures: Map<string, Texture>) {
		let house = this.houses.find((each) => each.name === name);
		if (!house) {
			house = { name, meshes: [], lamps: { value: 0 }, glow: lampGlow(), on: false };
			this.houses.push(house);
		}
		house.meshes.push(mesh);
		mesh.material = projected(picture, 'house', pictures, house.lamps);
	}

	private addGlow({ meshes, glow }: House) {
		const box = new Box3();
		meshes.forEach((mesh) => box.expandByObject(mesh));
		const around = box.getBoundingSphere(new Sphere());
		glow.position.copy(around.center);
		glow.position.z += around.radius * 0.6;
		glow.scale.setScalar(around.radius * 2.4);
		this.scene.add(glow);
	}

	/** The bell is small, so a tap next to it counts too. */
	private nearBell(x: number, y: number) {
		const { point, camera } = this;
		point
			.copy(this.bellAt)
			.setY(this.bellAt.y - 0.9)
			.project(camera);
		return Math.hypot((point.x - x) * camera.aspect, point.y - y) / 2 < BELL_REACH;
	}

	/** What the visitor would touch at a point on the screen, from -1 to 1. */
	private hit(x: number, y: number, among: Object3D[]) {
		this.ray.setFromCamera(this.screen.set(x, y), this.camera);
		return this.ray.intersectObjects(among, true)[0];
	}

	/** Cheap enough to ask while the mouse moves, because it only looks at the buildings. */
	whatIsAt(x: number, y: number): Touch | undefined {
		if (this.nearBell(x, y)) return 'bell';
		const meshes = this.houses.flatMap((house) => house.meshes);
		if (this.hit(x, y, meshes)) return 'lamps';
	}

	touch(x: number, y: number): Touch | undefined {
		if (this.nearBell(x, y)) {
			air.bell.value = 0;
			return 'bell';
		}
		const hit = this.hit(x, y, [this.model]);
		if (!hit) return;
		const house = this.houses.find(({ meshes }) => meshes.includes(hit.object as Mesh));
		if (house) {
			house.on = !house.on;
			return 'lamps';
		}
		this.puff.throwAt(hit.point);
		return 'snow';
	}

	/** Draws what the visitor sees. `sway` moves the camera sideways, from -1 to 1. */
	draw(
		renderer: WebGLRenderer,
		view: typeof View,
		sway: { x: number; y: number },
		delta: number,
		blurred: boolean
	) {
		const { width, height } = renderer.getDrawingBufferSize(this.screen);
		const most = Math.round(Math.sqrt((MOST_PIXELS * height) / width));
		const tall = Math.min(blurred ? BLURRED_PICTURE : most, height);
		const wide = Math.round((tall * width) / height);
		if (this.target.height !== tall || this.target.width !== wide) this.target.setSize(wide, tall);
		air.pixels.value = tall;
		air.aspect.value = width / height;

		const { camera } = this;
		const { degToRad, radToDeg, clamp } = MathUtils;
		camera.aspect = width / height;
		camera.fov = radToDeg(2 * Math.atan(view.tall / view.zoom));
		// Looking to a side also takes a few steps there, so near cliffs pass in front of far ones
		const side = clamp(sway.x * 2.2 - view.share * 2.4, -WALK_M, WALK_M);
		camera.position.set(side, sway.y * 0.6, 0);
		camera.rotation.set(degToRad(view.tilt), degToRad(view.turn + sway.x * 1.2), 0, 'YXZ');
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		this.sky.position.copy(camera.position);

		for (const { lamps, glow, on } of this.houses) {
			lamps.value = ease(lamps.value, on ? 1 : 0, 6, delta);
			glow.material.uniforms.on.value = ease(glow.material.uniforms.on.value, on ? 1 : 0, 6, delta);
			glow.visible = glow.material.uniforms.on.value > 0.01;
		}
		this.puff.update(delta);
		this.people.update(air.time.value);
		const rung = air.bell.value;
		this.bell.rotation.z = rung < 12 ? Math.sin(rung * 4.2) * 0.3 * Math.exp(-rung * 0.35) : 0;

		// The room comes out of this window, and goes back into it
		this.point.copy(WINDOW).project(camera);
		world.window.x = this.point.x;
		world.window.y = this.point.y;
		const shine = world.open > 0 && world.open < 1 ? Math.sin(world.open * Math.PI) ** 0.5 : 0;
		this.window.material.uniforms.on.value = shine * 2.4;
		this.window.visible = shine > 0;
		this.window.scale.setScalar(7);

		const before = renderer.getRenderTarget();
		renderer.setRenderTarget(this.target);
		renderer.clear();
		renderer.render(this.scene, camera);
		renderer.setRenderTarget(before);
	}

	dispose() {
		this.target.dispose();
		this.scene.traverse((object) => {
			if (!(object instanceof Mesh || object instanceof Points)) return;
			object.geometry.dispose();
			const { map, lit, sharp } = object.material.uniforms ?? {};
			for (const each of [object.material.map, map?.value, lit?.value, sharp?.value])
				each?.dispose();
			object.material.dispose();
		});
	}
}

/** Moves a shape under a joint, so that turning the joint swings it. */
function hinge(mesh: Mesh, at: number[], joint = new Group()) {
	mesh.parent?.add(joint);
	joint.position.fromArray(at);
	mesh.position.fromArray(at).negate();
	joint.add(mesh);
	return joint;
}

export async function loadMonastery(small: boolean) {
	const draco = new DRACOLoader().setDecoderPath(
		'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'
	);
	try {
		const [gltf, sky, pictures] = await Promise.all([
			new GLTFLoader().setDRACOLoader(draco).loadAsync('/models/monastery.glb'),
			new TextureLoader().loadAsync(skyUrl),
			loadPictures(small)
		]);
		return new Monastery(gltf.scene, sky, pictures, small);
	} finally {
		draco.dispose();
	}
}
