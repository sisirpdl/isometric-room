<script lang="ts">
	import { stage } from '$lib/stage.svelte';

	const TURN_PER_PIXEL = 0.25;
	const TILT_PER_PIXEL = 0.18;

	let pointer = $state<number | null>(null);
	let last = { x: 0, y: 0 };

	function start(event: PointerEvent & { currentTarget: HTMLElement }) {
		if (!stage.revealed || pointer !== null || event.button !== 0) return;
		pointer = event.pointerId;
		last = { x: event.clientX, y: event.clientY };
		event.currentTarget.setPointerCapture(event.pointerId);
	}

	function move(event: PointerEvent) {
		if (event.pointerId !== pointer) return;
		stage.drag.turn += (event.clientX - last.x) * TURN_PER_PIXEL;
		// A finger moving up or down scrolls the page, so touch only turns the room
		if (event.pointerType !== 'touch') {
			stage.drag.tilt += (event.clientY - last.y) * TILT_PER_PIXEL;
		}
		last = { x: event.clientX, y: event.clientY };
	}

	function end(event: PointerEvent) {
		if (event.pointerId === pointer) pointer = null;
	}
</script>

<!-- Catches drags on the room behind the page. Keyboards can turn it in the full-screen room. -->
<div
	class={{ dragging: pointer !== null }}
	aria-hidden="true"
	onpointerdown={start}
	onpointermove={move}
	onpointerup={end}
	onpointercancel={end}
></div>

<style>
	div {
		position: fixed;
		inset: 0;
		cursor: grab;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
	}
	.dragging {
		cursor: grabbing;
	}
</style>
