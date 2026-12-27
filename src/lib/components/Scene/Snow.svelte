<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import { BufferGeometry, Float32BufferAttribute, ShaderMaterial } from 'three';
	import { prefersReducedMotion } from 'svelte/motion';
	import { NARROW_SCREEN } from '$lib/config/screen';
	import { ease, random, world } from '$lib/world';

	const FLAKES = 420;
	const { dpr, size: canvas } = useThrelte();

	const flakes = new BufferGeometry();
	flakes.setAttribute(
		'position',
		new Float32BufferAttribute(
			Array.from({ length: FLAKES }, (_, i) => [
				random(i, 1) * 3.2 - 1.45,
				random(i, 2),
				random(i, 3) * 3.1 - 1.5
			]).flat(),
			3
		)
	);

	const material = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: { time: { value: 0 }, amount: { value: 0 }, size: { value: 4 } },
		vertexShader: /* glsl */ `
			uniform float time, amount, size;
			varying float vShow;
			void main() {
				vec3 p = position;
				float fall = fract(position.y - time * (0.05 + 0.04 * fract(position.x * 7.3)));
				p.y = fall * 2.5 + 0.03;
				p.x += sin(time * 0.8 + position.z * 9.0) * 0.06;
				p.z += cos(time * 0.6 + position.x * 9.0) * 0.06;
				vShow = step(fract(position.x * 31.7 + position.z * 17.3), amount)
					* smoothstep(0.0, 0.05, fall) * smoothstep(1.0, 0.9, fall);
				gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
				gl_PointSize = size * (0.6 + 0.8 * fract(position.z * 5.1));
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vShow;
			void main() {
				if (vShow < 0.05 || length(gl_PointCoord - 0.5) > 0.5) discard;
				gl_FragColor = vec4(1.0, 1.0, 1.0, vShow * 0.92);
			}
		`
	});

	useTask((delta) => {
		const { time, amount, size } = material.uniforms;
		if (!prefersReducedMotion.current) time.value += delta;
		// A phone shows a smaller room, so it needs fewer flakes
		amount.value = ease(
			amount.value,
			world.snow * ($canvas.width < NARROW_SCREEN ? 0.45 : 1),
			1.5,
			delta
		);
		size.value = dpr.current * Math.min(4.5, 2 + $canvas.width / 500);
	});

	onDestroy(() => {
		flakes.dispose();
		material.dispose();
	});
</script>

<T.Points geometry={flakes} {material} frustumCulled={false} raycast={() => {}} />
