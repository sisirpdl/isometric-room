<script lang="ts">
	import { CHAPTERS } from '$lib/config/story';
</script>

<section class="beside" data-shot="map" id="story" aria-labelledby="story-title">
	<h2 id="story-title" class="strip">From Nepal to South Dakota</h2>
	{#each CHAPTERS as chapter (chapter.title)}
		<article>
			<p class="when">{chapter.when}</p>
			<h3>{chapter.title}</h3>
			<p>{chapter.text}</p>
		</article>
	{/each}
</section>

<style>
	article {
		padding: 1.5rem 1.75rem 1.75rem;
		background: var(--snow);
		color: var(--ink);
		font-size: 1.125rem;
		line-height: 1.45;
	}

	.when {
		color: var(--flag-red);
		font-weight: 600;
	}

	h3 {
		margin: 0.125rem 0 0.5rem;
		font-family: var(--font-display);
		font-size: 1.75rem;
		line-height: 1.1;
	}
</style>
