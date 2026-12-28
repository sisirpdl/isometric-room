import {
	Color,
	DoubleSide,
	HalfFloatType,
	InstancedBufferAttribute,
	InstancedMesh,
	MathUtils,
	Mesh,
	MeshBasicMaterial,
	Object3D,
	PerspectiveCamera,
	PlaneGeometry,
	Scene,
	ShaderMaterial,
	SphereGeometry,
	SRGBColorSpace,
	TextureLoader,
	Vector2,
	Vector3,
	WebGLRenderTarget,
	type Texture,
	type WebGLRenderer
} from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import skyUrl from './sky.webp';
import ropes from './ropes.json';

const ASPECT = 16 / 9;
/** Prayer flags always hang in this order: sky, air, fire, water, earth. */
const CLOTH = ['#2f55b0', '#e8e2dc', '#b8261f', '#2c8747', '#e6ae2e'];
/** The model only has what this camera can see: 5 m to each side, 1 m up, and 7 degrees of turn. */
const WALK_M = 4.5;
const CLIMB_M = 0.8;
const TURN = MathUtils.degToRad(2.4);
const LARGEST_PICTURE = 1440;

/**
 * The cliff monastery as a real 3D scene. It draws itself into a picture that the landscape uses
 * like any other place, so the change to the next place and the shade behind the words stay the same.
 */
export class Monastery {
	readonly target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
	private scene = new Scene();
	private camera: PerspectiveCamera;
	private sky: Mesh;
	private wind = { value: 0 };
	private screen = new Vector2();

	constructor({ scene, cameras }: GLTF, sky: Texture) {
		const view = cameras.find((camera) => camera instanceof PerspectiveCamera);
		if (!view) throw new Error('The monastery has no camera');
		this.camera = new PerspectiveCamera(view.fov, ASPECT, view.near, view.far);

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
		this.scene.add(scene, this.sky, this.hangFlags());
	}

	/** All flags are one instanced mesh, bent on the graphics card. The wind runs along each rope. */
	private hangFlags() {
		const cloth = new PlaneGeometry(1, 1, 1, 3).translate(0, -0.5, 0);
		const count = ropes.reduce((sum, rope) => sum + rope.flags, 0);
		const material = new ShaderMaterial({
			side: DoubleSide,
			uniforms: { wind: this.wind },
			vertexShader: /* glsl */ `
				attribute float phase;
				uniform float wind;
				varying vec3 vColor;
				void main() {
					float down = -position.y;
					float gust = 0.6 + 0.4 * sin(wind * 0.5 + phase * 0.05);
					float push = (sin(wind * 3.2 - phase * 0.7) * 0.5 + 0.35) * gust;
					vec3 at = position;
					at.z += push * down * 0.7;
					at.y += push * push * down * 0.25;
					at.x += sin(wind * 4.1 - phase * 0.7 - down * 2.0) * down * 0.12;
					vColor = instanceColor * (0.82 + push * 0.3);
					gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(at, 1.0);
				}
			`,
			fragmentShader: /* glsl */ `
				varying vec3 vColor;
				void main() {
					gl_FragColor = vec4(vColor, 1.0);
				}
			`
		});
		const flags = new InstancedMesh(cloth, material, count);
		const phases = new Float32Array(count);
		const flag = new Object3D();
		const ahead = new Vector3();
		const color = new Color();
		let index = 0;
		ropes.forEach((rope, number) => {
			const start = new Vector3().fromArray(rope.from);
			const end = new Vector3().fromArray(rope.to);
			const along = (t: number, point: Vector3) => {
				point.lerpVectors(start, end, t).y -= rope.sag * 4 * t * (1 - t);
				return point;
			};
			for (let i = 0; i < rope.flags; i++, index++) {
				const t = (i + 0.5) / rope.flags;
				along(t, flag.position);
				along(t + 0.5 / rope.flags, ahead).sub(flag.position);
				flag.rotation.y = -Math.atan2(ahead.z, ahead.x);
				flag.scale.set(rope.width, rope.height, rope.height);
				flag.updateMatrix();
				flags.setMatrixAt(index, flag.matrix);
				flags.setColorAt(index, color.set(CLOTH[i % CLOTH.length]));
				phases[index] = i + number * 17;
			}
		});
		cloth.setAttribute('phase', new InstancedBufferAttribute(phases, 1));
		flags.frustumCulled = false;
		return flags;
	}

	/** Draws the view. `x` and `y` say where the camera stands, from -1 to 1. */
	draw(renderer: WebGLRenderer, x: number, y: number, seconds: number) {
		const { width, height } = renderer.getDrawingBufferSize(this.screen);
		// The landscape shows nine tenths of the picture
		const tall = Math.min(LARGEST_PICTURE, Math.round(Math.max(height, width / ASPECT) / 0.9));
		if (this.target.height !== tall) this.target.setSize(Math.round(tall * ASPECT), tall);
		this.wind.value = seconds;
		// It turns back a little as it walks, so the monastery stays in place while the rest passes by
		this.camera.position.set(x * WALK_M, y * CLIMB_M, 0);
		this.camera.rotation.y = x * TURN;
		this.sky.position.copy(this.camera.position);

		const before = renderer.getRenderTarget();
		renderer.setRenderTarget(this.target);
		renderer.clear();
		renderer.render(this.scene, this.camera);
		renderer.setRenderTarget(before);
	}

	dispose() {
		this.target.dispose();
		this.scene.traverse((object) => {
			if (!(object instanceof Mesh)) return;
			object.geometry.dispose();
			object.material.map?.dispose();
			object.material.dispose();
		});
	}
}

export async function loadMonastery() {
	const draco = new DRACOLoader().setDecoderPath(
		'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'
	);
	try {
		const [gltf, sky] = await Promise.all([
			new GLTFLoader().setDRACOLoader(draco).loadAsync('/models/monastery.glb'),
			new TextureLoader().loadAsync(skyUrl)
		]);
		return new Monastery(gltf, sky);
	} finally {
		draco.dispose();
	}
}
