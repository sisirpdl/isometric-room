<script lang="ts">
	import { currentPage } from '$lib/stores/navigation';
	import Projects from '$lib/components/Pages/Projects.svelte';
	import Experience from '$lib/components/Pages/Experience.svelte';
	import Tech from '$lib/components/Pages/Tech.svelte';
	import Education from '$lib/components/Pages/Education.svelte';
	import Hobby from '$lib/components/Pages/Hobby.svelte';
	import Research from '$lib/components/Pages/Research.svelte';
	import Resume from '$lib/components/Pages/Resume.svelte';

	const PAGES: Record<string, typeof Projects> = {
		projects: Projects,
		experience: Experience,
		tech: Tech,
		education: Education,
		hobby: Hobby,
		research: Research,
		resume: Resume
	};
	const Page = $derived(PAGES[$currentPage ?? '']);
	const close = () => ($currentPage = null);

	/** Moves the keyboard into the page, and back to where it was when the page closes. */
	function takeFocus(element: HTMLElement) {
		const before = document.activeElement as HTMLElement | null;
		element.focus({ preventScroll: true });
		return () => before?.focus?.({ preventScroll: true });
	}
</script>

<!-- What an item in the room opens. The words sit straight on the darkened room. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
<div
	class="overlay"
	role="dialog"
	aria-modal="true"
	aria-label="About Shishir"
	tabindex="-1"
	{@attach takeFocus}
	onclick={(event) => event.target === event.currentTarget && close()}
>
	<div class="words">
		{#if Page}<Page />{/if}
	</div>
	<button type="button" class="button light" onclick={close}>Back to the room</button>
</div>

<style>
	/* The display z looks like a 3, so BitLazarus gets its z from the body font */
	@font-face {
		font-family: 'Plain z';
		src: url('@fontsource/mukta/files/mukta-latin-600-normal.woff2') format('woff2');
		unicode-range: U+7A;
	}

	.overlay {
		position: fixed;
		z-index: 50;
		inset: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: clamp(2rem, 9vh, 6rem) clamp(1.5rem, 9vw, 9rem) 8rem;
		background: rgb(9 20 38 / 0.88);
		color: var(--snow);
		cursor: auto;
		outline: none;
		scrollbar-color: rgb(243 247 252 / 0.4) transparent;
		transition: opacity 0.3s ease;

		@starting-style {
			opacity: 0;
		}
	}

	.words {
		max-width: 52rem;
		transition: transform 0.45s cubic-bezier(0.23, 1, 0.32, 1);

		@starting-style {
			transform: translateY(1.5rem);
		}
	}

	button {
		position: fixed;
		right: 1rem;
		bottom: 1rem;
	}

	.words :global {
		h2 {
			margin-bottom: 3rem;
			font-family: var(--font-display);
			font-size: clamp(2.25rem, 5vw, 4rem);
			line-height: 1.05;
			text-wrap: balance;
		}
		h3 {
			margin-bottom: 0.5rem;
			font-family: 'Plain z', var(--font-display);
			font-size: clamp(1.5rem, 2.6vw, 2rem);
			line-height: 1.2;
		}
		article {
			margin-bottom: 3.5rem;
		}
		p,
		.points li {
			max-width: 42rem;
			font-size: 1.125rem;
			line-height: 1.55;
		}
		p + p {
			margin-top: 0.5rem;
		}
		.lead {
			color: var(--flag-yellow);
			font-weight: 600;
		}
		.points {
			margin-top: 0.75rem;
			padding-left: 1.25rem;
			list-style: disc;
		}
		.points li + li {
			margin-top: 0.5rem;
		}
		.tags {
			display: flex;
			flex-wrap: wrap;
			gap: 0.25rem 1.25rem;
			margin-top: 0.875rem;
			list-style: none;
			color: #b9c9de;
			font-size: 1.0625rem;
		}
		article a {
			display: inline-block;
			margin-top: 0.875rem;
			font-size: 1.125rem;
			font-weight: 600;
			text-decoration: underline;
			text-underline-offset: 0.25em;
		}
		a:focus-visible {
			outline: 3px solid var(--flag-yellow);
			outline-offset: 3px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.words {
			transition: none;
		}
	}
</style>
