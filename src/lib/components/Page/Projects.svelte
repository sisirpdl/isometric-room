<script lang="ts">
	import { PROJECTS } from '$lib/config/story';
</script>

<!-- One project for each prayer flag cloth, hung in the order the flags always follow. -->
<section class="beside projects" data-shot="monitor" id="projects" aria-labelledby="projects-title">
	<h2 id="projects-title" class="strip">Things I've built</h2>
	{#each PROJECTS as project (project.title)}
		<div class="project" data-project>
			<!-- The 3D pieces build this project's scene here, between the cards -->
			<div class="scene" data-scene aria-hidden="true"></div>
			<article class={project.flag}>
				<h3>{project.title}</h3>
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
				<a href={project.link.href} target="_blank" rel="noopener noreferrer">{project.link.text}</a
				>
			</article>
		</div>
	{/each}
</section>

<style>
	section.projects {
		gap: 9svh;
	}
	.project {
		width: 100%;
	}
	.scene {
		height: 32svh;
		margin-bottom: 4svh;
	}
	@media (max-width: 767px) {
		section.projects {
			gap: 22svh;
		}
		.scene {
			height: 26svh;
			margin-bottom: 2svh;
		}
	}

	article {
		padding: 2rem clamp(1.5rem, 2.5vw, 2.5rem);
	}

	h3 {
		/* The display letters make the z in BitLazarus hard to read */
		font-size: clamp(2.25rem, 3.6vw, 3.5rem);
		font-weight: 800;
		letter-spacing: -0.025em;
		line-height: 1;
	}

	p {
		margin-top: 0.625rem;
		font-size: 1.125rem;
		line-height: 1.45;
	}
	.summary {
		margin: 0.875rem 0 1rem;
		font-size: 1.375rem;
		font-weight: 600;
		line-height: 1.25;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
		margin: 1rem 0 0.75rem;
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
</style>
