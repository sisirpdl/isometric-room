<script lang="ts">
	import { PROJECTS } from '$lib/config/story';
</script>

<section class="beside projects" data-shot="monitor" id="projects" aria-labelledby="projects-title">
	<h2 id="projects-title" class="strip words-on-land">Things I've built</h2>
	{#each PROJECTS as project (project.title)}
		<div class="project" data-project>
			<!-- The 3D pieces build this project's scene here, above the words -->
			<div class="scene" data-scene aria-hidden="true"></div>
			<article class="words-on-land">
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
	/* The display z looks like a 3, so BitLazarus gets its z from the body font */
	@font-face {
		font-family: 'Plain z';
		src: url('@fontsource/mukta/files/mukta-latin-600-normal.woff2') format('woff2');
		unicode-range: U+7A;
	}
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

	h3 {
		font-family: 'Plain z', var(--font-display);
		font-size: clamp(2.25rem, 3.4vw, 3.25rem);
		line-height: 1.05;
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

	@media (hover: hover) and (pointer: fine) {
		a:hover {
			text-decoration-thickness: 4px;
		}
	}
</style>
