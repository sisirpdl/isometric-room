<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import { BufferGeometry, DoubleSide, Float32BufferAttribute, ShaderMaterial } from 'three';
	import { prefersReducedMotion } from 'svelte/motion';
	import { ease, random, world } from '$lib/world';

	/** A small flock that crosses the sky over the village, behind the room. */
	const BIRDS = 9;
	/** One bird in its own units: two wings, each from the shoulder to the tip to the tail. */
	const WINGS = [-1, 1].flatMap((side) => [
		[0, 0.16],
		[side, 0],
		[0, -0.16]
	]);

	const flock = new BufferGeometry();
	const corners: number[] = [];
	const birds: number[] = [];
	for (let i = 0; i < BIRDS; i++) {
		for (const [x, y] of WINGS) {
			corners.push(x, y, 0);
			birds.push(random(i, 1), random(i, 2), random(i, 3));
		}
	}
	flock.setAttribute('position', new Float32BufferAttribute(corners, 3));
	flock.setAttribute('bird', new Float32BufferAttribute(birds, 3));

	const material = new ShaderMaterial({
		transparent: true,
		depthTest: false,
		depthWrite: false,
		side: DoubleSide,
		uniforms: { time: { value: 20 }, amount: { value: 0 }, screen: { value: 16 / 9 } },
		vertexShader: /* glsl */ `
			attribute vec3 bird;
			uniform float time, screen;
			void main() {
				float size = 0.013 + 0.009 * bird.z;
				// The flock stays loosely together, and starts again on the left once it has left
				float along = fract(time * 0.014 + bird.x * 0.16);
				vec2 at = vec2(
					along * 2.3 - 1.15,
					0.56 + bird.y * 0.24 + sin(time * 0.35 + bird.x * 20.0) * 0.025
				);
				// Birds flap for a moment, then glide
				float flap = sin(time * (9.0 + bird.y * 3.0) + bird.x * 40.0);
				float effort = 0.25 + 0.75 * smoothstep(-0.2, 0.5, sin(time * 0.9 + bird.z * 12.0));
				vec2 wing = vec2(position.x, position.y + abs(position.x) * (0.18 + flap * effort * 0.6));
				gl_Position = vec4(at + wing * size * vec2(1.0 / screen, 1.0) * 1.4, 0.0, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform float amount;
			void main() {
				gl_FragColor = vec4(0.03, 0.035, 0.05, amount * 0.85);
			}
		`
	});

	const { size } = useThrelte();
	useTask((delta) => {
		const { time, amount, screen } = material.uniforms;
		if (!prefersReducedMotion.current) time.value += Math.min(delta, 0.1);
		amount.value = ease(amount.value, world.place === 'nepal' ? 1 : 0, 2.5, delta);
		screen.value = $size.width / Math.max(1, $size.height);
	});

	onDestroy(() => {
		flock.dispose();
		material.dispose();
	});
</script>

<T.Mesh geometry={flock} {material} renderOrder={-9} frustumCulled={false} raycast={() => {}} />
