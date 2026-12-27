<script lang="ts">
	import { browser } from '$app/environment';
	import '@fontsource/yatra-one/latin-400.css';
	import '@fontsource/mukta/latin-400.css';
	import '@fontsource/mukta/latin-600.css';
	import '@fontsource/mukta/latin-800.css';
	import IsometricRoom from '$lib/components/Scene/IsometricRoom.svelte';
	import DragRoom from '$lib/components/Page/DragRoom.svelte';
	import Hero from '$lib/components/Page/Hero.svelte';
	import Projects from '$lib/components/Page/Projects.svelte';
	import Resume from '$lib/components/Page/Resume.svelte';
	import SiteNav from '$lib/components/Page/SiteNav.svelte';
	import Story from '$lib/components/Page/Story.svelte';
	import HelpButton from '$lib/components/UI/HelpButton.svelte';
	import PageOverlay from '$lib/components/UI/PageOverlay.svelte';
	import { activeHotspot, showAllHotspots } from '$lib/stores/hotspots';
	import { currentPage } from '$lib/stores/navigation';
	import { printResume } from '$lib/resume';
	import { stage } from '$lib/stage.svelte';

	// Wheel distance above the top of the page that opens the room
	const OPEN_ROOM_WHEEL = 160;
	const WHEEL_PAUSE_MS = 250;
	const FORGET_PULL_MS = 1500;

	const inRoom = $derived(stage.mode === 'room');

	let pulled = 0;
	let pulling = false;
	let lastWheel = 0;

	/** Scrolling up from the top opens the room. */
	function handleWheel(event: WheelEvent) {
		if (stage.mode !== 'page' || !stage.revealed || event.ctrlKey) return;
		// Only a new push that begins at the top counts, not the end of a long scroll up
		const pause = event.timeStamp - lastWheel;
		lastWheel = event.timeStamp;
		if (pause > WHEEL_PAUSE_MS) pulling = window.scrollY <= 0;
		if (pause > FORGET_PULL_MS || !pulling) pulled = 0;
		if (!pulling || event.deltaY >= 0) return;
		pulled -= event.deltaY;
		if (pulled < OPEN_ROOM_WHEEL) return;
		pulling = false;
		stage.openRoom();
	}

	function closeRoom() {
		$activeHotspot = null;
		$showAllHotspots = false;
		document.body.style.cursor = '';
		stage.closeRoom();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !inRoom) return;
		if ($currentPage) $currentPage = null;
		else closeRoom();
	}

	function handleAction(action: string) {
		if (action === 'print_resume') printResume();
		if (action === 'meow') new Audio('/cat-sound.mp3').play().catch(() => {});
	}
</script>

<svelte:window onwheel={handleWheel} onkeydown={handleKeydown} />

<svelte:head>
	<title>Shishir Poudel, software developer</title>
	<meta
		name="description"
		content="Shishir Poudel is a software developer from Nepal. See the projects, the story and the 3D room."
	/>
	{#if inRoom}
		<style>
			html {
				overflow: hidden;
			}
		</style>
	{/if}
</svelte:head>

<div class="site">
	<div class="stage" class:inRoom inert={!inRoom || $currentPage !== null}>
		{#if browser}
			<IsometricRoom onpage={(page) => ($currentPage = page)} onaction={handleAction} />
		{/if}
		{#if inRoom}
			<button type="button" class="button back" onclick={closeRoom}>Back to the page</button>
			<HelpButton />
		{/if}
	</div>

	<div class="page" class:away={inRoom} inert={inRoom}>
		<DragRoom />
		<SiteNav />
		<main>
			<Hero />
			<div class="travel"></div>
			<Projects />
			<div class="travel"></div>
			<Story />
			<div class="travel"></div>
			<Resume />
		</main>
	</div>

	{#if $currentPage}
		<PageOverlay />
	{/if}
</div>

<style>
	.site {
		color: var(--snow);
		font-family: var(--font-body);
	}

	.stage {
		position: fixed;
		inset: 0;
		height: 100lvh;
		background: linear-gradient(var(--sky-deep), var(--sky));
	}
	.inRoom {
		z-index: 10;
		height: 100dvh;
	}

	.back {
		position: fixed;
		z-index: 30;
		top: 1rem;
		right: 1rem;
	}

	.page {
		position: relative;
		transition:
			opacity 0.35s ease,
			visibility 0.35s;
	}
	.away {
		visibility: hidden;
		opacity: 0;
	}

	/* Only the words themselves catch the pointer. Everywhere else, a drag turns the room. */
	main {
		position: relative;
		pointer-events: none;
	}
	main :global(:is(h1, h2, article, .after, .sheet)) {
		pointer-events: auto;
	}

	/* Empty stretches where the camera travels to the next part */
	.travel {
		height: 45svh;
	}

	/* A column of words that leaves the room in view beside it */
	.site :global(.beside) {
		display: grid;
		justify-items: start;
		gap: 22svh;
		width: min(33rem, 41vw);
		padding-left: clamp(1.5rem, 5vw, 5rem);
		scroll-margin-top: 30svh;
	}
	.site :global(.beside h2) {
		font-size: clamp(2.25rem, 3.6vw, 3.5rem);
		line-height: 1.1;
	}
	.site :global(.beside article) {
		width: 100%;
	}

	/* On phones the room stays in the top half, and the words pass below and over it */
	@media (max-width: 767px) {
		.site :global(.beside) {
			gap: 55svh;
			width: 100%;
			padding-inline: 1rem;
			scroll-margin-top: 62svh;
		}
	}

	/* Headings sit on a strip of sky, so they read over any part of the room */
	.site :global(.strip) {
		width: fit-content;
		padding: 0.15em 0.45em 0.05em;
		background: var(--sky-deep);
		font-family: var(--font-display);
		text-wrap: balance;
	}

	.site :global(.button) {
		display: inline-block;
		padding: 0.75rem 1.375rem;
		border: 0;
		border-radius: 4px;
		background: var(--ink);
		color: var(--snow);
		font-size: 1.125rem;
		font-weight: 600;
		line-height: 1.3;
		cursor: pointer;
		transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
	}
	.site :global(.button.primary) {
		background: var(--flag-yellow);
		color: var(--ink);
	}
	.site :global(.button:active) {
		transform: scale(0.97);
	}
	.site :global(.button:focus-visible) {
		outline: 3px solid var(--snow);
		outline-offset: 3px;
	}

	@media (prefers-reduced-motion: no-preference) {
		:global(html) {
			scroll-behavior: smooth;
		}
	}
</style>
