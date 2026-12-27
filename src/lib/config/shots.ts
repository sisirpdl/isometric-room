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
	distance: 8
};

/**
 * Every stop on the page keeps the same distance and only turns the room. The words
 * are on the left of it, or below it on narrow screens.
 */
const HOME: Shot = {
	...ROOM,
	wide: [0.17, 0.02],
	narrow: [0, 0.17],
	wideArea: [0.6, 0.86],
	narrowArea: [0.86, 0.56]
};
const turnTo = (turn: number, tilt: number): Shot => ({ ...HOME, turn, tilt });

export const PAGE_SHOTS: Record<ShotName, Shot> = {
	home: HOME,
	monitor: turnTo(-27, 20),
	map: turnTo(-13, 13),
	printer: turnTo(-30, 38)
};

/** Turned towards the map and the mountain poster. */
export const NEPAL_VIEW = { turn: -10, tilt: 9 };

/** How far the room can be dragged at a stop. Further round, the walls hide the room. */
export const DRAG_LIMITS = { turn: [-88, -2], tilt: [4, 75] };

/** Places on the wall map, a little in front of it. */
export const NEPAL: [number, number, number] = [-1.36, 1.758, 0.318];
export const MADISON: [number, number, number] = [-1.36, 1.836, 1.1];
export const BOSTON: [number, number, number] = [-1.36, 1.828, 0.988];
export const SIOUX_FALLS: [number, number, number] = [-1.36, 1.833, 1.098];
export const CHICAGO: [number, number, number] = [-1.36, 1.826, 1.059];
