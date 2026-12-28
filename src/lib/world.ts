/**
 * What the 3D scenes tell each other every frame. The camera rig writes it and the
 * rest reads it, so it is a plain object on purpose.
 */
export const world = {
	/** Snow falling in the room, 0 to 1. */
	snow: 0,
	/** 0 while the room is out of sight, 1 once it is open. */
	open: 0,
	/** Where the room's window in the monastery is on the screen, from -1 to 1. */
	window: { x: 0, y: 0.1 }
};

export const smoothstep = (from: number, to: number, value: number) => {
	const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
	return t * t * (3 - 2 * t);
};

/** Moves a value towards its goal at the same speed on every screen. */
export const ease = (value: number, goal: number, speed: number, delta: number) =>
	value + (goal - value) * (1 - Math.exp(-delta * speed));

/** A steady pseudo-random number from 0 to 1 for a whole number. */
export const random = (index: number, seed = 0) => {
	const x = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453;
	return x - Math.floor(x);
};
