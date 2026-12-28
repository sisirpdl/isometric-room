<script lang="ts">
	import { GITHUB_URL, LINKEDIN_URL } from '$lib/config/links';
	import { printResume, RESUME_URL } from '$lib/resume';
</script>

<h2>Take my resume with you</h2>
<div class="actions">
	<button type="button" class="button primary" onclick={printResume}>Print</button>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a file, not a page -->
	<a class="button light" href={RESUME_URL} download="Shishir-Poudel-resume.pdf">Download</a>
</div>
<p class="contact">
	<a href="mailto:shishirpoudel.edu@gmail.com">Email me</a>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- other websites -->
	<a href={LINKEDIN_URL}>LinkedIn</a>
	<a href={GITHUB_URL}>GitHub</a>
</p>

<style>
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 1.75rem;
	}
	.contact {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
	}
	.contact a {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 0.25em;
	}
</style>
