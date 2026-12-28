<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import {
		Matrix3,
		Matrix4,
		PlaneGeometry,
		ShaderMaterial,
		SRGBColorSpace,
		Texture,
		TextureLoader,
		Vector2
	} from 'three';
	import { prefersReducedMotion } from 'svelte/motion';
	import { NARROW_SCREEN } from '$lib/config/screen';
	import { air } from '$lib/monastery/life';
	import type { Monastery } from '$lib/monastery/monastery';
	import picture from '$lib/monastery/picture.webp';
	import { view } from '$lib/monastery/view.svelte';
	import { ringBell } from '$lib/sounds';
	import { stage } from '$lib/stage.svelte';
	import { ease, world } from '$lib/world';

	interface Props {
		/** The mountains are ready, or could not load. Either way the room may load now. */
		onready: () => void;
	}
	let { onready }: Props = $props();

	/** The mountains as real 3D. Until they have loaded, a picture of the same view stands in. */
	let monastery: Monastery | undefined;
	let gone = false;

	const { size, renderer, dpr } = useThrelte();
	const material = new ShaderMaterial({
		depthTest: false,
		depthWrite: false,
		uniforms: {
			still: { value: new Texture() },
			live: { value: null },
			ready: { value: 0 },
			alive: { value: 0 },
			/** Half the width and height of the view, and which way it looks. */
			reach: { value: new Vector2(1, 1) },
			facing: { value: new Matrix3() },
			blur: { value: 0 },
			words: { value: 1 },
			narrow: { value: 0 },
			aspect: air.aspect
		},
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = vec4(position.xy, 1.0, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform sampler2D still, live;
			uniform float ready, alive, blur, words, narrow, aspect;
			uniform vec2 reach;
			uniform mat3 facing;
			varying vec2 vUv;

			vec3 look(vec2 uv) {
				vec3 color = vec3(0.0);
				if (alive < 1.0) {
					// The picture was taken straight ahead with a view of 62 by 53 degrees
					vec3 way = facing * vec3((uv * 2.0 - 1.0) * reach, -1.0);
					vec2 at = way.xy / -way.z / vec2(0.6, 0.5) * 0.5 + 0.5;
					color = texture2D(still, clamp(at, 0.002, 0.998)).rgb;
				}
				if (alive > 0.0) color = mix(color, texture2D(live, uv).rgb, alive);
				return color;
			}

			/** Brings out the edges in the pictures, which are a little softer than the screen. */
			vec3 sharpen(vec3 color) {
				const vec3 LIGHT = vec3(0.3, 0.6, 0.1);
				vec2 texel = 1.0 / vec2(textureSize(live, 0));
				vec3 around = texture2D(live, vUv + texel * vec2(1.0, 0.4)).rgb;
				around += texture2D(live, vUv + texel * vec2(-0.4, 1.0)).rgb;
				around += texture2D(live, vUv + texel * vec2(-1.0, -0.4)).rgb;
				around += texture2D(live, vUv + texel * vec2(0.4, -1.0)).rgb;
				float soft = dot(around, LIGHT) * 0.25;
				float edge = (dot(color, LIGHT) - soft) / (soft + 0.03);
				return color * (1.0 + clamp(edge * 0.9, -0.3, 0.3));
			}

			void main() {
				vec3 color = look(vUv);
				if (alive >= 1.0 && blur < 0.01) color = sharpen(color);
				if (blur > 0.01) {
					for (int i = 1; i < 24; i++) {
						float way = float(i) * 2.39996;
						vec2 off = vec2(cos(way), sin(way) * aspect) * sqrt(float(i) / 24.0) * 0.011 * blur;
						color += look(vUv + off);
					}
					color = color / 24.0 * (1.0 - blur * 0.32);
				}
				color = mix(vec3(0.007, 0.012, 0.035), color, ready);

				// Words sit straight on the picture, so it darkens behind them
				float beside = 1.0 - smoothstep(0.2, 0.55, vUv.x);
				float below = smoothstep(0.52, 0.2, vUv.y);
				float shade = mix(beside, below, narrow) * words;
				color = mix(vec3(0.004, 0.006, 0.022), color, pow(1.0 - shade * 0.62, 2.2));
				gl_FragColor = vec4(color, 1.0);
				#include <colorspace_fragment>
			}
		`
	});
	const plane = new PlaneGeometry(2, 2);

	const loader = new TextureLoader();
	loader.load(picture, (texture) => {
		texture.colorSpace = SRGBColorSpace;
		material.uniforms.still.value = texture;
		shown = true;
	});
	let shown = false;

	async function build() {
		const { loadMonastery } = await import('$lib/monastery/monastery');
		// Phones and tablets have less memory, so some textures are smaller there
		const built = await loadMonastery(matchMedia('(pointer: coarse)').matches);
		if (gone) return built.dispose();
		monastery = built;
		material.uniforms.live.value = built.target.texture;
	}
	build()
		.catch(() => console.warn('Could not load the 3D mountains'))
		.finally(() => onready());

	/** Fingers and mouse buttons that are down on the mountains, by pointer. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- nothing on the page is drawn from it
	const fingers = new Map<number, { x: number; y: number }>();
	/** How far they moved. A small number still counts as a click. */
	let travelled = 0;
	const CLICK_PX = 8;

	const share = (event: { clientX: number; clientY: number }): [number, number] => [
		(event.clientX / window.innerWidth) * 2 - 1,
		1 - (event.clientY / window.innerHeight) * 2
	];
	const playing = (event: Event) =>
		stage.mode === 'monastery' && !(event.target as Element).closest?.('a, button');

	function press(event: PointerEvent) {
		if (!playing(event) || event.button !== 0) return;
		fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
		if (fingers.size === 1) travelled = 0;
	}

	let looked = 0;
	const LOOK_MS = 90;
	const LABELS = { bell: 'Ring the bell', lamps: 'Light the lamps', snow: '' };

	function move(event: PointerEvent) {
		if (stage.mode !== 'monastery') return;
		const [x, y] = share(event);
		if (event.pointerType === 'mouse' || fingers.has(event.pointerId)) {
			const speed = Math.hypot(event.movementX, event.movementY);
			air.wind.value = Math.min(1.6, air.wind.value + speed * 0.02);
			air.pointer.value.set(x, y);
		}
		const finger = fingers.get(event.pointerId);
		if (!finger) {
			if (event.pointerType !== 'mouse' || event.timeStamp - looked < LOOK_MS) return;
			looked = event.timeStamp;
			const at = playing(event) ? monastery?.whatIsAt(x, y) : undefined;
			view.label = at ? LABELS[at] : '';
			return;
		}
		view.label = '';
		const others = [...fingers].filter(([id]) => id !== event.pointerId).map(([, at]) => at);
		if (others[0]) {
			// Two fingers zoom
			const before = Math.hypot(finger.x - others[0].x, finger.y - others[0].y);
			const now = Math.hypot(event.clientX - others[0].x, event.clientY - others[0].y);
			if (before > 0) view.zoomAt(now / before, x, y);
			travelled = Infinity;
		} else {
			const [dx, dy] = [event.clientX - finger.x, event.clientY - finger.y];
			travelled += Math.hypot(dx, dy);
			if (travelled > CLICK_PX) view.drag(dx, dy, window.innerHeight);
		}
		finger.x = event.clientX;
		finger.y = event.clientY;
	}

	function release(event: PointerEvent) {
		if (!fingers.delete(event.pointerId) || event.type === 'pointercancel') return;
		if (travelled > CLICK_PX || !playing(event)) return;
		if (monastery?.touch(...share(event)) === 'bell') ringBell();
	}

	function zoom(event: WheelEvent) {
		if (!playing(event)) return;
		event.preventDefault();
		const pixels = event.deltaY * (event.deltaMode === 1 ? 30 : 1);
		// A pinch on a trackpad arrives as small wheel steps
		view.zoomAt(Math.exp(-pixels * (event.ctrlKey ? 0.01 : 0.0015)), ...share(event));
	}

	const STEP = 2;
	const KEYS: Record<string, () => void> = {
		ArrowLeft: () => view.look(view.goal.turn + STEP, view.goal.tilt),
		ArrowRight: () => view.look(view.goal.turn - STEP, view.goal.tilt),
		ArrowUp: () => view.look(view.goal.turn, view.goal.tilt + STEP),
		ArrowDown: () => view.look(view.goal.turn, view.goal.tilt - STEP),
		'+': () => view.zoomAt(1.25, 0, 0),
		'=': () => view.zoomAt(1.25, 0, 0),
		'-': () => view.zoomAt(0.8, 0, 0)
	};
	function key(event: KeyboardEvent) {
		if (stage.mode !== 'monastery' || event.ctrlKey || event.metaKey || event.altKey) return;
		if (!KEYS[event.key]) return;
		event.preventDefault();
		KEYS[event.key]();
	}

	$effect(() => {
		// Svelte's own wheel listeners cannot stop the browser from zooming the page
		window.addEventListener('wheel', zoom, { passive: false });
		return () => window.removeEventListener('wheel', zoom);
	});
	$effect(() => {
		if (stage.mode !== 'room') return;
		view.label = '';
		// Whoever closes the room sees it go back into the shrine
		view.goHome();
	});

	/** Draws with fewer dots on a device that cannot keep up. */
	const SLOW_FRAME_S = 0.045;
	const FRAMES_WATCHED = 40;
	const FEWEST_DOTS = 1.25;
	let watched = 0;
	let spent = 0;
	function keepUp(delta: number) {
		// A long pause means that the page was hidden or still loading
		if (!shown || !monastery || delta > 0.5) return;
		spent += delta;
		if (++watched < FRAMES_WATCHED) return;
		if (spent / watched > SLOW_FRAME_S && dpr.current > FEWEST_DOTS)
			dpr.set(Math.max(FEWEST_DOTS, dpr.current * 0.75));
		watched = spent = 0;
	}

	const facing = new Matrix4();
	const sway = { x: 0, y: 0 };
	useTask((delta) => {
		keepUp(delta);
		const step = Math.min(delta, 0.1);
		const calm = prefersReducedMotion.current;
		const open = stage.mode === 'room';
		const { width, height } = $size;
		const narrow = width < NARROW_SCREEN;
		const { ready, alive, reach, blur, words, facing: turned, narrow: small } = material.uniforms;

		view.resize(width / Math.max(1, height), narrow);
		view.update(step, open, calm);
		if (!calm) air.time.value += step;
		air.bell.value += step;
		air.wind.value *= Math.exp(-step * 2.2);
		if (shown) ready.value = ease(ready.value, 1, 4, step);
		small.value = narrow ? 1 : 0;
		words.value = ease(words.value, open || view.away ? 0 : 1, 4, step);
		// Turned to Nepal, the mountains outside come into focus
		blur.value = ease(blur.value, open && !stage.nepal ? 1 : 0, 3, step);

		if (monastery) {
			const { x, y } = air.pointer.value;
			const follow = calm || open || Math.abs(y) > 1 ? 0 : 1;
			const drift = calm ? 0 : Math.sin(air.time.value * 0.2) * 0.12;
			sway.x = ease(sway.x, follow * x * 0.35 + drift, 2.5, step);
			sway.y = ease(sway.y, follow * y, 2.5, step);
			monastery.draw(renderer, view, sway, step, blur.value > 0.97 && world.open >= 1);
			alive.value = Math.min(1, alive.value + step / 0.9);
			facing.copy(monastery.camera.matrixWorld);
		} else {
			facing.makeRotationFromEuler(view.euler);
		}
		turned.value.setFromMatrix4(facing);
		reach.value.set(view.wide / view.zoom, view.tall / view.zoom);
	});

	onDestroy(() => {
		gone = true;
		monastery?.dispose();
		material.uniforms.still.value.dispose();
		material.dispose();
		plane.dispose();
	});
</script>

<svelte:window
	onpointerdown={press}
	onpointermove={move}
	onpointerup={release}
	onpointercancel={release}
	onkeydown={key}
/>

<T.Mesh geometry={plane} {material} renderOrder={-10} frustumCulled={false} raycast={() => {}} />
