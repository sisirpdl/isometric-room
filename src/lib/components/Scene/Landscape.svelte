<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import { Color, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
	import { prefersReducedMotion } from 'svelte/motion';
	import { ease, smoothstep, world } from '$lib/world';

	/**
	 * The world outside the room, printed in dots like a woodblock. It is drawn on one
	 * rectangle behind everything. The Himalayas flatten into the prairie as the story
	 * travels, and each project dyes the sky in its flag's colour.
	 */
	type Dye = [sky: string, horizon: string, land: string];
	const HOME: Dye = ['#0d2650', '#3b74b8', '#163a70'];
	const PROJECTS: Dye[] = [
		['#0a2148', '#2a62ad', '#123267'],
		['#2b3a52', '#8fa3bd', '#3a4b66'],
		['#3d0f14', '#b8483a', '#5c181c'],
		['#0b2c1f', '#3c8a5f', '#12442e'],
		['#4a2c06', '#d99a22', '#6d430b']
	];
	const NEPAL: Dye = ['#10305f', '#7fb0e0', '#1d4a86'];
	const PRAIRIE: Dye = ['#1d3f63', '#e2a35a', '#5b4a22'];
	const PRINTED: Dye = ['#16365e', '#d9b98c', '#3f3a34'];

	const { size, dpr } = useThrelte();
	const dye = (colors: Dye) => colors.map((color) => new Color(color));
	const palettes = {
		home: dye(HOME),
		projects: PROJECTS.map(dye),
		nepal: dye(NEPAL),
		prairie: dye(PRAIRIE),
		printed: dye(PRINTED)
	};
	const goal = dye(HOME);

	const material = new ShaderMaterial({
		depthTest: false,
		depthWrite: false,
		uniforms: {
			time: { value: 0 },
			turn: { value: 0 },
			terrain: { value: 0 },
			rise: { value: 0 },
			resolution: { value: new Vector2(1, 1) },
			dot: { value: 3 },
			sky: { value: new Color(HOME[0]) },
			horizon: { value: new Color(HOME[1]) },
			land: { value: new Color(HOME[2]) }
		},
		vertexShader: /* glsl */ `
			void main() {
				gl_Position = vec4(position.xy, 1.0, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform float time, turn, terrain, rise, dot;
			uniform vec2 resolution;
			uniform vec3 sky, horizon, land;

			float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
			float noise(float x) {
				float i = floor(x), f = fract(x);
				return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
			}
			float ridge(float x) { return 1.0 - abs(noise(x) * 2.0 - 1.0); }
			float peaks(float x) {
				return ridge(x) * 0.58 + ridge(x * 2.13 + 7.0) * 0.26
					+ ridge(x * 4.7 + 3.0) * 0.11 + noise(x * 11.0) * 0.05;
			}
			float hills(float x) { return noise(x * 0.5) * 0.7 + noise(x * 1.3 + 5.0) * 0.3; }
			float cloud(vec2 p) {
				return noise(p.x + noise(p.y * 3.0) * 2.0) * noise(p.x * 2.7 - p.y * 2.0 + 9.0);
			}
			// Ordered 4 by 4 dots, the pattern that turns smooth shades into print
			float bayer(vec2 p) {
				vec2 a = floor(mod(p, 4.0));
				vec2 lo = mod(a, 2.0), hi = floor(a / 2.0);
				float l = lo.x * 2.0 + lo.y * 3.0 - lo.x * lo.y * 4.0;
				float h = hi.x * 2.0 + hi.y * 3.0 - hi.x * hi.y * 4.0;
				return (l * 4.0 + h + 0.5) / 16.0;
			}

			void main() {
				vec2 cell = floor(gl_FragCoord.xy / dot);
				vec2 uv = (cell + 0.5) * dot / resolution;
				float wide = resolution.x / resolution.y;
				float print = bayer(cell) - 0.5;

				float glow = smoothstep(1.05, 0.25, uv.y);
				vec3 color = mix(sky, horizon, pow(glow, 1.8) * 0.85);
				float drift = cloud(vec2(uv.x * wide * 1.6 + time * 0.015 + turn * 0.3, uv.y * 5.0));
				color = mix(color, horizon * 1.25, step(0.42, drift + print * 0.3) * 0.28 * step(0.45, uv.y));

				for (int i = 0; i < 5; i++) {
					float near = float(i) / 4.0;
					float x = uv.x * wide * mix(1.5, 1.0, near) + float(i) * 13.7 + turn * mix(0.25, 1.1, near);
					float tall = mix(0.62, 0.34, near) * (1.0 + rise * 0.25);
					float mountain = mix(0.34, -0.04, near) + peaks(x * mix(1.5, 1.05, near)) * tall * 0.78;
					float prairie = mix(0.37, 0.06, near) + hills(x * 1.1) * mix(0.035, 0.09, near);
					float top = mix(mountain, prairie, terrain);
					float depth = top - uv.y;
					if (depth < 0.0) continue;

					// Light comes from the left, so slopes facing it catch it
					float e = 0.012;
					float slope = peaks((x + e) * mix(1.5, 1.05, near)) - peaks((x - e) * mix(1.5, 1.05, near));
					float lit = smoothstep(-0.02, 0.05, slope + (noise(x * 22.0 + uv.y * 30.0) - 0.5) * 0.06);
					vec3 stone = mix(mix(horizon, land, 0.45), land * 0.75, near);
					float snowline = smoothstep(0.17, 0.0, depth + (noise(x * 16.0) - 0.5) * 0.12) * (1.0 - terrain);
					vec3 snow = mix(horizon * 1.25, vec3(0.8, 0.88, 0.97), 0.35 * (1.0 - near * 0.7));
					float shade = snowline * (0.35 + 0.65 * lit) * (1.0 - near * 0.55);
					vec3 surface = mix(stone * (0.88 + 0.24 * lit), snow, step(0.5, shade + print * 0.75));

					// Grass on the prairie bends in rows of light
					float gust = noise(x * 6.0 - time * 0.5 + uv.y * 9.0) * noise(uv.y * 60.0 * mix(1.6, 0.7, near));
					surface = mix(surface, horizon * 0.85, step(0.55, gust + print * 0.35) * terrain * 0.45 * (0.4 + near));

					// Mist gathers in the valleys
					float mist = smoothstep(0.05, 0.42, depth) * (1.0 - near) * 0.9;
					color = mix(surface, horizon * 0.95, step(0.5, mist + print * 0.8) * 0.55);
				}

				// Keep the side with the words calm and dark enough to read
				float words = wide > 1.0 ? smoothstep(0.52, 0.1, uv.x) : smoothstep(0.55, 0.25, uv.y);
				color = mix(color, sky * 0.9, words * 0.72);
				gl_FragColor = vec4(color, 1.0);
				#include <colorspace_fragment>
			}
		`
	});
	const screen = new PlaneGeometry(2, 2);

	function mixInto(from: Color[], to: Color[], amount: number) {
		from.forEach((color, index) => color.lerp(to[index], amount));
	}

	useTask((delta) => {
		const { uniforms } = material;
		if (!prefersReducedMotion.current) uniforms.time.value += delta;
		uniforms.turn.value = world.turn;
		uniforms.terrain.value = ease(uniforms.terrain.value, world.terrain, 4, delta);
		uniforms.rise.value = ease(uniforms.rise.value, world.nepal, 2, delta);
		uniforms.resolution.value.set($size.width, $size.height).multiplyScalar(dpr.current);
		uniforms.dot.value = Math.max(2, Math.round(2.5 * dpr.current));

		goal.forEach((color, index) => color.copy(palettes.home[index]));
		const left = Math.floor(world.project);
		const right = Math.min(PROJECTS.length - 1, left + 1);
		const project = palettes.projects[left].map((color, index) =>
			color.clone().lerp(palettes.projects[right][index], world.project - left)
		);
		mixInto(goal, project, world.projects);
		mixInto(goal, palettes.nepal, world.story);
		mixInto(goal, palettes.prairie, smoothstep(0.2, 1, world.terrain));
		mixInto(goal, palettes.printed, world.pages);
		mixInto(goal, palettes.nepal, uniforms.rise.value);
		const amount = 1 - Math.exp(-delta * 5);
		uniforms.sky.value.lerp(goal[0], amount);
		uniforms.horizon.value.lerp(goal[1], amount);
		uniforms.land.value.lerp(goal[2], amount);
	});

	onDestroy(() => {
		material.dispose();
		screen.dispose();
	});
</script>

<T.Mesh geometry={screen} {material} renderOrder={-10} frustumCulled={false} raycast={() => {}} />
