<script lang="ts">
	import { untrack } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import { OrbitControls } from '@threlte/extras';
	import { MathUtils, Vector3, type OrthographicCamera } from 'three';
	import type { OrbitControls as ThreeOrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
	import { prefersReducedMotion } from 'svelte/motion';
	import { stage } from '$lib/stage.svelte';
	import { CLOSED, NEPAL, ROOM, type Shot } from '$lib/config/shots';
	import { ROOM_POSITION, ROOM_TURN } from '$lib/config/room';
	import { world } from '$lib/world';

	const OPEN_S = 1.9;
	const CLOSE_S = 1.5;
	const HOME_S = 1.1;
	const NEPAL_S = 1.8;

	/** A camera position that can be blended with another one. */
	interface Pose {
		target: Vector3;
		turn: number;
		tilt: number;
		/** Logarithm of the zoom, because zooming feels even when it multiplies. */
		zoom: number;
		distance: number;
		/** 0 in the middle of the screen, 1 on the window of the monastery. */
		away: number;
	}

	const { size } = useThrelte();
	const up = new Vector3(0, 1, 0);
	const direction = new Vector3();
	const right = new Vector3();
	const above = new Vector3();
	const center = new Vector3();

	let camera = $state<OrthographicCamera>();
	let controls = $state<ThreeOrbitControls>();
	/** The visitor turns the room, so the rig lets go of the camera. */
	let controlling = $state(false);

	let current: Pose | undefined;
	/** The pose the camera leaves when the room opens, closes or turns to Nepal. */
	let leaving: Pose | undefined;
	let moved = 1;
	let moveSeconds = 1;

	const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

	function toPose(shot: Shot): Pose {
		const { width, height } = size.current;
		return {
			target: new Vector3(...shot.target).applyAxisAngle(up, ROOM_TURN).add(ROOM_POSITION),
			turn: MathUtils.degToRad(shot.turn),
			tilt: MathUtils.degToRad(shot.tilt),
			zoom: Math.log(Math.min(width / shot.width, height / shot.height)),
			distance: shot.distance,
			away: shot === CLOSED ? 1 : 0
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
			away: lerp(a.away, b.away, t)
		};
	}

	function apply(pose: Pose) {
		if (!camera) return;
		const around = pose.turn + ROOM_TURN;
		const zoom = Math.exp(pose.zoom);
		direction.set(
			Math.cos(pose.tilt) * Math.cos(around),
			Math.sin(pose.tilt),
			-Math.cos(pose.tilt) * Math.sin(around)
		);
		right.crossVectors(up, direction).normalize();
		above.crossVectors(direction, right);
		// Small, it sits on the window. Growing, it comes to the middle
		const { width, height } = size.current;
		center
			.copy(pose.target)
			.addScaledVector(right, (-pose.away * world.window.x * width) / 2 / zoom)
			.addScaledVector(above, (-pose.away * world.window.y * height) / 2 / zoom);
		camera.position.copy(center).addScaledVector(direction, pose.distance);
		camera.lookAt(center);
		camera.zoom = zoom;
		camera.updateProjectionMatrix();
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
			away: 0
		};
	}

	function leave(seconds: number) {
		leaving = controlling ? poseFromControls() : current;
		controlling = false;
		moved = 0;
		moveSeconds = prefersReducedMotion.current ? 0.001 : seconds;
	}

	export function goHome() {
		if (stage.mode === 'room') leave(HOME_S);
	}

	let lastMode = stage.mode;
	let lastNepal = stage.nepal;
	$effect.pre(() => {
		const { mode, nepal } = stage;
		untrack(() => {
			if (mode !== lastMode) leave(mode === 'room' ? OPEN_S : CLOSE_S);
			else if (nepal !== lastNepal) leave(NEPAL_S);
			if (mode !== 'room') stage.arrived = false;
			lastMode = mode;
			lastNepal = nepal;
		});
	});

	useTask((delta) => {
		const open = stage.mode === 'room';
		world.snow = stage.nepal ? 1 : 0;
		if (controlling) return;

		let goal = toPose(!open ? CLOSED : stage.nepal ? NEPAL : ROOM);
		if (leaving && moved < 1) {
			moved = Math.min(1, moved + Math.min(delta, 0.1) / moveSeconds);
			goal = blend(leaving, goal, smooth(moved));
		}
		world.open = open ? Math.max(world.open, moved) : Math.min(world.open, 1 - moved);
		apply(goal);
		if (open && moved > 0.7) stage.arrived = true;
		if (open && !stage.nepal && moved >= 1) controlling = true;
	});

	const roomCenter = $derived($size && toPose(ROOM).target.toArray());
</script>

<T.OrthographicCamera
	makeDefault
	near={0.01}
	far={16}
	oncreate={(ref) => {
		camera = ref;
		apply(toPose(CLOSED));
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
