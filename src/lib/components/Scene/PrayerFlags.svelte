<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask } from '@threlte/core';
	import {
		CatmullRomCurve3,
		Color,
		DoubleSide,
		InstancedBufferAttribute,
		InstancedMesh,
		Matrix4,
		PlaneGeometry,
		ShaderMaterial,
		TubeGeometry,
		Vector3
	} from 'three';
	import { prefersReducedMotion } from 'svelte/motion';

	interface Props {
		/** Where the two ends are tied, in the room model's space. */
		from: [number, number, number];
		to: [number, number, number];
		/** How far the middle hangs below the ends. */
		sag: number;
		count: number;
		/** Size compared with the flags on the poster. */
		size?: number;
	}
	let { from, to, sag, count, size = 1 }: Props = $props();

	// Prayer flags always hang in this order: sky, air, fire, water, earth.
	const CLOTH = ['#2466c4', '#f7f8fa', '#d2322b', '#2c8a55', '#f8bd22'];

	// The strings never change after they are hung, so their props are read once.
	// svelte-ignore state_referenced_locally
	const COUNT = count;
	// svelte-ignore state_referenced_locally
	const FLAG_WIDTH = 0.036 * size;
	// svelte-ignore state_referenced_locally
	const FLAG_HEIGHT = 0.044 * size;
	// svelte-ignore state_referenced_locally
	const [start, end] = [new Vector3(...from), new Vector3(...to)];
	const rope = new CatmullRomCurve3(
		Array.from({ length: 13 }, (_, i) => {
			const along = i / 12;
			const point = start.clone().lerp(end, along);
			point.y -= sag * 4 * along * (1 - along);
			return point;
		})
	);
	/** The flags face sideways from their string. */
	const around = Math.atan2(-(end.z - start.z), end.x - start.x);

	// The cloth is bent on the graphics card. A flag moves more the further it is from the rope.
	const material = new ShaderMaterial({
		side: DoubleSide,
		uniforms: { time: { value: 0 }, size: { value: size } },
		vertexShader: /* glsl */ `
			attribute float phase;
			uniform float time, size;
			varying vec2 vUv;
			varying vec3 vCloth;
			varying float vShade;
			void main() {
				vUv = uv;
				vCloth = instanceColor;
				float loose = 1.0 - uv.y;
				float gust = 0.65 + 0.35 * sin(time * 0.7 + phase * 0.35);
				float wave = time * 3.2 + phase * 0.9 - loose * 2.6 + uv.x * 2.2;
				vec3 p = position;
				p.z += size * loose * gust * (0.011 * sin(wave) + 0.004 * sin(wave * 1.9));
				p.x += size * loose * gust * 0.007 * sin(wave * 0.6);
				p.y += size * loose * loose * gust * 0.007 * (0.5 + 0.5 * sin(wave * 0.8));
				vShade = 0.9 + 0.16 * cos(wave) * loose * gust;
				gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			varying vec2 vUv;
			varying vec3 vCloth;
			varying float vShade;
			void main() {
				// Faint printed rows, like the woodblock text on real flags
				vec2 edge = min(vUv, 1.0 - vUv);
				float inside = step(0.13, edge.x) * step(0.13, edge.y);
				float row = step(0.55, fract(vUv.y * 9.0));
				float word = step(0.22, fract(sin(floor(vUv.y * 9.0) * 12.9 + floor(vUv.x * 13.0) * 78.2) * 43758.5));
				vec3 color = mix(vCloth, vCloth * 0.55, inside * row * word * 0.5);
				gl_FragColor = vec4(color * vShade, 1.0);
				#include <colorspace_fragment>
			}
		`
	});

	const cloth = new PlaneGeometry(FLAG_WIDTH, FLAG_HEIGHT, 6, 8);
	cloth.translate(0, -FLAG_HEIGHT / 2, 0);
	cloth.setAttribute(
		'phase',
		new InstancedBufferAttribute(
			Float32Array.from({ length: COUNT }, (_, i) => i),
			1
		)
	);

	const flags = new InstancedMesh(cloth, material, COUNT);
	flags.frustumCulled = false;
	const matrix = new Matrix4();
	for (let i = 0; i < COUNT; i++) {
		const along = (i + 0.5) / COUNT;
		const point = rope.getPointAt(along);
		const slope = rope.getTangentAt(along);
		matrix
			.makeRotationY(around)
			.multiply(new Matrix4().makeRotationZ(Math.atan2(slope.y, Math.hypot(slope.x, slope.z))))
			.setPosition(point);
		flags.setMatrixAt(i, matrix);
		flags.setColorAt(i, new Color(CLOTH[i % CLOTH.length]));
	}

	const ropeGeometry = new TubeGeometry(rope, 60, (0.0011 * FLAG_WIDTH) / 0.036, 5);

	useTask((delta) => {
		if (!prefersReducedMotion.current) material.uniforms.time.value += delta;
	});

	onDestroy(() => {
		flags.dispose();
		cloth.dispose();
		material.dispose();
		ropeGeometry.dispose();
	});
</script>

<T is={flags} raycast={() => {}} />
<T.Mesh geometry={ropeGeometry} raycast={() => {}}>
	<T.MeshBasicMaterial color="#e9e2d2" toneMapped={false} />
</T.Mesh>
