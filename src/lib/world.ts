import type { Place } from '$lib/config/story';

/**
 * What the scroll position means for the 3D scene. The camera rig writes it every
 * frame and the scene reads it every frame, so it is a plain object on purpose.
 */
export const world = {
	/** The landscape behind the room. */
	place: 'himalaya' as Place,
	/** The page's opening words are on screen, straight on top of the landscape. */
	words: 1,
	/** The projects, story or resume are on screen, straight on top of the landscape. */
	reading: 0,
	/** Which project is in front of the visitor. 1.5 is halfway from the second to the third. */
	project: 0,
	/** How much the project pieces are out in the room, 0 to 1. */
	projects: 0,
	/** Snow falling in the room, 0 to 1. */
	snow: 0,
	/** How far the camera has turned, in radians. Moves the landscape behind the room. */
	turn: 0,
	/** 0 while the poster fills the screen, 1 once the room is out in the open. */
	open: 0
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
