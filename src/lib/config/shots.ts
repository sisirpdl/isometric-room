import type { ShotName } from '$lib/stage.svelte';

/**
 * Where the camera looks in each part of the page. Positions are in the room
 * model's own space: the wall with the map, poster and desk is at x = -1.5, and
 * x points from it into the room.
 */
export interface Shot {
	/** Point in the middle of the picture. */
	target: [number, number, number];
	/** Degrees around the room. 0 looks straight at the desk wall, -90 at the wall with the words. */
	turn: number;
	/** Degrees above the horizon. */
	tilt: number;
	/** Size of the area to show, in metres. */
	width: number;
	height: number;
	/** contain keeps the area inside the picture, cover fills the picture with it. */
	fit: 'contain' | 'cover';
	/** How far away the camera stands. Anything closer to it is not drawn. */
	distance: number;
	/** Where the target sits in the picture. 0 is the middle, 1 is a full screen to the right or up. */
	wide?: [number, number];
	/** Same for narrow screens, where the words go below the room instead of beside it. */
	narrow?: [number, number];
	/** Space the picture may use, as a share of the screen. */
	wideArea?: [number, number];
	narrowArea?: [number, number];
}

export const POSTER = {
	position: [-1.404, 1.8, -0.92] as [number, number, number],
	width: 0.9,
	height: 0.504
};

/** The mountains, seen so close that the poster's edges are outside the screen. */
export const OPENING: Shot = {
	target: POSTER.position,
	turn: 0,
	tilt: 0,
	width: POSTER.width,
	height: POSTER.height,
	fit: 'cover',
	distance: 0.4
};

export const ROOM: Shot = {
	target: [0.05, 1, 0],
	turn: -46.9,
	tilt: 28.9,
	width: 4.75,
	height: 4.6,
	fit: 'contain',
	distance: 30
};

export const PAGE_SHOTS: Record<ShotName, Shot> = {
	home: {
		...ROOM,
		wide: [0.17, -0.01],
		narrow: [0, 0.17],
		wideArea: [0.6, 0.9],
		narrowArea: [0.92, 0.56]
	},
	monitor: {
		target: [-1.36, 0.91, -0.95],
		turn: 0,
		tilt: 0,
		width: 0.5,
		height: 0.28,
		fit: 'cover',
		distance: 0.45
	},
	map: {
		target: [-1.4, 1.36, 0.67],
		turn: 0,
		tilt: 0,
		width: 1.85,
		height: 1.25,
		fit: 'contain',
		distance: 4,
		wide: [-0.17, 0],
		narrow: [0, 0.18],
		wideArea: [0.62, 0.9],
		narrowArea: [1.06, 0.5]
	},
	printer: {
		target: [-1.08, 0.2, -0.35],
		turn: -38,
		tilt: 24,
		width: 0.95,
		height: 0.7,
		fit: 'contain',
		distance: 3,
		wide: [0.2, -0.04],
		narrow: [0, 0.22],
		wideArea: [0.55, 0.75],
		narrowArea: [1, 0.5]
	}
};

export const NARROW_SCREEN = 768;

/** Places on the wall map, a little in front of it. */
export const NEPAL: [number, number, number] = [-1.36, 1.758, 0.318];
export const SOUTH_DAKOTA: [number, number, number] = [-1.36, 1.836, 1.1];
