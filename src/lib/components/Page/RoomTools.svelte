<script lang="ts">
	import HelpButton from '$lib/components/UI/HelpButton.svelte';
	import { eggs } from '$lib/eggs.svelte';
	import { stage } from '$lib/stage.svelte';

	let { onclose }: { onclose: () => void } = $props();
	const inRoom = $derived(stage.mode === 'room');
</script>

<div class="tools">
	<p class="found" class:shown={eggs.found.size > 0}>
		{#if eggs.message}{eggs.message}{/if}
		Found {eggs.found.size} of {eggs.total}
	</p>
	<button
		type="button"
		class="button"
		class:small={!inRoom}
		onclick={() => (inRoom ? onclose() : stage.openRoom())}
	>
		{#if inRoom}
			Back to the page
		{:else}
			<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
				<path
					d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
				/>
			</svg>
			<span>Full screen</span>
		{/if}
	</button>
	<HelpButton />
</div>
<p class="spoken" role="status">
	{eggs.message && `${eggs.message} Found ${eggs.found.size} of ${eggs.total}.`}
</p>

<style>
	.tools {
		position: fixed;
		z-index: 15;
		right: 1rem;
		bottom: 1rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		pointer-events: none;
	}
	.tools > :global(button) {
		pointer-events: auto;
	}

	.found {
		visibility: hidden;
		padding: 0.625rem 1rem;
		border-radius: 4px;
		background: var(--flag-yellow);
		color: var(--ink);
		font-weight: 600;
		opacity: 0;
		transform: translateY(0.5rem);
		transition:
			opacity 0.25s cubic-bezier(0.23, 1, 0.32, 1),
			transform 0.25s cubic-bezier(0.23, 1, 0.32, 1),
			visibility 0.25s;
	}
	.shown {
		visibility: visible;
		opacity: 1;
		transform: none;
	}

	.spoken {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.tools button.small {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	/* On phones the words fill the lower half, so the tools sit in the sky above the room */
	@media (max-width: 767px) {
		.tools {
			top: 4.5rem;
			right: 1rem;
			bottom: auto;
			left: 1rem;
			justify-content: space-between;
		}
		.found {
			position: absolute;
			inset: 0 3.5rem auto;
			padding: 0.25rem 0.75rem;
			text-align: center;
			font-size: 0.9375rem;
			line-height: 1.25;
		}
		.tools button.small {
			justify-content: center;
			width: 3rem;
			height: 3rem;
			padding: 0;
		}
		.small span {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}
</style>
