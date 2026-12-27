<script lang="ts">
	import { browser } from '$app/environment';
	import '@fontsource/yatra-one/latin-400.css';
	import '@fontsource/mukta/latin-400.css';
	import '@fontsource/mukta/latin-600.css';
	import '@fontsource/mukta/latin-800.css';
	import IsometricRoom from '$lib/components/Scene/IsometricRoom.svelte';
	import Hero from '$lib/components/Page/Hero.svelte';
	import Note from '$lib/components/Page/Note.svelte';
	import Projects from '$lib/components/Page/Projects.svelte';
	import Resume from '$lib/components/Page/Resume.svelte';
	import RoomTools from '$lib/components/Page/RoomTools.svelte';
	import SiteNav from '$lib/components/Page/SiteNav.svelte';
	import Story from '$lib/components/Page/Story.svelte';
	import PageOverlay from '$lib/components/UI/PageOverlay.svelte';
	import { activeHotspot, showAllHotspots } from '$lib/stores/hotspots';
	import { currentPage } from '$lib/stores/navigation';
	import { printResume } from '$lib/resume';
	import { eggs } from '$lib/eggs.svelte';
	import { playBeat, purr, sayNamaste } from '$lib/sounds';
	import { stage } from '$lib/stage.svelte';

	// Wheel distance above the top of the page that opens the room
	const OPEN_ROOM_WHEEL = 160;
	const WHEEL_PAUSE_MS = 250;
	const FORGET_PULL_MS = 1500;

	const inRoom = $derived(stage.mode === 'room');
	/** Something is open on top of the room. */
	const busy = $derived($currentPage !== null || eggs.thanks);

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
		if (event.key !== 'Escape' || event.defaultPrevented) return;
		if ($currentPage) $currentPage = null;
		else if (inRoom && !stage.nepal && !eggs.thanks) closeRoom();
	}

	let meows = 0;

	const ACTIONS: Record<string, () => void> = {
		print_resume() {
			eggs.find('printer');
			printResume();
		},
		meow() {
			eggs.find('cat');
			// After five meows it is happy enough to purr
			if (++meows % 6 === 0) purr();
			else new Audio('/cat-sound.mp3').play().catch(() => {});
		},
		recolor: () => eggs.find('cactus'),
		play_beat() {
			eggs.find('beat');
			playBeat();
		},
		say_namaste() {
			eggs.find('speaker');
			sayNamaste();
		},
		show_nepal() {
			$activeHotspot = null;
			stage.nepal = true;
		}
	};

	const TURN_PER_PIXEL = 0.25;
	const TILT_PER_PIXEL = 0.18;
	let dragging: { id: number; x: number; y: number } | null = null;

	/** Beside the page, dragging turns the room. In the full-screen room the camera has its own controls. */
	function startDrag(event: PointerEvent) {
		if (stage.mode !== 'page' || !stage.revealed || stage.away) return;
		if (dragging || event.button !== 0) return;
		if ((event.target as Element).closest('button')) return;
		dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
	}

	function drag(event: PointerEvent) {
		if (event.pointerId !== dragging?.id) return;
		stage.drag.turn += (event.clientX - dragging.x) * TURN_PER_PIXEL;
		// A finger moving up or down scrolls the page, so touch only turns the room
		if (event.pointerType !== 'touch') {
			stage.drag.tilt += (event.clientY - dragging.y) * TILT_PER_PIXEL;
		}
		dragging.x = event.clientX;
		dragging.y = event.clientY;
	}

	function endDrag(event: PointerEvent) {
		if (event.pointerId === dragging?.id) dragging = null;
	}
</script>

<svelte:window
	onwheel={handleWheel}
	onkeydown={handleKeydown}
	onpointermove={drag}
	onpointerup={endDrag}
	onpointercancel={endDrag}
/>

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
	<div class="page" class:away={inRoom || stage.nepal} inert={inRoom || stage.nepal || busy}>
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

	<!-- The room is live wherever it shows: hover it, click it, drag it -->
	<div class="stage" class:inRoom class:away={stage.away} inert={busy} onpointerdown={startDrag}>
		{#if browser}
			<IsometricRoom
				onpage={(page) => ($currentPage = page)}
				onaction={(action) => ACTIONS[action]?.()}
			/>
		{/if}
	</div>
	{#if stage.revealed && !stage.nepal && !busy}
		<RoomTools onclose={closeRoom} />
	{/if}

	{#if stage.nepal}
		<Note title="Nepal" close="Back to the room" onclose={() => (stage.nepal = false)}>
			<p>I was born in Nepal, home of the Himalayas. Go visit Nepal. Go see the mountains.</p>
		</Note>
	{/if}
	{#if eggs.thanks}
		<Note title="You found all five" close="Keep exploring" onclose={() => (eggs.thanks = false)}>
			<p>
				Thank you for looking so closely. The flags are for you. Say hello on
				<a class="link" href="https://github.com/sisirpdl">GitHub</a>.
			</p>
		</Note>
	{/if}

	{#if $currentPage}
		<PageOverlay />
	{/if}
</div>

<style>
	.site {
		color: var(--snow);
		font-family: var(--font-body);
	}

	:global(body) {
		cursor: grab;
	}
	:global(body:has(.stage.away)) {
		cursor: auto;
	}

	.stage {
		position: fixed;
		z-index: 0;
		inset: 0;
		height: 100lvh;
		/* On touch screens a sideways swipe turns the room, and up or down scrolls the page */
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		background: linear-gradient(var(--sky-deep), var(--sky));
	}
	.stage :global(canvas) {
		touch-action: inherit !important;
	}
	.inRoom {
		z-index: 10;
		height: 100dvh;
		touch-action: none;
	}

	/* Only the words themselves catch the pointer. Everything else reaches the room. */
	.page {
		position: relative;
		z-index: 1;
		pointer-events: none;
		transition:
			opacity 0.35s ease,
			visibility 0.35s;
	}
	.page.away {
		visibility: hidden;
		opacity: 0;
	}

	.page :global(:is(nav, article, .sheet, .actions)) {
		pointer-events: auto;
		cursor: auto;
	}

	.link {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 0.2em;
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

	/* Words sit straight on the landscape, which darkens behind them */
	.site :global(.words-on-land) {
		position: relative;
		text-shadow:
			0 0 2px rgb(7 21 42 / 0.9),
			0 1px 12px rgb(7 21 42 / 0.8);
	}
	.site :global(.words-on-land .button) {
		text-shadow: none;
	}
	@media (max-width: 767px) {
		/* On phones they also pass over the room, so they bring a soft shade with them */
		.site :global(.words-on-land)::before {
			content: '';
			position: absolute;
			z-index: -1;
			inset: -3.5rem -1.5rem;
			background: linear-gradient(
				transparent,
				rgb(7 21 42 / 0.88) 3.5rem,
				rgb(7 21 42 / 0.88) calc(100% - 3.5rem),
				transparent
			);
		}
	}

	.site :global(.strip) {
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
	.site :global(.button.light) {
		background: var(--snow);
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
