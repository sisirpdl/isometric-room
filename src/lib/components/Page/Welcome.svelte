<script lang="ts">
	import Socials from '$lib/components/UI/Socials.svelte';
	import { isSceneLoading, sceneProgress } from '$lib/stores/loading';
	import { view } from '$lib/monastery/view.svelte';
	import { stage } from '$lib/stage.svelte';

	const percent = $derived(Math.round($sceneProgress * 100));

	function open() {
		if ($isSceneLoading) stage.waiting = true;
		else stage.openRoom();
	}
	$effect(() => {
		if (stage.waiting && !$isSceneLoading) stage.openRoom();
	});
</script>

<main class:away={view.away} class:hidden={stage.mode === 'room'} inert={stage.mode === 'room'}>
	<h1>Namaste, I'm Shishir.</h1>
	<p>Software developer based in the USA.</p>
	<div class="row">
		<button type="button" class="button primary" aria-busy={stage.waiting} onclick={open}>
			{stage.waiting ? `Opening my room, ${percent}%` : 'Explore my room'}
		</button>
		<div class="socials"><Socials /></div>
	</div>
	<p class="hint">
		<span class="mouse"
			>Drag to look around, also down the cliff. Scroll to zoom, and ring the bell.</span
		>
		<span class="touch"
			>Drag to look around, also down the cliff. Pinch to zoom, and tap the bell.</span
		>
	</p>
</main>

<style>
	main {
		position: fixed;
		z-index: 1;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: center;
		padding: 2rem clamp(1.5rem, 5vw, 5rem);
		/* Everything but the button lets the visitor reach the mountains */
		pointer-events: none;
		text-shadow:
			0 0 2px rgb(20 12 36 / 0.8),
			0 1px 16px rgb(20 12 36 / 0.8);
		transition:
			opacity 0.35s ease,
			visibility 0.35s;
	}
	.hidden {
		visibility: hidden;
		opacity: 0;
	}

	h1,
	p {
		transition: opacity 0.35s ease;
	}
	/* The button stays, so the room is always one click away */
	.away h1,
	.away p {
		opacity: 0;
	}

	h1 {
		max-width: 8.5em;
		font-family: var(--font-display);
		font-size: clamp(2.75rem, 5.6vw, 5.5rem);
		line-height: 1.02;
		text-wrap: balance;
	}
	p {
		margin-top: 1.25rem;
		font-size: clamp(1.25rem, 1.7vw, 1.5rem);
		line-height: 1.4;
	}
	.row {
		margin-top: 1.75rem;
	}
	.socials {
		position: absolute;
		right: 1.25rem;
		bottom: 1rem;
	}
	button {
		pointer-events: auto;
		text-shadow: none;
		font-variant-numeric: tabular-nums;
	}
	.hint {
		max-width: 21rem;
		font-size: 1.125rem;
	}
	.touch {
		display: none;
	}
	@media (hover: none) {
		.mouse {
			display: none;
		}
		.touch {
			display: inline;
		}
	}

	/* On phones the monastery fills the top, and the words stand below it */
	@media (max-width: 767px) {
		main {
			justify-content: flex-end;
			padding-bottom: 1.75rem;
		}
		p {
			margin-top: 0.75rem;
		}
		/* The logos stand next to the button, because the hint fills the last lines */
		.row {
			display: flex;
			align-items: center;
			justify-content: space-between;
			width: 100%;
			margin-top: 1.25rem;
		}
		.socials {
			position: static;
			margin-right: -0.625rem;
		}
	}
</style>
