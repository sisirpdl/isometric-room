<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T } from '@threlte/core';
	import { CubicBezierCurve3, TubeGeometry, Vector3 } from 'three';
	import { storyProgress } from '$lib/stores/story';
	import { BOSTON, CHICAGO, MADISON, NEPAL, SIOUX_FALLS } from '$lib/config/shots';

	const LINE = '#c8261f';
	const RINGS = 80;
	const SIDES = 6;

	/** Each flight, and the chapter of the story that it lands in. */
	const FLIGHTS = [
		{ from: NEPAL, to: MADISON, chapter: 1 },
		{ from: MADISON, to: BOSTON, chapter: 4 },
		{ from: BOSTON, to: SIOUX_FALLS, chapter: 5 },
		{ from: SIOUX_FALLS, to: CHICAGO, chapter: 6 }
	].map(({ from, to, chapter }) => {
		const start = new Vector3(...from);
		const end = new Vector3(...to);
		const height = new Vector3(0, start.distanceTo(end) * 0.38, 0);
		const curve = new CubicBezierCurve3(
			start,
			start.clone().lerp(end, 0.25).add(height),
			end.clone().lerp(start, 0.25).add(height),
			end
		);
		const thickness = chapter === 1 ? 0.0045 : 0.003;
		return { chapter, curve, line: new TubeGeometry(curve, RINGS, thickness, SIDES) };
	});
	const STOPS = [NEPAL, MADISON, BOSTON, CHICAGO];
	onDestroy(() => FLIGHTS.forEach(({ line }) => line.dispose()));

	/** How much of a flight is done, 0 to 1. */
	const flown = (chapter: number) => Math.min(1, Math.max(0, $storyProgress - chapter + 1));
	const plane = $derived.by(() => {
		const current = FLIGHTS.findLast(({ chapter }) => flown(chapter) > 0) ?? FLIGHTS[0];
		return current.curve.getPoint(flown(current.chapter));
	});

	$effect(() => {
		for (const { chapter, line } of FLIGHTS) {
			line.setDrawRange(0, Math.round(flown(chapter) * RINGS) * SIDES * 6);
		}
	});
</script>

{#if $storyProgress > 0.02}
	{#each FLIGHTS as { chapter, line } (chapter)}
		<T.Mesh raycast={() => {}} geometry={line}>
			<T.MeshBasicMaterial color={LINE} toneMapped={false} />
		</T.Mesh>
	{/each}
	{#each STOPS as position (position)}
		<T.Mesh raycast={() => {}} {position} rotation.y={Math.PI / 2}>
			<T.CircleGeometry args={[position === NEPAL ? 0.02 : 0.009, 24]} />
			<T.MeshBasicMaterial color={LINE} toneMapped={false} />
		</T.Mesh>
	{/each}
	<T.Mesh
		raycast={() => {}}
		position={[plane.x + 0.004, plane.y, plane.z]}
		rotation.y={Math.PI / 2}
	>
		<T.CircleGeometry args={[0.02, 32]} />
		<T.MeshBasicMaterial color={LINE} toneMapped={false} />
	</T.Mesh>
{/if}
