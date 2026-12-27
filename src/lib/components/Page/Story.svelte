<script lang="ts">
	import { CHAPTERS } from '$lib/config/story';
</script>

<section data-shot="map" id="story" aria-labelledby="story-title">
	<div class="column">
		<h2 id="story-title" class="strip">From Nepal to South Dakota</h2>
		<ol>
			{#each CHAPTERS as chapter (chapter.title)}
				<li>
					<article>
						<p class="when">{chapter.when}</p>
						<h3>{chapter.title}</h3>
						<p>{chapter.text}</p>
					</article>
				</li>
			{/each}
		</ol>
	</div>
</section>

<style>
	section {
		display: flex;
		justify-content: flex-end;
		padding: 12svh clamp(1.5rem, 4vw, 5rem) 30svh;
	}

	.column {
		width: min(25rem, 31vw);
	}

	h2 {
		margin-bottom: 14svh;
		font-size: clamp(2.25rem, 3.6vw, 3.5rem);
		line-height: 1.1;
	}

	ol {
		display: grid;
		gap: 26svh;
		list-style: none;
	}

	article {
		padding: 1.5rem 1.75rem 1.75rem;
		border-radius: 4px;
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

	@media (max-width: 767px) {
		section {
			padding: 52svh 1rem 34svh;
		}
		.column {
			width: 100%;
		}
		h2 {
			margin-bottom: 8svh;
		}
		ol {
			gap: 60svh;
		}
	}
</style>
