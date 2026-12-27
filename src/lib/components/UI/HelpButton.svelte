<script lang="ts">
	import { showAllHotspots } from '$lib/stores/hotspots';
	import { isSceneLoading } from '$lib/stores/loading';
</script>

{#if !$isSceneLoading}
	<button
		type="button"
		class="fixed right-5 bottom-5 z-30 h-11 w-11 cursor-pointer rounded-full border border-white/20 bg-black/50 text-lg text-white hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
		aria-pressed={$showAllHotspots}
		aria-label="Show what you can click"
		title="Show what you can click"
		data-hotspot-help
		on:click={() => ($showAllHotspots = !$showAllHotspots)}
	>
		{$showAllHotspots ? '×' : '?'}
	</button>
{/if}
