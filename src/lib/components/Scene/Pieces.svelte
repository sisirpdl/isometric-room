<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T, useTask, useThrelte } from '@threlte/core';
	import {
		BoxGeometry,
		Color,
		Euler,
		Float32BufferAttribute,
		Group,
		InstancedMesh,
		Matrix4,
		MeshBasicMaterial,
		OrthographicCamera,
		Quaternion,
		Vector3
	} from 'three';
	import { prefersReducedMotion } from 'svelte/motion';
	import { ROOM_POSITION, ROOM_TURN } from '$lib/config/room';
	import { ease, random, world } from '$lib/world';

	/**
	 * A hundred small pieces that fly out of the monitor and build a scene for each
	 * project in the space above its card: a beating heart, files, two phones, coins and
	 * a pile of paper. The same pieces rebuild themselves every time. At the end they
	 * are pages from the printer.
	 */
	const COUNT = 100;
	const PIECE = 0.12;
	/** How much space a scene needs on each axis, in the units its pieces are placed in. */
	const SCENE_SIZE = 2.2;
	/** Distance from the camera, so the scenes are always in front of the room. */
	const IN_FRONT = 2;

	/** Where one piece wants to be. x and y are on a plane that faces the visitor. */
	interface Place {
		x: number;
		y: number;
		z: number;
		width: number;
		height: number;
		spin: number;
		flip: number;
		color: string;
		/** Jump there instead of flying, for pieces that go round in a loop. */
		jump: boolean;
	}
	const place: Place = {
		x: 0,
		y: 0,
		z: 0,
		width: 1,
		height: 1,
		spin: 0,
		flip: 0,
		color: '#fff',
		jump: false
	};
	const set = (values: Partial<Place>) =>
		Object.assign(
			place,
			{ x: 0, y: 0, z: 0, width: 1, height: 1, spin: 0, flip: 0, color: '#fff', jump: false },
			values
		);
	const hide = () => set({ width: 0, height: 0 });

	/** BitLazarus: rows of dead, fallen files. One by one they stand up and light up. */
	function files(i: number, time: number) {
		const column = i % 10;
		const row = Math.floor(i / 10);
		const life = (random(i) + time * 0.07) % 1;
		const alive = life > 0.35;
		const waking = Math.max(0, 1 - Math.abs(life - 0.38) * 25);
		set({
			x: (column - 4.5) * 0.165,
			y: (4.5 - row) * 0.165 + waking * 0.08,
			z: alive ? 0.05 + waking * 0.25 : 0,
			width: 0.95 + waking * 0.4,
			height: 1.15 + waking * 0.4,
			spin: alive ? 0 : (random(i, 2) - 0.5) * 1.5,
			flip: alive ? 0 : 0.9,
			color: alive ? (waking > 0.1 ? '#ffffff' : i % 7 === 0 ? '#f6b71e' : '#6fb4ff') : '#4a5568'
		});
	}

	const ROBOT = ['.aaa.', 'aeaea', 'aaaaa', 'ammma', '.aaa.'];
	/** AgentPay: two robots throw coins to each other. */
	function coins(i: number, time: number) {
		if (i < 50) {
			const right = i >= 25;
			const cell = i % 25;
			const row = Math.floor(cell / 5);
			const kind = ROBOT[row][cell % 5];
			if (kind === '.') return hide();
			const nod = Math.sin(time * 2.4 + (right ? Math.PI : 0)) * 0.025;
			return set({
				x: (right ? 0.72 : -0.72) + ((cell % 5) - 2) * 0.125,
				y: -0.32 + (2 - row) * 0.125 + nod,
				z: 0.1,
				color: kind === 'a' ? (right ? '#5b86c4' : '#d5574c') : '#16233a'
			});
		}
		if (i % 6 > 1) return hide();
		const back = i % 2 === 0;
		const along = ((i - 50) / 50 + time * 0.13) % 1;
		const size = Math.min(1, Math.sin(along * Math.PI) * 5) * 1.05;
		set({
			x: (back ? 1 : -1) * (0.62 - along * 1.24),
			y: (back ? -0.05 : 0.2) + Math.sin(along * Math.PI) * (back ? 0.4 : 0.6),
			z: 0.2 + (random(i) - 0.5) * 0.2,
			width: size,
			height: size,
			flip: time * 3 + i,
			color: i % 4 ? '#f6b71e' : '#ffd766',
			jump: along < 0.02
		});
	}

	const HEART = [
		'.hh....hh.',
		'hhhh..hhhh',
		'hhhhhhhhhh',
		'hhhhhhhhhh',
		'.hhhhhhhh.',
		'..hhhhhh..',
		'...hhhh...',
		'....hh....'
	].flatMap((line, row) =>
		[...line].flatMap((kind, column) => (kind === 'h' ? [{ row, column }] : []))
	);
	/** Clutch: a beating heart, with its heartbeat running underneath. */
	function heart(i: number, time: number) {
		const beat = (time * 1.15) % 1;
		const thump =
			Math.exp(-(((beat - 0.1) / 0.07) ** 2)) + 0.6 * Math.exp(-(((beat - 0.32) / 0.08) ** 2));
		const cell = HEART[i];
		if (cell) {
			const grow = 1 + thump * 0.1;
			return set({
				x: (cell.column - 4.5) * 0.14 * grow,
				y: (0.25 + (3.5 - cell.row) * 0.14) * grow,
				z: thump * 0.15,
				width: 1.05 * grow,
				height: 1.05 * grow,
				color: cell.row < 2 && cell.column < 4 ? '#f1ff9a' : '#d2f52c'
			});
		}
		const along = (i - HEART.length) / (COUNT - HEART.length);
		const wave = (along * 2 - time * 1.15 + 100) % 1;
		const spike =
			Math.exp(-(((wave - 0.5) / 0.045) ** 2)) - 0.35 * Math.exp(-(((wave - 0.6) / 0.05) ** 2));
		set({
			x: (along - 0.5) * 2.1,
			y: -0.78 + spike * 0.34,
			width: 0.42,
			height: 0.42 + Math.abs(spike) * 0.6,
			color: spike > 0.3 ? '#ffffff' : '#7db7ff'
		});
	}

	/** LLMHub: one phone sends its model to the other, piece by piece, with no internet. */
	function phones(i: number, time: number) {
		const EDGE = 26;
		const LINES = 8;
		const step = time * 0.22;
		const sent = (step % 1) * 1.25;
		if (i < EDGE * 2) {
			const right = i >= EDGE;
			const k = i % EDGE;
			// Down both sides, then along the top and the bottom
			const [x, y] =
				k < 18 ? [k < 9 ? -2.5 : 2.5, (k % 9) - 4] : [((k - 18) % 4) - 1.5, k < 22 ? 4.5 : -4.5];
			return set({
				x: (right ? 0.64 : -0.64) + x * 0.125,
				y: y * 0.16,
				width: k < 18 ? 0.5 : 1.15,
				height: k < 18 ? 1.4 : 0.5,
				color: '#fff4e6'
			});
		}
		const k = i - EDGE * 2;
		if (k < LINES * 2) {
			const right = k >= LINES;
			const line = k % LINES;
			const full = right ? Math.min(1, Math.max(0, sent * LINES - line)) : 1;
			const width = (2.6 + random(line, 3) * 1.2) * full;
			return set({
				x: (right ? 0.64 : -0.64) - 0.23 + width * 0.06,
				y: (3.5 - line) * 0.15,
				width,
				height: full * 0.55,
				color: line % 4 === 0 ? '#f6b71e' : '#ff9b85'
			});
		}
		if (k === 32 || k === 33) {
			// The dark body of each phone, behind everything else
			return set({
				x: k === 32 ? -0.64 : 0.64,
				z: -0.05,
				width: 5,
				height: 11.6,
				color: '#1d1016'
			});
		}
		if (k > 33) return hide();
		const along = (time * 0.55 + (k - 16) / 16) % 1;
		const size = sent < 1.05 ? Math.min(1, Math.sin(along * Math.PI) * 5) * 0.75 : 0;
		set({
			x: -0.34 + along * 0.68,
			y: Math.sin(along * Math.PI) * 0.12 + (random(k) - 0.5) * 0.5,
			z: 0.2,
			width: size,
			height: size,
			flip: time * 2 + k,
			color: '#f6b71e',
			jump: along < 0.03
		});
	}

	/** A-Level Notes: a messy pile, and the right note flying out of it. */
	function papers(i: number, time: number) {
		const turn = Math.floor(time / 2.6);
		const chosen = (turn * 37) % COUNT;
		if (i === chosen) {
			return set({
				x: 0,
				y: 0.42,
				z: 0.6,
				width: 5.2,
				height: 6.4,
				spin: Math.sin(time * 1.6) * 0.05,
				color: '#f6b71e'
			});
		}
		const spread = random(i, 4) * 2 - 1;
		const heap = random(i, 5) * (1 - Math.abs(spread));
		set({
			x: spread * 0.95,
			y: -0.85 + heap * 0.75,
			z: (random(i, 6) - 0.5) * 0.4,
			width: 1.5,
			height: 1.9,
			spin: (random(i, 7) - 0.5) * 2.6,
			color: ['#ffffff', '#f1e7d2', '#dfe8f4'][i % 3]
		});
	}

	const SCENES = [heart, files, phones, coins, papers];

	/** The end: pages stream out of the printer and sail off. */
	function pages(i: number, time: number, from: Vector3) {
		if (i % 7) return hide();
		const along = (i / COUNT + time * 0.06) % 1;
		const size = Math.min(1, along * 8) * Math.min(1, (1 - along) * 5);
		set({
			x: from.x + along * 1.5 + Math.sin(along * 9 + i) * 0.24,
			y: from.y + along * 2.2 - Math.sin(along * Math.PI) * 0.25,
			z: from.z + 0.2 + along * 0.6,
			width: 1.7 * size,
			height: 2.2 * size,
			spin: Math.sin(along * 7 + i) * 0.7,
			flip: Math.sin(along * 11 + i) * 0.7,
			color: i % 21 ? '#ffffff' : '#f6b71e',
			jump: along < 0.012
		});
	}

	const toWorld = (x: number, y: number, z: number) =>
		new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), ROOM_TURN).add(ROOM_POSITION);
	const middle = toWorld(0.55, 1.2, 0.35);
	const monitor = toWorld(-1.33, 0.91, -0.95);
	const printer = toWorld(-1.05, 0.2, -0.35);

	const { camera, size } = useThrelte();
	const group = new Group();

	const box = new BoxGeometry(PIECE, PIECE, 0.014);
	// The sides are darker than the front, because these pieces have no light of their own
	const normals = box.getAttribute('normal');
	const shades = Array.from({ length: normals.count }, (_, i) =>
		Math.abs(normals.getZ(i)) > 0.5 ? 1 : normals.getY(i) > 0.5 ? 0.85 : 0.6
	).flatMap((shade) => [shade, shade, shade]);
	box.setAttribute('color', new Float32BufferAttribute(shades, 3));
	const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
	const mesh = new InstancedMesh(box, material, COUNT);
	mesh.frustumCulled = false;
	mesh.raycast = () => {};
	group.add(mesh);

	const pieces = Array.from({ length: COUNT }, (_, i) => ({
		position: new Vector3(),
		width: 0,
		height: 0,
		spin: 0,
		flip: 0,
		color: new Color('#ffffff'),
		speed: 3.5 + random(i, 9) * 4
	}));
	for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, pieces[i].color);

	const matrix = new Matrix4();
	const turned = new Quaternion();
	const angles = new Euler();
	const scale = new Vector3();
	const color = new Color();
	const target = new Vector3();
	const origin = new Vector3();
	const inverse = new Quaternion();
	let time = 0;

	let spots: HTMLElement[] = [];
	let spot: number | undefined;
	const previous = new Matrix4();
	const toSpot = new Matrix4();
	const right = new Vector3();
	const up = new Vector3();
	const forward = new Vector3();

	/** Puts the group on the empty space above a project's card, or in the room for the printer. */
	function placeGroup(next: number | undefined) {
		previous.compose(group.position, group.quaternion, group.scale);
		const oldScale = group.scale.x;
		const view = $camera as OrthographicCamera;
		group.quaternion.copy(view.quaternion);
		if (spots.length === 0) spots = [...document.querySelectorAll<HTMLElement>('[data-scene]')];
		const space = next === undefined ? undefined : spots[next];
		if (space) {
			const { left, top, width, height } = space.getBoundingClientRect();
			const pixel = (view.right - view.left) / view.zoom / $size.width;
			view.matrixWorld.extractBasis(right, up, forward);
			group.position
				.copy(view.position)
				.addScaledVector(right, (left + width / 2 - $size.width / 2) * pixel)
				.addScaledVector(up, ($size.height / 2 - top - height / 2) * pixel)
				.addScaledVector(forward, -IN_FRONT);
			group.scale.setScalar((Math.min(width, height) * pixel) / SCENE_SIZE);
		} else {
			group.position.copy(middle);
			group.scale.setScalar(1);
		}
		if (spot === next) return;
		spot = next;
		// The pieces stay where they were on the screen, and fly to the new spot from there
		group.updateMatrixWorld();
		toSpot.copy(group.matrixWorld).invert().multiply(previous);
		const resize = oldScale / group.scale.x;
		for (const piece of pieces) {
			piece.position.applyMatrix4(toSpot);
			piece.width *= resize;
			piece.height *= resize;
		}
	}

	useTask((delta) => {
		const step = Math.min(delta, 0.1);
		const still = prefersReducedMotion.current;
		time += still ? 0 : step;
		const printing = world.pages > 0.02;
		const strength = printing ? world.pages : world.projects;
		mesh.visible = strength > 0.01 || pieces[0].width > 0.01;
		if (!mesh.visible) return;

		const index = Math.round(world.project);
		placeGroup(printing ? undefined : index);
		inverse.copy(group.quaternion).invert();
		origin
			.copy(printing ? printer : monitor)
			.sub(group.position)
			.applyQuaternion(inverse)
			.divideScalar(group.scale.x);
		const scene = SCENES[index];

		pieces.forEach((piece, i) => {
			// Without motion, show one clear moment of each scene
			if (printing) pages(i, still ? 3 : time, origin);
			else scene(i, still ? 5 : time);
			// Pieces leave the monitor one after another, and go back the same way
			const out = Math.min(1, Math.max(0, strength * 1.6 - random(i, 3) * 0.6));
			target.set(place.x, place.y, place.z).lerp(origin, 1 - out);
			const speed = still || place.jump ? 1000 : piece.speed;
			const amount = 1 - Math.exp(-step * speed);
			piece.position.lerp(target, amount);
			piece.width = ease(piece.width, place.width * out, speed, step);
			piece.height = ease(piece.height, place.height * out, speed, step);
			piece.spin = ease(piece.spin, place.spin, speed, step);
			piece.flip = ease(piece.flip, place.flip, speed, step);
			piece.color.lerp(color.set(place.color), amount);

			turned.setFromEuler(angles.set(0, piece.flip, piece.spin));
			scale.set(Math.max(piece.width, 1e-4), Math.max(piece.height, 1e-4), 1);
			mesh.setMatrixAt(i, matrix.compose(piece.position, turned, scale));
			mesh.setColorAt(i, piece.color);
		});
		mesh.instanceMatrix.needsUpdate = true;
		if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
	});

	onDestroy(() => {
		mesh.dispose();
		box.dispose();
		material.dispose();
	});
</script>

<T is={group} />
