<script lang="ts">
	import { NARROW_SCREEN } from '$lib/config/screen';
	import { Canvas, T } from '@threlte/core';
	import { Suspense } from '@threlte/extras';
	import CameraRig from './CameraRig.svelte';
	import Floating from './Floating.svelte';
	import Lights from './Lights.svelte';
	import Mountains from './Mountains.svelte';
	import Poster from './Poster.svelte';
	import PrayerFlags from './PrayerFlags.svelte';
	import Room from './Room.svelte';
	import Snow from './Snow.svelte';
	import { eggs } from '$lib/eggs.svelte';
	import { stage } from '$lib/stage.svelte';
	import { ROOM_POSITION, ROOM_TURN } from '$lib/config/room';

	interface Props {
		onpage: (page: string) => void;
		onaction: (action: string) => void;
	}
	let { onpage, onaction }: Props = $props();

	let rig = $state<CameraRig>();
	/** The mountains come first. The room loads behind them. */
	let mountainsReady = $state(false);

	function handleSpecialAction({ detail }: CustomEvent<{ action: string }>) {
		if (detail.action === 'reset_view') rig?.goHome();
		onaction(detail.action);
	}

	/** Phones are small enough to draw with every dot of their screen. */
	const MOST_DOTS = window.innerWidth < NARROW_SCREEN ? 3 : 2;
</script>

<Canvas dpr={Math.min(window.devicePixelRatio, MOST_DOTS)}>
	<CameraRig bind:this={rig} />
	<Lights />
	<Mountains onready={() => (mountainsReady = true)} />

	{#if mountainsReady || stage.waiting}
		<Floating>
			<T.Group position={ROOM_POSITION.toArray()} rotation.y={ROOM_TURN}>
				<Poster />
				<!-- Tied above the poster's corners -->
				<PrayerFlags
					from={[-1.374, 2.075, -0.41]}
					to={[-1.374, 2.045, -1.43]}
					sag={0.105}
					count={25}
				/>
				<Snow />
				{#if eggs.complete}
					<!-- The reward for finding everything: flags across the whole room -->
					<PrayerFlags
						from={[-1.4, 2.36, 1.66]}
						to={[1.7, 2.36, -1.5]}
						sag={0.32}
						count={34}
						size={2.7}
					/>
					<PrayerFlags
						from={[-1.4, 2.36, 0.2]}
						to={[0.4, 2.36, -1.5]}
						sag={0.2}
						count={19}
						size={2.7}
					/>
				{/if}
			</T.Group>

			<Suspense>
				<Room
					tooltips={stage.arrived}
					on:objectClick={(event) => onpage(event.detail.page)}
					on:specialAction={handleSpecialAction}
				/>
			</Suspense>
		</Floating>
	{/if}
</Canvas>
