<script lang="ts">
	import { PROJECTS } from '$lib/config/story';
</script>

<!-- The camera has flown into the monitor. The projects hang inside it like prayer flags. -->
<section data-shot="monitor" id="projects" aria-labelledby="projects-title">
	<div class="opening">
		<h2 id="projects-title" class="strip">Things I've built</h2>
	</div>
	<div data-cover>
		{#each PROJECTS as project (project.title)}
			<article class={project.flag}>
				<h3>{project.title}</h3>
				<div>
					<p class="summary">{project.summary}</p>
					{#each project.details as detail (detail)}
						<p>{detail}</p>
					{/each}
					<ul aria-label="Made with">
						{#each project.tags as tag (tag)}
							<li>{tag}</li>
						{/each}
					</ul>
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
					<a href={project.link} target="_blank" rel="noopener noreferrer">
						See {project.title} on GitHub
					</a>
				</div>
			</article>
		{/each}
	</div>
</section>

<style>
	.opening {
		display: grid;
		place-items: center;
		height: 75svh;
		padding: 0 1.5rem;
		text-align: center;
	}

	h2 {
		font-size: clamp(2.375rem, 7vw, 6.5rem);
		line-height: 1.25;
	}

	article {
		display: grid;
		grid-template-columns: 1.1fr 1fr;
		gap: 2rem clamp(2rem, 6vw, 7rem);
		align-items: center;
		min-height: 74svh;
		padding: 5rem clamp(1.5rem, 7vw, 8rem);
	}

	h3 {
		/* The display letters make the z in BitLazarus hard to read */
		font-size: clamp(3.25rem, 8vw, 8rem);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 0.95;
		overflow-wrap: break-word;
	}

	p {
		max-width: 34rem;
		margin-top: 0.75rem;
		font-size: 1.125rem;
		line-height: 1.5;
	}
	.summary {
		margin: 0 0 1.25rem;
		font-size: clamp(1.375rem, 2vw, 1.875rem);
		font-weight: 600;
		line-height: 1.25;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
		margin: 1.25rem 0;
		list-style: none;
		font-weight: 600;
	}

	a {
		display: inline-block;
		padding: 0.5rem 0;
		font-size: 1.125rem;
		font-weight: 600;
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 0.3em;
	}
	a:focus-visible {
		outline: 3px solid currentColor;
		outline-offset: 4px;
	}

	.blue {
		background: var(--flag-blue);
	}
	.white {
		background: var(--flag-white);
		color: var(--ink);
	}
	.red {
		background: var(--flag-red);
	}
	.green {
		background: var(--flag-green);
	}
	.yellow {
		background: var(--flag-yellow);
		color: var(--ink);
	}

	@media (hover: hover) and (pointer: fine) {
		a:hover {
			text-decoration-thickness: 4px;
		}
	}

	@media (max-width: 767px) {
		article {
			grid-template-columns: minmax(0, 1fr);
			align-content: center;
			padding-block: 4rem;
		}
	}
</style>
