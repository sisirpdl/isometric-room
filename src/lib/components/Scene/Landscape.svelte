<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import {
		DataTexture,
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
	import type { Monastery } from '$lib/monastery/monastery';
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
	const REST: Place[] = ['himalaya', 'rushmore', 'prairie', 'chicago'];
	/** The new places, only on the test page (/?monastery) until they are approved. */
	const testing = new URLSearchParams(location.search).has('monastery');
	const FILES: Partial<Record<Place, string>> = testing
		? { nepal: 'monastery', rushmore: 'rushmore_snow', chicago: 'chicago_snow' }
		: {};
	const CHANGE_S = 1.1;
	/** Where the landmark is, from 0 (left) to 1 (right), so tall screens can show it. */
	const LANDMARK: Partial<Record<Place, number>> = {
		himalaya: 0.37,
		nepal: testing ? 0.44 : 0.25,
		prairie: 0.18,
		rushmore: 0.57,
		chicago: 0.34
	};

	interface Picture {
		color: Texture;
		near: Texture;
		/** What moves: red is water, green is prayer flags. */
		motion: Texture;
	}
	const loader = new TextureLoader();
	const still = new DataTexture(new Uint8Array(4), 1, 1);
	still.needsUpdate = true;
	const places: Partial<Record<Place, Picture>> = {};
	let gone = false;

	async function load(place: Place) {
		const file = FILES[place] ?? place;
		const moves = url(`${file}_motion`) ?? url(`${place}_motion`);
		const [color, near, motion] = await Promise.all([
			loader.loadAsync(url(file)),
			loader.loadAsync(url(`${file}_near`)),
			moves ? loader.loadAsync(moves) : still
		]);
		color.colorSpace = SRGBColorSpace;
		near.colorSpace = NoColorSpace;
		motion.colorSpace = NoColorSpace;
		if (gone) return [color, near, motion].forEach((texture) => texture.dispose());
		places[place] = { color, near, motion };
	}

	/** The monastery as real 3D models. It takes the place of its own picture once it has loaded. */
	let monastery: Monastery | undefined;
	async function build() {
		// Phones keep the picture: they show a narrow slice, and the models need a lot of memory
		if (window.innerWidth < NARROW_SCREEN) return;
		const { loadMonastery } = await import('$lib/monastery/monastery');
		const built = await loadMonastery();
		if (gone) return built.dispose();
		const picture = places.nepal;
		monastery = built;
		places.nepal = { color: built.target.texture, near: still, motion: still };
		if (shown === 'nepal') shown = undefined;
		else picture?.color.dispose();
	}

	// The village comes first. The others wait until the room itself has arrived.
	load('nepal').then(show);
	const stopWaiting = isSceneLoading.subscribe(async (loading) => {
		if (loading) return;
		if (testing) await build().catch(() => console.warn('Could not load the 3D monastery'));
		for (const place of REST) {
			if (gone) return;
			await load(place).catch(() => console.warn(`Could not load the picture of ${place}`));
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
			fromMotion: { value: still },
			toMotion: { value: still },
			time: { value: 0 },
			fromFocus: { value: 0.5 },
			toFocus: { value: 0.5 },
			change: { value: 1 },
			ready: { value: 0 },
			slide: { value: new Vector2() },
			screen: { value: 16 / 9 },
			beside: { value: 1 },
			words: { value: 1 },
			reading: { value: 1 }
		},
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = vec4(position.xy, 1.0, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform sampler2D fromColor, fromNear, toColor, toNear, fromMotion, toMotion;
			uniform float fromFocus, toFocus, change, ready, screen, words, reading, beside, time;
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
			vec3 look(sampler2D color, sampler2D near, sampler2D motion, vec2 uv) {
				float close = texture2D(near, uv + slide * 0.35).r;
				vec2 at = uv + slide * (0.18 + close);
				vec2 amount = texture2D(motion, at).rg;

				// Ripples drift to the right across the water, and catch the light now and then
				float swell = sin(at.x * 55.0 - time * 1.1 + sin(at.y * 130.0 + time * 0.4) * 1.6);
				float ripple = sin(at.y * 520.0 + swell * 2.0 - time * 1.7);
				at += vec2(ripple * 0.0018 + swell * 0.002, swell * 0.0024) * amount.r;
				float glint = smoothstep(0.8, 1.0, ripple) * smoothstep(0.2, 1.0, swell);

				// The wind runs along the ropes, so each flag moves a little after the one before
				float wind = sin(at.x * 85.0 - time * 3.6) + 0.45 * sin(at.x * 210.0 - time * 6.1);
				at.y += wind * (0.7 + 0.3 * sin(time * 0.5)) * 0.0034 * amount.g;
				return texture2D(color, at).rgb * (1.0 + glint * amount.r * 1.4);
			}

			void main() {
				// The new place comes from the horizon towards the visitor
				vec2 uv = cover(vUv, 1.0 + (1.0 - change) * 0.05, toFocus);
				float close = texture2D(toNear, uv).r;
				float show = smoothstep(0.0, 0.35, change * 1.35 - close);
				vec3 color = mix(
					look(fromColor, fromNear, fromMotion, cover(vUv, 1.0 + change * 0.08, fromFocus)),
					look(toColor, toNear, toMotion, uv),
					show
				);
				color = mix(vec3(0.007, 0.03, 0.1), color, ready);

				// Words sit straight on the picture, so it darkens behind them. On phones only the
				// opening needs this: the other words pass over everything and carry their own shade.
				float side = beside > 0.5 ? 1.0 - smoothstep(0.28, 0.62, vUv.x) : smoothstep(0.62, 0.3, vUv.y) * words;
				color = mix(vec3(0.002, 0.01, 0.028), color, pow(1.0 - side * reading * 0.66, 2.2));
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
		if (next.color !== monastery?.target.texture) renderer.initTexture(next.color);
		uniforms.fromColor.value = uniforms.toColor.value;
		uniforms.fromNear.value = uniforms.toNear.value;
		uniforms.fromFocus.value = uniforms.toFocus.value;
		uniforms.toFocus.value = LANDMARK[world.place] ?? 0.5;
		uniforms.fromMotion.value = uniforms.toMotion.value;
		uniforms.toMotion.value = next.motion;
		uniforms.toColor.value = next.color;
		uniforms.toNear.value = next.near;
		uniforms.change.value =
			uniforms.fromColor.value !== empty && !prefersReducedMotion.current ? 0 : 1;
		shown = world.place;
	}

	const pointer = new Vector2();
	/** Where the camera stands in front of the monastery, from -1 to 1. */
	const walk = new Vector2();
	function lookAround(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		pointer.set(event.clientX / window.innerWidth - 0.5, event.clientY / window.innerHeight - 0.5);
	}

	useTask((delta) => {
		const { change, ready, slide, screen, words, reading, beside, time } = material.uniforms;
		// One change finishes before the next begins, so scrolling fast never jumps
		if (change.value >= 1) show();
		else change.value = Math.min(1, change.value + Math.min(delta, 0.1) / CHANGE_S);
		if (shown) ready.value = ease(ready.value, 1, 4, delta);
		words.value = ease(words.value, world.words, 5, delta);
		reading.value = ease(reading.value, world.reading, 5, delta);
		beside.value = $size.width >= NARROW_SCREEN ? 1 : 0;
		screen.value = $size.width / Math.max(1, $size.height);

		const calm = prefersReducedMotion.current;
		if (!calm) time.value += delta;
		// The room rests at about -0.5 radians. Turning further than this would show the edge.
		const turn = Math.max(-1, Math.min(1, (world.turn + 0.5) * 1.4));
		const x = calm ? 0 : turn * 0.03 + pointer.x * 0.012;
		const y = calm ? 0 : -pointer.y * 0.008;
		if (monastery && (shown === 'nepal' || change.value < 1)) {
			// Scrolling, turning the room and moving the mouse all walk the camera sideways
			const scrolled = Math.min(1, window.scrollY / window.innerHeight);
			const sway = Math.sin(time.value * 0.2) * 0.25;
			const goal = calm ? 0 : turn * 0.5 + pointer.x * 1.1 + scrolled * 0.7 + sway;
			walk.x = ease(walk.x, Math.max(-1, Math.min(1, goal)), 3, delta);
			walk.y = ease(walk.y, calm ? 0 : -pointer.y, 3, delta);
			monastery.draw(renderer, walk.x, walk.y, time.value);
		}
		slide.value.set(ease(slide.value.x, x, 5, delta), ease(slide.value.y, y, 5, delta));
	});

	onDestroy(() => {
		gone = true;
		stopWaiting();
		material.dispose();
		plane.dispose();
		still.dispose();
		monastery?.dispose();
		Object.values(places).forEach(({ color, near, motion }) => {
			color.dispose();
			near.dispose();
			motion.dispose();
		});
	});
</script>

<svelte:window onpointermove={lookAround} />

<T.Mesh geometry={plane} {material} renderOrder={-10} frustumCulled={false} raycast={() => {}} />
