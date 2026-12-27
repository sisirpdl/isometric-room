<script lang="ts">
	import { Canvas, T } from '@threlte/core';
	import { Suspense } from '@threlte/extras';
	import CameraRig from './CameraRig.svelte';
	import Lights from './Lights.svelte';
	import Poster from './Poster.svelte';
	import PrayerFlags from './PrayerFlags.svelte';
	import Room from './Room.svelte';
	import StoryRoute from './StoryRoute.svelte';
	import { stage } from '$lib/stage.svelte';
	import { ROOM_POSITION, ROOM_TURN } from '$lib/config/room';

	interface Props {
		onpage: (page: string) => void;
		onaction: (action: string) => void;
	}
	let { onpage, onaction }: Props = $props();

	let rig = $state<CameraRig>();

	function handleSpecialAction({ detail }: CustomEvent<{ action: string }>) {
		if (detail.action === 'reset_view') rig?.goHome();
		onaction(detail.action);
	}
</script>

<Canvas dpr={Math.min(window.devicePixelRatio, 2)}>
	<CameraRig bind:this={rig} />
	<Lights />

	<T.Group position={ROOM_POSITION.toArray()} rotation.y={ROOM_TURN}>
		<Poster />
		<PrayerFlags />
		<StoryRoute />
	</T.Group>

	<Suspense>
		<Room
			tooltips={stage.roomSeen}
			on:objectClick={(event) => onpage(event.detail.page)}
			on:specialAction={handleSpecialAction}
		/>
	</Suspense>
</Canvas>
