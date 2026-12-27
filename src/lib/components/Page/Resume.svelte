<script lang="ts">
	import { printResume, RESUME_URL } from '$lib/resume';
</script>

<section data-shot="printer" aria-labelledby="resume-title">
	<div class="sheet" id="resume">
		<h2 id="resume-title">Take my resume with you</h2>
		<div class="actions">
			<button type="button" class="button primary" onclick={printResume}>Print</button>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a file, not a page -->
			<a class="button" href={RESUME_URL} download="Shishir-Poudel-resume.pdf">Download</a>
		</div>
		<p class="contact">
			<a href="mailto:shishirpoudel.edu@gmail.com">Email me</a>
			<a href="https://www.linkedin.com/in/sisirpdl/">LinkedIn</a>
			<a href="https://github.com/sisirpdl">GitHub</a>
		</p>
	</div>
</section>

<style>
	section {
		display: flex;
		align-items: flex-end;
		height: 170svh;
		padding: 0 clamp(1.5rem, 6vw, 7rem) 30svh;
	}

	/* A sheet of paper, like the one in the printer */
	.sheet {
		scroll-margin-top: 30svh;
		width: min(27rem, 100%);
		padding: clamp(1.75rem, 3vw, 2.75rem);
		background: var(--snow);
		color: var(--ink);
	}

	h2 {
		font-family: var(--font-display);
		font-size: clamp(2.25rem, 4vw, 3.5rem);
		line-height: 1.05;
		text-wrap: balance;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin: 1.75rem 0 1.25rem;
	}

	p {
		font-size: 1.125rem;
	}
	.contact {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
	}
	p a {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	@media (max-width: 767px) {
		section {
			padding-bottom: 3rem;
		}
	}
</style>
