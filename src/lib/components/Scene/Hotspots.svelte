<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { useTask } from '@threlte/core';
	import { HTML } from '@threlte/extras';
	import {
		Box3,
		Color,
		Group,
		Vector3,
		type Mesh,
		type MeshStandardMaterial,
		type Object3D
	} from 'three';
	import { HOTSPOTS, type Hotspot } from '$lib/config/hotspots';
	import { activeHotspot, showAllHotspots } from '$lib/stores/hotspots';
	import { stage } from '$lib/stage.svelte';

	interface Props {
		scene: Object3D;
		/** Runs the same action as clicking the object. */
		onselect: (key: string) => void;
	}
	let { scene, onselect }: Props = $props();

	const LIFT_HEIGHT = 0.04;
	const INTRO_KEY = 'room-intro-seen';
	const INTRO_START_MS = 1200;
	const INTRO_STEP_MS = 1700;
	const SCREEN_MARGIN = 8;

	interface Item extends Hotspot {
		key: string;
		position: [number, number, number];
		/** Draws the reaction at a strength from 0 (rest) to 1 (hovered). */
		react: (amount: number) => void;
		amount: number;
	}

	const visited = new SvelteSet<string>();
	const labels: Record<string, HTMLElement> = $state({});

	// Small screens have no room for every tooltip at once, so "?" shows them one by one there.
	let isNarrow = $state(false);
	let touring = $state(false);
	const allOpen = $derived($showAllHotspots && !isNarrow);
	const isOpen = (item: Item) => $activeHotspot === item.key || (allOpen && !item.quiet);

	/** Keeps an open tooltip inside the screen. */
	function keepOnScreen(label: HTMLElement) {
		const shift = Number(label.dataset.shift ?? 0);
		const rect = label.getBoundingClientRect();
		const left = rect.left - shift;
		const right = rect.right - shift;
		const next = Math.round(
			Math.max(SCREEN_MARGIN - left, Math.min(0, window.innerWidth - SCREEN_MARGIN - right))
		);
		if (Math.abs(next - shift) < 1) return;
		label.dataset.shift = String(next);
		label.style.marginInline = `${next}px ${-next}px`;
	}

	function createLift(root: Object3D) {
		let target = root;
		// The sheet of paper is a separate animated object, so lift both through a shared parent.
		const paper = root.name === 'printer' && scene.getObjectByName('Cube_0040');
		if (paper && root.parent) {
			target = new Group();
			root.parent.add(target);
			target.add(root, paper);
		}
		const restY = target.position.y;
		return (amount: number) => (target.position.y = restY + amount * LIFT_HEIGHT);
	}

	function createBrighten(root: Object3D, isPicture: boolean) {
		const updates: ((amount: number) => void)[] = [];
		root.traverse((child) => {
			const mesh = child as Mesh;
			if (!mesh.isMesh || Array.isArray(mesh.material)) return;
			// The wall words share one material, so each gets its own copy to brighten alone.
			const material = (mesh.material as MeshStandardMaterial).clone();
			mesh.material = material;
			// A picture lights up in its own colours. Dark wood needs an orange tint to stand out.
			material.emissive = new Color(isPicture ? 0xffffff : 0xff6a00);
			material.emissiveMap = isPicture ? material.map : null;
			const strength = isPicture ? 0.7 : 0.35;
			updates.push((amount) => (material.emissiveIntensity = amount * strength));
		});
		return (amount: number) => updates.forEach((update) => update(amount));
	}

	function createItems(): Item[] {
		scene.updateWorldMatrix(true, true);
		return Object.entries(HOTSPOTS).flatMap(([key, hotspot]) => {
			const root = scene.getObjectByName(hotspot.object);
			if (!root) {
				console.warn(`Tooltip object not found: ${hotspot.object}`);
				return [];
			}
			const box = localBounds(root);
			const size = box.getSize(new Vector3());
			const [x, y, z] = hotspot.anchor;
			const react =
				hotspot.reaction === 'lift'
					? createLift(root)
					: hotspot.reaction !== 'none'
						? createBrighten(root, hotspot.reaction === 'brighten-picture')
						: () => {};
			react(0);
			return {
				...hotspot,
				key,
				react,
				amount: 0,
				position: [box.min.x + size.x * x, box.min.y + size.y * y, box.min.z + size.z * z] as [
					number,
					number,
					number
				]
			};
		});
	}

	/** Bounds in the model's own space, so the room's rotation doesn't inflate them. */
	function localBounds(root: Object3D) {
		const toScene = scene.matrixWorld.clone().invert();
		const bounds = new Box3();
		root.traverse((child) => {
			const mesh = child as Mesh;
			if (!mesh.isMesh) return;
			if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
			bounds.union(
				mesh.geometry.boundingBox!.clone().applyMatrix4(toScene.clone().multiply(mesh.matrixWorld))
			);
		});
		return bounds;
	}

	const items = createItems();

	useTask((delta) => {
		for (const item of items) {
			if (isOpen(item) && labels[item.key]) keepOnScreen(labels[item.key]);
			const target = $activeHotspot === item.key ? 1 : 0;
			if (item.amount === target) continue;
			const next = item.amount + (target - item.amount) * (1 - Math.exp(-delta * 12));
			item.amount = Math.abs(target - next) < 0.005 ? target : next;
			item.react(item.amount);
		}
	});

	$effect(() => {
		if ($activeHotspot && !touring) visited.add($activeHotspot);
	});

	/** Shows tooltips one after another, and stops as soon as the visitor does something. */
	function playTour(keys: string[], delay: number, onend?: () => void) {
		const steps = [...keys];
		let shown: string | null = null;
		let ended = false;
		let timer = setTimeout(next, delay);
		window.addEventListener('pointerdown', interrupt, true);
		window.addEventListener('keydown', interrupt, true);

		function interrupt(event: Event) {
			// The "?" button turns the tour on and off itself
			if (!(event.target as Element).closest?.('[data-hotspot-help]')) stop();
		}
		function stop() {
			if (ended) return;
			ended = true;
			clearTimeout(timer);
			window.removeEventListener('pointerdown', interrupt, true);
			window.removeEventListener('keydown', interrupt, true);
			if (shown && $activeHotspot === shown) $activeHotspot = null;
			shown = null;
			touring = false;
			onend?.();
		}
		function next() {
			// The visitor is already hovering something, so they don't need the tour
			if ($activeHotspot !== shown) return stop();
			shown = steps.shift() ?? null;
			if (!shown) return stop();
			touring = true;
			$activeHotspot = shown;
			timer = setTimeout(next, INTRO_STEP_MS);
		}
		return stop;
	}

	onMount(() => {
		const narrow = window.matchMedia('(max-width: 767px)');
		const update = () => (isNarrow = narrow.matches);
		update();
		narrow.addEventListener('change', update);

		let seen = false;
		try {
			seen = localStorage.getItem(INTRO_KEY) !== null;
			localStorage.setItem(INTRO_KEY, '1');
		} catch {
			// Storage can be blocked. The introduction then plays on every visit.
		}
		const intro = items.filter((item) => item.intro).map((item) => item.key);
		let stopTour = seen ? undefined : playTour(intro, INTRO_START_MS);

		const unsubscribe = showAllHotspots.subscribe((show) => {
			if (show) stopTour?.();
			if (!narrow.matches) return;
			if (!show) return stopTour?.();
			$activeHotspot = null;
			const all = items.filter((item) => !item.quiet).map((item) => item.key);
			stopTour = playTour(all, 0, () => ($showAllHotspots = false));
		});

		return () => {
			narrow.removeEventListener('change', update);
			unsubscribe();
			stopTour?.();
		};
	});
</script>

{#each items as item (item.key)}
	<HTML position={item.position} zIndexRange={[20, 10]} pointerEvents="none">
		<button
			type="button"
			class="hotspot"
			class:away={stage.mode !== 'room'}
			class:open={isOpen(item)}
			class:dotted={!item.quiet && !visited.has(item.key)}
			data-side={item.side}
			data-hotspot={item.key}
			onclick={() => onselect(item.key)}
			onfocus={(event) => {
				if (event.currentTarget.matches(':focus-visible')) $activeHotspot = item.key;
			}}
			onblur={() => {
				if ($activeHotspot === item.key) $activeHotspot = null;
			}}
		>
			<span class="dot"></span>
			<span class="label" bind:this={labels[item.key]}>{item.label}</span>
		</button>
	</HTML>
{/each}

<style>
	.hotspot {
		position: absolute;
		width: 0;
		height: 0;
		padding: 0;
		border: 0;
		background: none;
		outline: none;
		/* Clicks reach the 3D object underneath, which is what the visitor is aiming at. */
		pointer-events: none;
	}

	/* The tooltips belong to the full-screen room, not to the page around it. */
	.away {
		visibility: hidden;
	}

	.dot {
		display: none;
		position: absolute;
		width: 12px;
		height: 12px;
		margin: -6px;
		border-radius: 50%;
		background: #fff;
		box-shadow:
			0 0 0 4px rgb(255 255 255 / 0.3),
			0 1px 4px rgb(0 0 0 / 0.5);
	}

	/* Phones and tablets have no hover, so dots mark what can be tapped. */
	@media (hover: none) {
		.dotted:not(.open) .dot {
			display: block;
		}
	}

	.label {
		position: absolute;
		width: max-content;
		padding: 7px 12px;
		border-radius: 10px;
		background: rgb(24 20 17 / 0.92);
		color: #fff;
		font-size: 14px;
		line-height: 1.3;
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.35);
		opacity: 0;
		transition: opacity 0.2s ease;
	}

	.open .label {
		opacity: 1;
	}

	.hotspot:focus-visible .label {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	[data-side='top'] .label {
		bottom: 12px;
		translate: -50% 0;
	}
	[data-side='bottom'] .label {
		top: 12px;
		translate: -50% 0;
	}
	[data-side='left'] .label {
		right: 12px;
		translate: 0 -50%;
	}
	[data-side='right'] .label {
		left: 12px;
		translate: 0 -50%;
	}
</style>
