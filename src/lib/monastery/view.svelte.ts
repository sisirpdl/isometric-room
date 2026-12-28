import { Euler, MathUtils } from 'three';
import { ease } from '$lib/world';

/** Half of what the model's own camera sees, in degrees. Nothing was built outside it. */
const BUILT = { side: 27.2, up: 16.1 };
/** How far past that the view may turn before an edge shows. */
const SPARE = { side: 6.5, up: 7, down: 0.5 };
/** Where the monastery stands, in degrees. Turning left counts as positive. */
const MONASTERY = { turn: 3.3, tilt: 5.5 };
const LARGEST_ZOOM = 3.2;
const ROOM_ZOOM = 1.5;

/** Where the visitor looks on the first screen, and what the pointer is over. */
class View {
	/** What a click would do here, next to the pointer. */
	label = $state('');

	/** Now, in degrees. */
	turn = 0;
	tilt = 0;
	zoom = 1;
	/** Where the visitor asked to look. */
	goal = { turn: 0, tilt: 0, zoom: 1 };
	/** Half the height and width of the picture, as seen by the camera. */
	tall = 0.28;
	wide = 0.5;
	#narrow: boolean | undefined;

	/** The words cover the left side, so the monastery starts right of the middle. */
	goHome() {
		this.goal = this.#narrow
			? { turn: MONASTERY.turn, tilt: -1, zoom: 1 }
			: { turn: 5.2, tilt: 0, zoom: 1.06 };
	}

	resize(aspect: number, narrow: boolean) {
		const { degToRad } = MathUtils;
		this.tall = Math.min(
			Math.tan(degToRad(BUILT.up - 0.3)),
			Math.tan(degToRad(BUILT.side - 0.6)) / aspect
		);
		this.wide = this.tall * aspect;
		if (this.#narrow === narrow) return;
		this.#narrow = narrow;
		this.goHome();
		Object.assign(this, this.goal);
	}

	/** Keeps the view on what was built. Closer up, there is more room to look around. */
	#limits(zoom: number) {
		const side = MathUtils.radToDeg(Math.atan(this.wide / zoom));
		const up = MathUtils.radToDeg(Math.atan(this.tall / zoom));
		return {
			turn: Math.max(0, BUILT.side + SPARE.side - side),
			high: Math.max(0, BUILT.up + SPARE.up - up),
			low: Math.min(0, up - BUILT.up - SPARE.down)
		};
	}

	/** Moves the picture with the finger or the mouse. `height` is the screen's height in pixels. */
	drag(x: number, y: number, height: number) {
		const perPixel = MathUtils.radToDeg((2 * this.tall) / this.zoom / height);
		this.look(this.goal.turn + x * perPixel, this.goal.tilt + y * perPixel);
	}

	look(turn: number, tilt: number, zoom = this.goal.zoom) {
		const { clamp } = MathUtils;
		zoom = clamp(zoom, 1, LARGEST_ZOOM);
		const { turn: side, high, low } = this.#limits(zoom);
		this.goal = { turn: clamp(turn, -side, side), tilt: clamp(tilt, low, high), zoom };
	}

	/** Zooms on the point under the pointer. `x` and `y` go from -1 to 1 across the screen. */
	zoomAt(factor: number, x: number, y: number) {
		const { radToDeg, clamp } = MathUtils;
		const zoom = clamp(this.goal.zoom * factor, 1, LARGEST_ZOOM);
		const change = 1 / this.goal.zoom - 1 / zoom;
		this.look(
			this.goal.turn - radToDeg(x * this.wide * change),
			this.goal.tilt + radToDeg(y * this.tall * change),
			zoom
		);
	}

	get euler() {
		const { degToRad } = MathUtils;
		return new Euler(degToRad(this.tilt), degToRad(this.turn), 0, 'YXZ');
	}

	/** How far the view is turned within its limits, from -1 to 1. */
	get share() {
		return this.turn / Math.max(1, this.#limits(this.zoom).turn);
	}

	update(delta: number, roomOpen: boolean, instant: boolean) {
		const goal = roomOpen ? { ...MONASTERY, zoom: ROOM_ZOOM } : this.goal;
		const speed = instant ? 1000 : roomOpen ? 2 : 7;
		this.turn = ease(this.turn, goal.turn, speed, delta);
		this.tilt = ease(this.tilt, goal.tilt, speed, delta);
		this.zoom = ease(this.zoom, goal.zoom, speed, delta);
	}
}

export const view = new View();
