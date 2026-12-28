<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		close: string;
		onclose: () => void;
		children: Snippet;
	}
	let { title, close, onclose, children }: Props = $props();
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} />

<div class="note" role="dialog" aria-labelledby="note-title">
	<h2 id="note-title">{title}</h2>
	{@render children()}
	<button
		type="button"
		class="button primary"
		onclick={onclose}
		{@attach (button) => button.focus({ preventScroll: true })}
	>
		{close}
	</button>
</div>

<style>
	.note {
		position: fixed;
		z-index: 40;
		bottom: clamp(1rem, 8vh, 5rem);
		left: clamp(1rem, 5vw, 5rem);
		width: min(25rem, calc(100vw - 2rem));
		padding: clamp(1.5rem, 3vw, 2.25rem);
		background: var(--snow);
		color: var(--ink);
		font-size: 1.25rem;
		line-height: 1.45;
		opacity: 1;
		transition:
			opacity 0.4s cubic-bezier(0.23, 1, 0.32, 1),
			transform 0.4s cubic-bezier(0.23, 1, 0.32, 1);

		@starting-style {
			opacity: 0;
			transform: translateY(1rem);
		}
	}

	h2 {
		margin-bottom: 0.75rem;
		font-family: var(--font-display);
		font-size: clamp(2rem, 4vw, 2.75rem);
		line-height: 1.05;
	}

	button {
		margin-top: 1.25rem;
	}

	@media (prefers-reduced-motion: reduce) {
		.note {
			transition: opacity 0.4s ease;
		}
	}
</style>
