<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import {
		NoColorSpace,
		PlaneGeometry,
		ShaderMaterial,
		SRGBColorSpace,
		Texture,
		TextureLoader,
		Vector2
	} from 'three';
	import { prefersReducedMotion } from 'svelte/motion';
	import { NARROW_SCREEN } from '$lib/config/screen';
	import type { Place } from '$lib/config/story';
	import { isSceneLoading } from '$lib/stores/loading';
	import { ease, world } from '$lib/world';

	/**
	 * The land outside the room. Every place is a picture made in Blender,
	 * with a second small picture that says how near each part is, so near ground slides further than far mountains when the room turns.
	 */
	const pictures = import.meta.glob<string>('../../images/places/*.webp', {
		eager: true,
		import: 'default',
		query: '?url'
	});
	const url = (name: string) => pictures[`../../images/places/${name}.webp`];
	const REST: Place[] = ['nepal', 'prairie', 'chicago'];
	const CHANGE_S = 1.1;
	/** Where the landmark is, from 0 (left) to 1 (right), so tall screens can show it. */
	const LANDMARK: Partial<Record<Place, number>> = {
		himalaya: 0.37,
		nepal: 0.25,
		prairie: 0.18,
		chicago: 0.34
	};

	/** What moves in the village: red is water, green is prayer flags. */
	const MOVING: Place = 'nepal';

	interface Picture {
		color: Texture;
		near: Texture;
	}
	const loader = new TextureLoader();
	const places: Partial<Record<Place, Picture>> = {};
	let gone = false;

	async function load(place: Place) {
		const [color, near] = await Promise.all([
			loader.loadAsync(url(place)),
			loader.loadAsync(url(`${place}_near`))
		]);
		color.colorSpace = SRGBColorSpace;
		near.colorSpace = NoColorSpace;
		if (gone) return [color, near].forEach((texture) => texture.dispose());
		places[place] = { color, near };
	}

	async function loadMotion() {
		const motion = await loader.loadAsync(url(`${MOVING}_motion`));
		if (gone) return motion.dispose();
		motion.colorSpace = NoColorSpace;
		material.uniforms.motion.value = motion;
	}

	// The mountains come first. The others wait until the room itself has arrived.
	load('himalaya').then(show);
	const stopWaiting = isSceneLoading.subscribe(async (loading) => {
		if (loading) return;
		for (const place of REST) {
			if (gone) return;
			await load(place).catch(() => console.warn(`Could not load the picture of ${place}`));
			if (place === MOVING) loadMotion().catch(() => console.warn('The village will not move'));
		}
	});

	const { size, renderer } = useThrelte();
	const empty = new Texture();
	const material = new ShaderMaterial({
		depthTest: false,
		depthWrite: false,
		uniforms: {
			fromColor: { value: empty },
			fromNear: { value: empty },
			toColor: { value: empty },
			toNear: { value: empty },
			motion: { value: empty },
			fromMoves: { value: 0 },
			toMoves: { value: 0 },
			time: { value: 0 },
			fromFocus: { value: 0.5 },
			toFocus: { value: 0.5 },
			change: { value: 1 },
			ready: { value: 0 },
			slide: { value: new Vector2() },
			screen: { value: 16 / 9 },
			words: { value: 1 },
			reading: { value: 0 }
		},
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = vec4(position.xy, 1.0, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform sampler2D fromColor, fromNear, toColor, toNear, motion;
			uniform float fromFocus, toFocus, change, ready, screen, words, reading;
			uniform float fromMoves, toMoves, time;
			uniform vec2 slide;
			varying vec2 vUv;

			// Fills the screen with a 16 by 9 picture, a little larger than needed so it can slide
			vec2 cover(vec2 uv, float zoom, float focus) {
				vec2 fit = screen > 16.0 / 9.0 ? vec2(1.0, (16.0 / 9.0) / screen) : vec2(screen / (16.0 / 9.0), 1.0);
				vec2 area = fit * 0.9 / zoom;
				// A tall screen sees a narrow slice of the picture, so it looks at the landmark
				float x = clamp(focus, area.x * 0.5 + 0.05, 0.95 - area.x * 0.5);
				return vec2(area.x < 0.89 ? x : 0.5, 0.5) + (uv - 0.5) * area;
			}
			vec3 look(sampler2D color, sampler2D near, float moves, vec2 uv) {
				float close = texture2D(near, uv + slide * 0.35).r;
				vec2 at = uv + slide * (0.18 + close);
				vec2 amount = texture2D(motion, at).rg * moves;

				// Ripples drift to the right across the water, and catch the light now and then
				float swell = sin(at.x * 55.0 - time * 1.1 + sin(at.y * 130.0 + time * 0.4) * 1.6);
				float ripple = sin(at.y * 520.0 + swell * 2.0 - time * 1.7);
				at += vec2(ripple * 0.0016 + swell * 0.0012, swell * 0.0016) * amount.r;
				float glint = smoothstep(0.8, 1.0, ripple) * smoothstep(0.2, 1.0, swell);

				// The wind runs along the ropes, so each flag moves a little after the one before
				float wind = sin(at.x * 85.0 - time * 3.6) + 0.45 * sin(at.x * 210.0 - time * 6.1);
				at.y += wind * (0.7 + 0.3 * sin(time * 0.5)) * 0.0034 * amount.g;
				return texture2D(color, at).rgb + vec3(0.2, 0.19, 0.16) * glint * amount.r;
			}

			void main() {
				// The new place comes from the horizon towards the visitor
				vec2 uv = cover(vUv, 1.0 + (1.0 - change) * 0.05, toFocus);
				float close = texture2D(toNear, uv).r;
				float show = smoothstep(0.0, 0.35, change * 1.35 - close);
				vec3 color = mix(
					look(fromColor, fromNear, fromMoves, cover(vUv, 1.0 + change * 0.08, fromFocus)),
					look(toColor, toNear, toMoves, uv),
					show
				);
				color = mix(vec3(0.007, 0.03, 0.1), color, ready);

				// The opening words sit straight on the picture, so it darkens behind them
				float side = screen > 1.0 ? smoothstep(0.62, 0.05, vUv.x) : smoothstep(0.62, 0.3, vUv.y);
				color = mix(color, vec3(0.006, 0.026, 0.085), side * words * 0.8);
				// So do the projects, the story and the resume, beside the room
				float shade = (1.0 - smoothstep(0.28, 0.62, vUv.x)) * reading * 0.76;
				color = mix(vec3(0.002, 0.01, 0.028), color, pow(1.0 - shade, 2.2));
				gl_FragColor = vec4(color, 1.0);
				#include <colorspace_fragment>
			}
		`
	});
	const plane = new PlaneGeometry(2, 2);

	let shown: Place | undefined;
	function show() {
		const next = places[world.place];
		if (!next || shown === world.place) return;
		const { uniforms } = material;
		// Uploading a large picture mid-frame would make the scroll stutter once
		renderer.initTexture(next.color);
		uniforms.fromColor.value = uniforms.toColor.value;
		uniforms.fromNear.value = uniforms.toNear.value;
		uniforms.fromFocus.value = uniforms.toFocus.value;
		uniforms.toFocus.value = LANDMARK[world.place] ?? 0.5;
		uniforms.fromMoves.value = uniforms.toMoves.value;
		uniforms.toMoves.value = world.place === MOVING ? 1 : 0;
		uniforms.toColor.value = next.color;
		uniforms.toNear.value = next.near;
		uniforms.change.value = shown && !prefersReducedMotion.current ? 0 : 1;
		shown = world.place;
	}

	const pointer = new Vector2();
	function lookAround(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		pointer.set(event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5);
	}

	useTask((delta) => {
		const { change, ready, slide, screen, words, reading, time } = material.uniforms;
		// One change finishes before the next begins, so scrolling fast never jumps
		if (change.value >= 1) show();
		else change.value = Math.min(1, change.value + Math.min(delta, 0.1) / CHANGE_S);
		if (shown) ready.value = ease(ready.value, 1, 4, delta);
		words.value = ease(words.value, world.words, 5, delta);
		// On phones the words carry their own shade, because they pass over the room
		const beside = $size.width >= NARROW_SCREEN;
		reading.value = ease(reading.value, beside ? world.reading : 0, 5, delta);
		screen.value = $size.width / Math.max(1, $size.height);

		const still = prefersReducedMotion.current;
		if (!still) time.value += delta;
		// The room rests at about -0.5 radians. Turning further than this would show the edge.
		const turn = Math.max(-1, Math.min(1, (world.turn + 0.5) * 1.4));
		const x = still ? 0 : turn * 0.03 + pointer.x * 0.012;
		const y = still ? 0 : -pointer.y * 0.008;
		slide.value.set(ease(slide.value.x, x, 5, delta), ease(slide.value.y, y, 5, delta));
	});

	onDestroy(() => {
		gone = true;
		stopWaiting();
		material.dispose();
		plane.dispose();
		material.uniforms.motion.value.dispose();
		Object.values(places).forEach(({ color, near }) => {
			color.dispose();
			near.dispose();
		});
	});
</script>

<svelte:window onpointermove={lookAround} />

<T.Mesh geometry={plane} {material} renderOrder={-10} frustumCulled={false} raycast={() => {}} />
