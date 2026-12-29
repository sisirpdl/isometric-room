import { Euler, MathUtils } from 'three';
import { ease } from '$lib/world';

/** What was built, in degrees from straight ahead. Beyond it the scene has no shapes. */
const BUILT = { left: 36, right: 37.5, up: 27, down: 50 };
/** Half of what the first screen shows, in degrees. */
const SEEN = { side: 26.6, up: 15.8, narrow: 19.5 };
/** Where the window of the room is, in degrees. Turning left counts as positive. */
const WINDOW = { turn: 7.2, tilt: 2.5 };
const LARGEST_ZOOM = 3.2;
const ROOM_ZOOM = 1.5;
/** A slip of the finger, in degrees, does not count as looking around. */
const NEAR_HOME = 2;

/** Where the visitor looks on the first screen, and what the pointer is over. */
class View {
	/** What a click would do here, next to the pointer. */
	label = $state('');
	/** The visitor has started to look around, so the words have made way for good. */
	away = $state(false);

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

	/** The first view. The words cover the left side, so the monastery starts right of the middle. */
	goHome() {
		this.goal = { ...this.#home };
	}

	get #home() {
		return this.#narrow ? { turn: 3.3, tilt: -6, zoom: 1 } : { turn: 5.2, tilt: -1.5, zoom: 1.06 };
	}

	resize(aspect: number, narrow: boolean) {
		const { degToRad } = MathUtils;
		this.tall = Math.min(
			Math.tan(degToRad(narrow ? SEEN.narrow : SEEN.up)),
			Math.tan(degToRad(SEEN.side)) / aspect
		);
		this.wide = this.tall * aspect;
		if (this.#narrow === narrow) return;
		this.#narrow = narrow;
		this.goHome();
		Object.assign(this, this.goal);
	}

	/** Keeps the view on what was built. Closer up, there is more room to look around. */
	#limits(zoom: number, tilt: number) {
		const { radToDeg, degToRad } = MathUtils;
		const [wide, tall] = [this.wide / zoom, this.tall / zoom];
		const up = radToDeg(Math.atan(tall));
		const high = Math.max(0, BUILT.up - up);
		const low = Math.min(0, up - BUILT.down);
		// Looking up or down, the corners of the picture reach further to the side
		const steep = degToRad(Math.abs(MathUtils.clamp(tilt, low, high)));
		const side = radToDeg(Math.atan(wide / (Math.cos(steep) - tall * Math.sin(steep))));
		return {
			left: Math.max(0, BUILT.left - side),
			right: Math.max(0, BUILT.right - side),
			high,
			low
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
		const { left, right, high, low } = this.#limits(zoom, tilt);
		this.goal = { turn: clamp(turn, -right, left), tilt: clamp(tilt, low, high), zoom };
		const home = this.#home;
		const turned = Math.hypot(this.goal.turn - home.turn, this.goal.tilt - home.tilt);
		if (turned > NEAR_HOME || zoom > home.zoom + 0.12) this.away = true;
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
		const { left, right } = this.#limits(this.zoom, this.tilt);
		return MathUtils.clamp(this.turn / Math.max(6, this.turn > 0 ? left : right), -1, 1);
	}

	update(delta: number, roomOpen: boolean, instant: boolean) {
		const goal = roomOpen ? { ...WINDOW, zoom: ROOM_ZOOM } : this.goal;
		const speed = instant ? 1000 : roomOpen ? 2 : 7;
		this.turn = ease(this.turn, goal.turn, speed, delta);
		this.tilt = ease(this.tilt, goal.tilt, speed, delta);
		this.zoom = ease(this.zoom, goal.zoom, speed, delta);
	}
}

export const view = new View();
