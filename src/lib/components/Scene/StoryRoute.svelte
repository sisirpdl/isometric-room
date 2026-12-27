<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T } from '@threlte/core';
	import { CubicBezierCurve3, TubeGeometry, Vector3 } from 'three';
	import { storyProgress } from '$lib/stores/story';
	import { NEPAL, SOUTH_DAKOTA } from '$lib/config/shots';

	const LINE = '#c8261f';
	const RINGS = 160;
	const SIDES = 6;

	const start = new Vector3(...NEPAL);
	const end = new Vector3(...SOUTH_DAKOTA);
	const lift = (point: Vector3, along: number) =>
		point
			.clone()
			.lerp(point === start ? end : start, along)
			.add(new Vector3(0, 0.3, 0));
	const curve = new CubicBezierCurve3(start, lift(start, 0.25), lift(end, 0.25), end);
	const line = new TubeGeometry(curve, RINGS, 0.0045, SIDES);
	onDestroy(() => line.dispose());

	// The line leaves Nepal after the first part of the story, and lands before the last part.
	const travelled = $derived(Math.min(1, Math.max(0, ($storyProgress - 0.12) / 0.32)));
	const plane = $derived(curve.getPoint(travelled));

	$effect(() => {
		line.setDrawRange(0, Math.round(travelled * RINGS) * SIDES * 6);
	});
</script>

{#if $storyProgress > 0.02}
	<T.Mesh raycast={() => {}} geometry={line}>
		<T.MeshBasicMaterial color={LINE} toneMapped={false} />
	</T.Mesh>
	<T.Mesh raycast={() => {}} position={NEPAL} rotation.y={Math.PI / 2}>
		<T.CircleGeometry args={[0.02, 32]} />
		<T.MeshBasicMaterial color={LINE} toneMapped={false} />
	</T.Mesh>
	<T.Mesh
		raycast={() => {}}
		position={[plane.x + 0.004, plane.y, plane.z]}
		rotation.y={Math.PI / 2}
	>
		<T.CircleGeometry args={[0.02, 32]} />
		<T.MeshBasicMaterial color={LINE} toneMapped={false} />
	</T.Mesh>
{/if}
