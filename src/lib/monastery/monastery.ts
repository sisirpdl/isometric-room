import {
	Box3,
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
	WebGLRenderTarget,
	type Object3D,
	type Texture,
	type WebGLRenderer
} from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ease } from '$lib/world';
import { air, birds, hangFlags, lampGlow, letItSnow, snowPuff } from './life';
import skyUrl from './sky.webp';
import type { view as View } from './view.svelte';

/** The model only has what a camera can see within 5 m to each side of the middle. */
const WALK_M = 4.6;
const LARGEST_PICTURE = 1440;
/** Behind the room the picture is out of focus, so a small one is enough. */
const BLURRED_PICTURE = 360;

export type Touch = 'bell' | 'lamps' | 'snow';

interface House {
	mesh: Mesh;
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
	private puff = snowPuff();
	private ray = new Raycaster();
	private screen = new Vector2();

	constructor(
		private model: Object3D,
		sky: Texture,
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
		model.traverse((object) => {
			if (!(object instanceof Mesh)) return;
			if (small) shrink(object.material.map);
			if (/^(House|Farm|Monastery)/.test(object.name)) this.addLamps(object);
		});
		this.scene.add(model, this.sky, hangFlags(), birds(), letItSnow(small ? 500 : 1100));
		this.scene.add(this.puff.puff);
	}

	/** Lets the windows of a house shine or go dark. Their light is part of the painted texture. */
	private addLamps(mesh: Mesh) {
		const lamps = { value: 1 };
		const material = (mesh.material as MeshBasicMaterial).clone();
		material.onBeforeCompile = (shader) => {
			shader.uniforms.lamps = lamps;
			shader.fragmentShader = shader.fragmentShader
				.replace('void main() {', 'uniform float lamps;\nvoid main() {')
				.replace(
					'#include <map_fragment>',
					/* glsl */ `#include <map_fragment>
					vec3 paint = diffuseColor.rgb;
					float window = smoothstep(0.45, 0.8, paint.r)
						* smoothstep(0.55, 0.35, paint.b / max(paint.r, 0.01))
						* smoothstep(0.22, 0.32, paint.g / max(paint.r, 0.01));
					diffuseColor.rgb *= mix(1.0, lamps, window);`
				);
		};
		mesh.material = material;
		const around = new Box3().setFromObject(mesh).getBoundingSphere(new Sphere());
		const glow = lampGlow();
		glow.position.copy(around.center);
		glow.position.z += around.radius * 0.6;
		glow.scale.setScalar(around.radius * 2.4);
		this.scene.add(glow);
		this.houses.push({ mesh, lamps, glow, on: false });
	}

	/** What the visitor would touch at a point on the screen, from -1 to 1. */
	private hit(x: number, y: number, among: Object3D[]) {
		this.ray.setFromCamera(this.screen.set(x, y), this.camera);
		return this.ray.intersectObjects(among, true)[0];
	}

	/** Cheap enough to ask while the mouse moves, because it only looks at the buildings. */
	whatIsAt(x: number, y: number): Touch | undefined {
		const name = this.hit(
			x,
			y,
			this.houses.map(({ mesh }) => mesh)
		)?.object.name;
		if (name) return name === 'Monastery' ? 'bell' : 'lamps';
	}

	touch(x: number, y: number): Touch | undefined {
		const hit = this.hit(x, y, [this.model]);
		if (!hit) return;
		const house = this.houses.find(({ mesh }) => mesh === hit.object);
		if (house && hit.object.name !== 'Monastery') {
			house.on = !house.on;
			return 'lamps';
		}
		if (house) {
			air.bell.value = 0;
			// The monks light every lamp
			this.houses.forEach((each) => (each.on = true));
			return 'bell';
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
		const tall = Math.min(blurred ? BLURRED_PICTURE : LARGEST_PICTURE, height);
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
			lamps.value = ease(lamps.value, on ? 2.6 : 1, 6, delta);
			glow.material.uniforms.on.value = ease(glow.material.uniforms.on.value, on ? 1 : 0, 6, delta);
			glow.visible = glow.material.uniforms.on.value > 0.01;
		}
		this.puff.update(delta);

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
			object.material.map?.dispose();
			object.material.dispose();
		});
	}
}

const shrunk = new WeakSet<Texture>();
/** Halves a texture before it reaches the graphics card, so phones need a quarter of the memory. */
function shrink(texture: Texture | null) {
	if (!texture || shrunk.has(texture)) return;
	shrunk.add(texture);
	const image = texture.image as ImageBitmap | HTMLImageElement;
	const canvas = document.createElement('canvas');
	canvas.width = image.width / 2;
	canvas.height = image.height / 2;
	canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
	texture.image = canvas;
	if ('close' in image) image.close();
}

export async function loadMonastery(small: boolean) {
	const draco = new DRACOLoader().setDecoderPath(
		'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'
	);
	try {
		const [gltf, sky] = await Promise.all([
			new GLTFLoader().setDRACOLoader(draco).loadAsync('/models/monastery.glb'),
			new TextureLoader().loadAsync(skyUrl)
		]);
		return new Monastery(gltf.scene, sky, small);
	} finally {
		draco.dispose();
	}
}
