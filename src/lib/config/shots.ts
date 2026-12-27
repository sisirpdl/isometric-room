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

export const ROOM: Shot = {
	target: [0.05, 1, 0],
	turn: -46.9,
	tilt: 28.9,
	width: 4.75,
	height: 4.6,
	distance: 8
};

/**
 * The room floats beside the words on the first screen and at the resume, and is out of
 * sight in between, so the landscape has that space to itself.
 */
const HOME: Shot = {
	...ROOM,
	wide: [0.2, 0],
	narrow: [0, 0.19],
	wideArea: [0.5, 0.65],
	narrowArea: [0.74, 0.48]
};
const AWAY: Shot = { ...HOME, wide: [0.95, 0.15], narrow: [0, 1] };

/** Before the first screen, the room waits below the edge. */
export const OPENING: Shot = { ...HOME, turn: -75, wide: [0.2, -1], narrow: [0, -1.2] };

export const PAGE_SHOTS: Record<ShotName, Shot> = {
	home: HOME,
	monitor: { ...AWAY, turn: -27, tilt: 20 },
	map: { ...AWAY, turn: -13, tilt: 13 },
	printer: { ...HOME, turn: -30, tilt: 38 }
};

/** Turned towards the map and the mountain poster. */
export const NEPAL_VIEW = { turn: -10, tilt: 9 };

/** How far the room can be dragged at a stop. Further round, the walls hide the room. */
export const DRAG_LIMITS = { turn: [-88, -2], tilt: [4, 75] };
