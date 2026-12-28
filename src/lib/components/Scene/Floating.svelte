<script lang="ts">
	import type { Snippet } from 'svelte';
	import { T, useTask } from '@threlte/core';
	import { Group } from 'three';
	import { prefersReducedMotion } from 'svelte/motion';
	import { smoothstep, world } from '$lib/world';

	let { children }: { children: Snippet } = $props();

	// The room drifts up and down a little, once it has arrived
	const group = new Group();
	let time = 0;
	useTask((delta) => {
		// Out of sight, the room costs nothing to draw
		group.visible = world.open > 0;
		if (prefersReducedMotion.current) return;
		time += delta;
		group.position.y = Math.sin(time * 0.7) * 0.022 * smoothstep(0, 1, world.open);
	});
</script>

<T is={group}>{@render children()}</T>
