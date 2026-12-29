<script lang="ts">
	import HelpButton from '$lib/components/UI/HelpButton.svelte';
	import { eggs } from '$lib/eggs.svelte';

	let { onclose }: { onclose: () => void } = $props();
</script>

<div class="tools">
	<p class="found" class:shown={eggs.found.size > 0}>
		{#if eggs.message}{eggs.message}{/if}
		Found {eggs.found.size} of {eggs.total}
	</p>
	<HelpButton />
	<button type="button" class="button" onclick={onclose}>Back to the mountains</button>
</div>
<p class="spoken" role="status">
	{eggs.message && `${eggs.message} Found ${eggs.found.size} of ${eggs.total}.`}
</p>

<style>
	.tools {
		position: fixed;
		z-index: 25;
		right: 1rem;
		bottom: 1rem;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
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

	/* Upright phones have room for both next to each other */
	@media (max-width: 767px) and (orientation: portrait) {
		.tools {
			left: 1rem;
			flex-direction: row-reverse;
			align-items: center;
			justify-content: space-between;
		}
		.found {
			position: absolute;
			right: 0;
			bottom: 4rem;
			left: 0;
			text-align: center;
		}
	}
</style>
