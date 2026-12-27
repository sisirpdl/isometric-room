<script lang="ts">
	import { untrack } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import { OrbitControls } from '@threlte/extras';
	import { MathUtils, Vector3, type OrthographicCamera } from 'three';
	import type { OrbitControls as ThreeOrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
	import { prefersReducedMotion } from 'svelte/motion';
	import { isSceneLoading } from '$lib/stores/loading';
	import { resumePaper, storyProgress } from '$lib/stores/story';
	import { ScrollTrack, SHOTS, stage, type ScrollPosition, type ShotName } from '$lib/stage.svelte';
	import { DRAG_LIMITS, NEPAL_VIEW, OPENING, PAGE_SHOTS, ROOM, type Shot } from '$lib/config/shots';
	import { ROOM_POSITION, ROOM_TURN } from '$lib/config/room';
	import { NARROW_SCREEN } from '$lib/config/screen';
	import { CHAPTERS, MILES, PROJECTS } from '$lib/config/story';
	import { smoothstep, world } from '$lib/world';

	const OPENING_KEY = 'opening-seen';
	const LOOK_AT_MOUNTAINS_S = 1.6;
	const PULL_BACK_S = 3;
	const PULL_BACK_AGAIN_S = 1.4;
	const ROOM_MOVE_S = 1.1;
	const NEPAL_MOVE_S = 1.8;

	/** A camera position that can be blended with another one. */
	interface Pose {
		target: Vector3;
		turn: number;
		tilt: number;
		/** Logarithm of the zoom, because zooming feels even when it multiplies. */
		zoom: number;
		distance: number;
		shift: [number, number];
	}

	const { size } = useThrelte();
	const track = new ScrollTrack();
	const up = new Vector3(0, 1, 0);
	const direction = new Vector3();
	const right = new Vector3();
	const above = new Vector3();
	const center = new Vector3();

	let camera = $state<OrthographicCamera>();
	let controls = $state<ThreeOrbitControls>();
	let controlling = $state(false);

	let current: Pose | undefined;
	/** The pose the camera leaves when the opening ends, or the room opens or closes. */
	let leaving: Pose | undefined;
	let moved = 1;
	let moveSeconds = 1;
	let waited = 0;
	let hurry = false;
	/** Follows stage.drag a little behind, so the room feels like it has weight. */
	const dragged = { turn: 0, tilt: 0 };

	const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

	function toPose(shot: Shot): Pose {
		const { width, height } = size.current;
		const narrow = width < NARROW_SCREEN;
		const area = (narrow ? shot.narrowArea : shot.wideArea) ?? [1, 1];
		const zooms = [(width * area[0]) / shot.width, (height * area[1]) / shot.height];
		return {
			target: new Vector3(...shot.target).applyAxisAngle(up, ROOM_TURN).add(ROOM_POSITION),
			turn: MathUtils.degToRad(shot.turn),
			tilt: MathUtils.degToRad(shot.tilt),
			zoom: Math.log(shot.fit === 'cover' ? Math.max(...zooms) : Math.min(...zooms)),
			distance: shot.distance,
			shift: (narrow ? shot.narrow : shot.wide) ?? [0, 0]
		};
	}

	function blend(a: Pose, b: Pose, t: number): Pose {
		const { lerp } = MathUtils;
		return {
			target: a.target.clone().lerp(b.target, t),
			turn: lerp(a.turn, b.turn, t),
			tilt: lerp(a.tilt, b.tilt, t),
			zoom: lerp(a.zoom, b.zoom, t),
			distance: lerp(a.distance, b.distance, t),
			shift: [lerp(a.shift[0], b.shift[0], t), lerp(a.shift[1], b.shift[1], t)]
		};
	}

	/** Turns the picture by what the visitor dragged, and lets go of it on the way to the next stop. */
	function addDrag(pose: Pose, step: number, travelling: boolean) {
		const { clamp, degToRad, radToDeg } = MathUtils;
		const { drag } = stage;
		if (travelling) {
			const keep = Math.exp(-step * 4);
			drag.turn *= keep;
			drag.tilt *= keep;
		}
		const turn = radToDeg(pose.turn);
		const tilt = radToDeg(pose.tilt);
		drag.turn = clamp(drag.turn, DRAG_LIMITS.turn[0] - turn, DRAG_LIMITS.turn[1] - turn);
		drag.tilt = clamp(drag.tilt, DRAG_LIMITS.tilt[0] - tilt, DRAG_LIMITS.tilt[1] - tilt);
		const follow = prefersReducedMotion.current ? 1 : 1 - Math.exp(-step * 14);
		dragged.turn += (drag.turn - dragged.turn) * follow;
		dragged.tilt += (drag.tilt - dragged.tilt) * follow;
		pose.turn += degToRad(dragged.turn);
		pose.tilt += degToRad(dragged.tilt);
	}

	function apply(pose: Pose) {
		if (!camera) return;
		const { width, height } = size.current;
		const around = pose.turn + ROOM_TURN;
		const zoom = Math.exp(pose.zoom);
		direction.set(
			Math.cos(pose.tilt) * Math.cos(around),
			Math.sin(pose.tilt),
			-Math.cos(pose.tilt) * Math.sin(around)
		);
		right.crossVectors(up, direction).normalize();
		above.crossVectors(direction, right);
		center
			.copy(pose.target)
			.addScaledVector(right, (-pose.shift[0] * width) / zoom)
			.addScaledVector(above, (-pose.shift[1] * height) / zoom);
		camera.position.copy(center).addScaledVector(direction, pose.distance);
		camera.lookAt(center);
		camera.zoom = zoom;
		camera.updateProjectionMatrix();
		world.turn = pose.turn;
		current = pose;
	}

	/** Where the visitor left the camera after dragging the room around. */
	function poseFromControls(): Pose | undefined {
		if (!camera || !controls) return current;
		direction.copy(camera.position).sub(controls.target);
		const distance = direction.length();
		const turn = Math.atan2(-direction.z, direction.x) - ROOM_TURN;
		const home = MathUtils.degToRad(ROOM.turn);
		return {
			target: controls.target.clone(),
			// Take the short way home
			turn: MathUtils.euclideanModulo(turn - home + Math.PI, Math.PI * 2) - Math.PI + home,
			tilt: Math.asin(direction.y / distance),
			zoom: Math.log(camera.zoom),
			distance,
			shift: [0, 0]
		};
	}

	function leave(from: Pose | undefined, seconds: number) {
		leaving = from;
		moved = 0;
		moveSeconds = prefersReducedMotion.current ? 0.001 : seconds;
	}

	function seenBefore() {
		try {
			const seen = sessionStorage.getItem(OPENING_KEY) !== null;
			sessionStorage.setItem(OPENING_KEY, '1');
			return seen;
		} catch {
			return false;
		}
	}

	export function goHome() {
		if (stage.mode !== 'room') return;
		const from = controlling ? poseFromControls() : current;
		controlling = false;
		leave(from, ROOM_MOVE_S);
	}

	// Clicking the map turns the room to Nepal, and closing the note turns it back.
	let lastNepal = false;
	$effect.pre(() => {
		const { nepal } = stage;
		untrack(() => {
			if (nepal === lastNepal) return;
			lastNepal = nepal;
			leave(controlling ? poseFromControls() : current, NEPAL_MOVE_S);
			controlling = false;
			stage.drag = { turn: 0, tilt: 0 };
			Object.assign(dragged, stage.drag);
		});
	});

	/** Tells the rest of the scene where the visitor is on the page. */
	function describe({ from, travel, project, chapter }: ScrollPosition) {
		const onPage = stage.mode === 'page' && !stage.nepal;
		/** Grows as the camera arrives at a stop, and shrinks as it leaves. */
		const at = (name: ShotName) => {
			const index = SHOTS.indexOf(name);
			if (from === index) return 1 - smoothstep(0, 0.4, travel);
			return from === index - 1 ? smoothstep(0.55, 1, travel) : 0;
		};
		world.project = project;
		world.projects = onPage ? at('monitor') : 0;
		stage.building = world.projects > 0.4;
		world.pages = onPage ? at('printer') : 0;
		world.words = onPage || stage.mode === 'opening' ? at('home') : 0;

		// The land changes halfway between two stops, and halfway between two cards
		const stop = SHOTS[travel < 0.5 ? from : from + 1];
		world.place = 'himalaya';
		if (!stage.nepal && stop === 'monitor') world.place = PROJECTS[Math.round(project)].place;
		if (!stage.nepal && stop === 'map') world.place = CHAPTERS[Math.round(chapter)].place;
		if (!stage.nepal && stop === 'printer') world.place = 'chicago';
		world.snow = stage.nepal || (stop === 'map' && world.place === 'himalaya') ? 1 : 0;

		const before = Math.floor(chapter);
		const after = Math.min(before + 1, MILES.length - 1);
		const miles =
			MILES[before] + (MILES[after] - MILES[before]) * smoothstep(0, 1, chapter - before);
		stage.miles = onPage && stop === 'map' ? Math.round(miles) : null;
	}

	let lastMode = stage.mode;
	$effect.pre(() => {
		const mode = stage.mode;
		untrack(() => {
			if (mode === lastMode) return;
			if (mode === 'room') {
				leave(current, ROOM_MOVE_S);
				stage.drag = { turn: 0, tilt: 0 };
				Object.assign(dragged, stage.drag);
			}
			if (mode === 'page' && lastMode === 'room') {
				leave(controlling ? poseFromControls() : current, ROOM_MOVE_S);
				controlling = false;
			}
			lastMode = mode;
		});
	});

	// The page's height changes when fonts load or the window is resized.
	$effect(() => {
		const observer = new ResizeObserver(() => track.measure());
		observer.observe(document.body);
		track.measure();
		return () => observer.disconnect();
	});

	const returning = seenBefore();

	useTask((delta) => {
		const step = Math.min(delta, 0.1);
		if (controlling) {
			world.turn = camera ? Math.atan2(-camera.position.z, camera.position.x) - ROOM_TURN : 0;
			return;
		}

		const scroll = track.update(step, prefersReducedMotion.current);
		describe(scroll);
		storyProgress.set(scroll.chapter);
		resumePaper.set(stage.mode === 'room' ? 0 : scroll.read.printer);

		if (stage.mode === 'opening') {
			apply(toPose(OPENING));
			waited += step;
			const wait = returning || hurry || window.scrollY > 0 ? 0 : LOOK_AT_MOUNTAINS_S;
			if ($isSceneLoading || waited < wait) return;
			stage.mode = 'page';
			lastMode = 'page';
			leave(current, returning || hurry ? PULL_BACK_AGAIN_S : PULL_BACK_S);
		}

		let goal: Pose;
		if (stage.nepal) {
			goal = toPose({ ...(stage.mode === 'room' ? ROOM : PAGE_SHOTS.home), ...NEPAL_VIEW });
		} else if (stage.mode === 'room') {
			goal = toPose(ROOM);
		} else {
			const from = toPose(PAGE_SHOTS[SHOTS[scroll.from]]);
			const next = SHOTS[scroll.from + 1];
			// Without motion, the camera cuts from one shot to the next.
			const travel = prefersReducedMotion.current
				? Math.round(scroll.travel)
				: smooth(scroll.travel);
			goal = next ? blend(from, toPose(PAGE_SHOTS[next]), travel) : from;
			addDrag(goal, step, scroll.travel > 0 && scroll.travel < 1);
		}

		if (leaving && moved < 1) {
			// A visitor who starts scrolling does not want to watch the opening.
			const speed = !stage.revealed && (hurry || window.scrollY > 0) ? 2.5 : 1;
			moved = Math.min(1, moved + (step / moveSeconds) * speed);
			goal = blend(leaving, goal, smooth(moved));
		}
		if (moved > 0.55) stage.revealed = true;
		if (stage.revealed) world.open = Math.min(1, world.open + step);
		apply(goal);

		if (stage.mode === 'room' && !stage.nepal && moved >= 1) controlling = true;
	});

	const skip = () => (hurry = true);
	const roomCenter = $derived($size && toPose(ROOM).target.toArray());
</script>

<svelte:window onpointerdown={skip} onkeydown={skip} />

<T.OrthographicCamera
	makeDefault
	near={0.01}
	far={16}
	oncreate={(ref) => {
		camera = ref;
		apply(toPose(OPENING));
	}}
>
	{#if controlling}
		<OrbitControls
			bind:ref={controls}
			target={roomCenter}
			enableDamping
			dampingFactor={0.05}
			rotateSpeed={1.5}
		/>
	{/if}
</T.OrthographicCamera>
