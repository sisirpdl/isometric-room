/**
 * Shared state of the one continuous camera shot.
 *
 * opening: the mountains fill the screen while the room loads
 * page:    scrolling moves the camera
 * room:    the room is open full screen and the visitor moves the camera
 */
export type StageMode = 'opening' | 'page' | 'room';

export type ShotName = 'home' | 'monitor' | 'map' | 'printer';
export const SHOTS: ShotName[] = ['home', 'monitor', 'map', 'printer'];

class Stage {
	mode = $state<StageMode>('opening');
	/** The camera has pulled back from the poster far enough to show the page. */
	revealed = $state(false);
	/** The room was opened at least once, so its tooltips exist. */
	roomSeen = $state(false);
	/** The projects cover the whole screen, so the room does not need drawing. */
	covered = $state(false);

	openRoom() {
		this.roomSeen = true;
		this.revealed = true;
		this.mode = 'room';
	}

	closeRoom() {
		this.mode = 'page';
	}
}

export const stage = new Stage();

export interface ScrollPosition {
	/** Index of the shot the camera is leaving. */
	from: number;
	/** 0 at that shot, 1 at the next one. */
	travel: number;
	/** How far the visitor has read through each shot's section, 0 to 1. */
	read: Record<ShotName, number>;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Turns the scroll position into a camera position. Every section marked with
 * data-shot holds the camera still while it is on screen, and the gaps between
 * sections are where the camera travels.
 */
export class ScrollTrack {
	#stops: { name: ShotName; start: number; end: number }[] = [];
	#cover = { top: Infinity, bottom: 0 };
	#smoothed = -1;

	measure() {
		const view = window.innerHeight;
		const last = document.documentElement.scrollHeight - view;
		this.#stops = SHOTS.flatMap((name) => {
			const section = document.querySelector(`[data-shot="${name}"]`);
			if (!section) return [];
			const top = section.getBoundingClientRect().top + window.scrollY;
			const bottom = top + section.clientHeight;
			if (name === 'home') return { name, start: 0, end: 0 };
			// Arrive just before the section does, and leave when it is nearly gone.
			const start = top - view * 0.95;
			return { name, start, end: Math.min(last, Math.max(start + 1, bottom - view * 0.15)) };
		});
		const cover = document.querySelector('[data-cover]')?.getBoundingClientRect();
		if (cover) this.#cover = { top: cover.top + scrollY, bottom: cover.bottom + scrollY - view };
	}

	/** True while the page hides the whole camera picture. */
	get covered() {
		return window.scrollY > this.#cover.top && window.scrollY < this.#cover.bottom;
	}

	/** Eases towards the real scroll position, so a mouse wheel does not jerk the camera. */
	update(delta: number, instant: boolean): ScrollPosition {
		const target = window.scrollY;
		if (this.#smoothed < 0 || instant) this.#smoothed = target;
		this.#smoothed += (target - this.#smoothed) * (1 - Math.exp(-delta * 9));
		const y = this.#smoothed;

		const read = { home: 0, monitor: 0, map: 0, printer: 0 };
		for (const stop of this.#stops) {
			read[stop.name] = clamp((y - stop.start) / Math.max(1, stop.end - stop.start));
		}

		let from = 0;
		while (this.#stops[from + 1] && y >= this.#stops[from + 1].start) from++;
		const here = this.#stops[from];
		const next = this.#stops[from + 1];
		const travel = next ? clamp((y - here.end) / Math.max(1, next.start - here.end)) : 0;
		return { from, travel, read };
	}
}
