<script lang="ts">
	import { PROJECTS } from '$lib/config/projects';
</script>

<h2>Things I've built</h2>
{#each PROJECTS as project (project.title)}
	<article class:pictured={project.screens}>
		<div>
			<h3>{project.title}</h3>
			<p class="lead">{project.summary}</p>
			{#each project.details as detail (detail)}<p>{detail}</p>{/each}
			<ul class="tags">
				{#each project.tags as tag (tag)}<li>{tag}</li>{/each}
			</ul>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another website -->
			<a href={project.link.href} target="_blank" rel="noopener noreferrer">{project.link.text}</a>
		</div>
		{#if project.screens}
			<div class="screens">
				{#each project.screens as screen (screen.src)}
					<img src={screen.src} alt={screen.alt} width="540" height="960" loading="lazy" />
				{/each}
			</div>
		{/if}
	</article>
{/each}

<style>
	.pictured {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 2.5rem;
		align-items: start;
	}
	.screens {
		display: flex;
		gap: 0.75rem;
	}
	.screens img {
		width: 9.5rem;
		height: auto;
		border: 3px solid var(--ink);
		border-radius: 1rem;
	}
	@media (max-width: 767px) {
		.pictured {
			grid-template-columns: 1fr;
			gap: 1.5rem;
		}
		.screens img {
			width: calc(50% - 0.375rem);
			max-width: 10rem;
		}
	}
</style>
