<script lang="ts">
	import { PROJECTS } from '$lib/config/story';
</script>

<section class="beside projects" data-shot="monitor" id="projects" aria-labelledby="projects-title">
	<h2 id="projects-title" class="strip words-on-land">Things I've built</h2>
	{#each PROJECTS as project (project.title)}
		<div class="project" data-project>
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
			{#if project.screens}
				<div class="screens">
					{#each project.screens as { src, alt } (src)}
						<img {src} {alt} width="540" height="960" loading="lazy" />
					{/each}
				</div>
			{:else}
				<!-- The 3D pieces build this project's scene here, beside the words -->
				<div class="scene" data-scene aria-hidden="true"></div>
			{/if}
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
	section.projects.beside {
		gap: 14svh;
		width: 100%;
		padding-right: clamp(1.5rem, 5vw, 5rem);
	}
	.project {
		display: grid;
		grid-template-columns: min(28rem, 36vw) 1fr;
		align-items: center;
		gap: 6vw;
		width: 100%;
		min-height: 80svh;
	}
	.scene {
		height: 60svh;
	}
	.screens {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 2rem;
	}
	/* Each picture of an app sits in a simple phone */
	.screens img {
		width: auto;
		max-width: calc(50% - 1rem);
		height: auto;
		max-height: 68svh;
		border: 0.5rem solid var(--ink);
		border-radius: 1.75rem;
		box-shadow: 0 1.5rem 3rem rgb(7 21 42 / 0.45);
	}
	.screens img + img {
		margin-top: 5rem;
	}

	@media (max-width: 767px) {
		section.projects.beside {
			gap: 22svh;
			padding-right: 1rem;
		}
		.project {
			display: flex;
			flex-direction: column-reverse;
			gap: 3.5rem;
		}
		.scene {
			width: 100%;
			height: 34svh;
		}
		.screens {
			gap: 1rem;
		}
		.screens img {
			max-height: 36svh;
			border-width: 0.375rem;
			border-radius: 1.25rem;
		}
		.screens img + img {
			margin-top: 2rem;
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
