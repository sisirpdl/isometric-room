<script lang="ts">
  import { fade } from 'svelte/transition'
  import { isSceneLoading, sceneBytes, sceneProgress } from '$lib/stores/loading'

  $: percentage = Math.round($sceneProgress * 100)
  $: hasByteProgress = $sceneBytes.loaded > 0
  $: loadedMegabytes = ($sceneBytes.loaded / 1024 / 1024).toFixed(1)
  $: totalMegabytes = ($sceneBytes.total / 1024 / 1024).toFixed(1)
</script>

{#if $isSceneLoading}
  <div
    class="fixed inset-0 bg-black flex flex-col items-center justify-center z-50"
    out:fade={{ duration: 800 }}
  >
    <div class="text-center space-y-8 relative">
      <!-- Decorative blur behind -->
      <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none"></div>

      <h1 class="text-white text-6xl md:text-8xl font-bold tracking-tighter relative z-10">
        Portfolio
      </h1>
      
      <div class="flex flex-col items-center gap-4 relative z-10">
        <div class="w-56 h-1 bg-white/10 rounded-full overflow-hidden">
          <div
            class:indeterminate={!hasByteProgress}
            class="h-full bg-white transition-[width] duration-300 ease-out"
            style:width={hasByteProgress ? `${percentage}%` : '30%'}
          ></div>
        </div>
        
        <div class="text-white/40 font-mono text-xs font-bold tracking-widest">
          {#if hasByteProgress}
            {percentage}% · {loadedMegabytes} / {totalMegabytes} MB
          {:else}
            Preparing 3D room…
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .indeterminate {
    animation: loading-sweep 1.4s ease-in-out infinite;
  }

  @keyframes loading-sweep {
    0% { transform: translateX(-120%); }
    50% { transform: translateX(120%); }
    100% { transform: translateX(380%); }
  }
</style>
