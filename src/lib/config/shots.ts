/**
 * How the camera looks at the room. Positions are in the room model's own space: the
 * wall with the map, poster and desk is at x = -1.5, and x points from it into the room.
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
	width: 5.2,
	height: 5.1,
	distance: 8
};

/** The closed room is as small as the window of the monastery that it lives behind. */
export const CLOSED: Shot = { ...ROOM, turn: -125, width: 420, height: 230 };

/** Turned towards the map and the mountain poster. */
export const NEPAL: Shot = { ...ROOM, turn: -10, tilt: 9 };
