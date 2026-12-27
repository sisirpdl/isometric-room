<script lang="ts">
	import { showAllHotspots } from '$lib/stores/hotspots';
	import { isSceneLoading } from '$lib/stores/loading';
</script>

{#if !$isSceneLoading}
	<button
		type="button"
		class="h-12 w-12 shrink-0 cursor-pointer rounded-sm bg-[var(--ink)] text-xl font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
		aria-pressed={$showAllHotspots}
		aria-label="Show what you can click"
		title="Show what you can click"
		data-hotspot-help
		on:click={() => ($showAllHotspots = !$showAllHotspots)}
	>
		{$showAllHotspots ? '×' : '?'}
	</button>
{/if}
