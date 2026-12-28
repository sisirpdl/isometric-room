<script lang="ts">
	import { browser } from '$app/environment';
	import '@fontsource/yatra-one/latin-400.css';
	import '@fontsource/mukta/latin-400.css';
	import '@fontsource/mukta/latin-600.css';
	import IsometricRoom from '$lib/components/Scene/IsometricRoom.svelte';
	import Note from '$lib/components/Page/Note.svelte';
	import RoomTools from '$lib/components/Page/RoomTools.svelte';
	import Welcome from '$lib/components/Page/Welcome.svelte';
	import PageOverlay from '$lib/components/UI/PageOverlay.svelte';
	import { activeHotspot, showAllHotspots } from '$lib/stores/hotspots';
	import { currentPage } from '$lib/stores/navigation';
	import { eggs } from '$lib/eggs.svelte';
	import { view } from '$lib/monastery/view.svelte';
	import { playBeat, purr, sayNamaste } from '$lib/sounds';
	import { stage } from '$lib/stage.svelte';

	const inRoom = $derived(stage.mode === 'room');
	/** Something is open on top of the room. */
	const busy = $derived($currentPage !== null || eggs.thanks);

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
			$currentPage = 'resume';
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

	let pointer = $state({ x: 0, y: 0 });
</script>

<svelte:window
	onkeydown={handleKeydown}
	onpointermove={(event) => (pointer = { x: event.clientX, y: event.clientY })}
/>

<svelte:head>
	<title>Shishir Poudel, software developer</title>
	<meta
		name="description"
		content="Shishir Poudel is a software developer based in the USA. Look around the mountains, then explore the room to see the projects, experience and resume."
	/>
</svelte:head>

<div class="site" class:pointing={view.label}>
	<Welcome />

	<div class="stage" inert={busy}>
		{#if browser}
			<IsometricRoom
				onpage={(page) => ($currentPage = page)}
				onaction={(action) => ACTIONS[action]?.()}
			/>
		{/if}
	</div>

	{#if view.label}
		<span class="label" style:left="{pointer.x}px" style:top="{pointer.y}px">{view.label}</span>
	{/if}
	{#if inRoom && !stage.nepal && !busy}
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
	.pointing {
		cursor: pointer;
	}

	:global(html, body) {
		overflow: hidden;
		overscroll-behavior: none;
	}
	:global(body) {
		cursor: grab;
	}
	:global(body:active) {
		cursor: grabbing;
	}

	.stage {
		position: fixed;
		z-index: 0;
		inset: 0;
		height: 100dvh;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}
	.stage :global(canvas) {
		touch-action: none !important;
	}

	.label {
		position: fixed;
		z-index: 5;
		padding: 7px 12px;
		border-radius: 10px;
		background: rgb(24 20 17 / 0.92);
		font-size: 14px;
		line-height: 1.3;
		pointer-events: none;
		transform: translate(14px, 16px);
	}

	.link {
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 0.2em;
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
</style>
