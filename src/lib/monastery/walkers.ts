import {
	BufferGeometry,
	CircleGeometry,
	Color,
	Group,
	MathUtils,
	Mesh,
	MeshBasicMaterial,
	ShaderMaterial,
	SphereGeometry,
	Vector3,
	type Object3D
} from 'three';
import { ease } from '$lib/world';
import { air } from './life';
import { LIGHT } from './pictures';
import scene from './scene.json';

/**
 * Everybody who walks: monks, the porter, the dog and the snow leopard. The lines they walk on
 * were drawn in Blender, on the real steps and ledges. They wait for each other, and two people
 * who pass each other stop and bow.
 */

type Line = number[][];

const STRIDE_M = 1.15;
/** Closer than this to the end of a line that leads into a house, a person is inside. */
const INSIDE_M = 0.9;
const DOOR_M = 5;
/** People see each other coming, step aside, and bow when they stand this close. */
const ASIDE_M = 5;
const BOW_M = 1.7;
const BOW_S = 2.6;
const GAP_M = 2.4;
/** The clock moves in steps no longer than this, and catches up with at most a minute. */
const STEP_S = 0.1;
const CATCH_UP_S = 60;

const BODY = /* glsl */ `
	attribute vec4 color;
	uniform float stride, effort, time, wag, legs, bow, talk;
	varying vec3 vColor, vAt;
	varying float vFar;
	void main() {
		vec3 p = position;
		vAt = position;
		if (legs > 0.0) {
			// Four legs: the front left one moves together with the back right one
			float phase = stride + (p.x * p.z > 0.0 ? 0.0 : 3.1416);
			float low = smoothstep(legs, 0.05, p.y);
			p.x += effort * sin(phase) * legs * 0.36 * low;
			p.y += effort * (max(0.0, cos(phase)) * 0.09 * low + 0.015 * abs(cos(stride)));
			// The head goes down to the water, or up to somebody's hand
			p.y -= bow * smoothstep(0.1, 0.95, p.x) * 0.55;
		} else {
			// Each side of the robe swings forward in turn, feet lift, the body rises and sways
			float low = smoothstep(0.95, 0.08, p.y);
			float side = tanh(-p.z / 0.05);
			p.x += effort * (side * sin(stride) * 0.19 * low + 0.03 * p.y);
			p.y += effort * (max(0.0, side * cos(stride)) * 0.06 * smoothstep(0.3, 0.0, position.y)
				+ 0.022 * abs(cos(stride)));
			p.z -= effort * 0.022 * sin(stride) * position.y / 1.6;
			// Hands move while talking
			float hands = smoothstep(0.1, 0.26, p.x) * smoothstep(0.8, 0.95, p.y) * smoothstep(1.3, 1.1, p.y);
			p.y += talk * hands * (0.09 + 0.09 * sin(time * 5.3));
			p.z += talk * hands * sin(time * 3.1) * 0.08;
			// Bowing, and nodding along
			float bent = bow * 0.75 + talk * (0.05 + 0.05 * sin(time * 2.3));
			float up = max(0.0, p.y - 0.92);
			p.x += sin(bent) * up;
			p.y -= (1.0 - cos(bent)) * up;
		}
		// Standing still, everybody breathes. A dog wags its tail
		p.x += (1.0 - effort) * sin(time * 1.1 + stride) * 0.008 * position.y;
		p.z += wag * smoothstep(-0.45, -0.75, position.x) * sin(time * 9.0) * 0.12;

		vec3 facing = normalize(mat3(modelMatrix) * normal);
		vColor = color.rgb * (sky * (0.75 + 0.25 * facing.y) + warm * max(0.0, dot(facing, sun)));
		vec4 seen = modelViewMatrix * vec4(p, 1.0);
		vFar = -seen.z;
		// A little closer to the camera without moving on the screen, so feet never sink into a step
		seen.xyz *= 1.0 - 0.35 / vFar;
		gl_Position = projectionMatrix * seen;
	}
`;

function dress(spotted: boolean, sunny: number) {
	return new ShaderMaterial({
		uniforms: {
			stride: { value: 0 },
			effort: { value: 0 },
			wag: { value: 0 },
			legs: { value: 0 },
			bow: { value: 0 },
			talk: { value: 0 },
			time: air.time,
			sun: { value: LIGHT.sun },
			warm: { value: LIGHT.warm.clone().multiplyScalar(sunny) },
			// The leopard lives in the blue shade of the cliffs
			sky: { value: spotted ? new Color(0.46, 0.41, 0.66) : LIGHT.sky }
		},
		defines: spotted ? { SPOTTED: 1 } : {},
		vertexShader: `uniform vec3 sun, warm, sky;\n${BODY}`,
		fragmentShader: /* glsl */ `
			varying vec3 vColor, vAt;
			varying float vFar;
			void main() {
				vec3 fur = vColor;
				#ifdef SPOTTED
					// Dark rings on the back and the tail, none on the belly
					vec2 at = vec2(vAt.x * 7.0, (vAt.y + abs(vAt.z)) * 8.0);
					at.x += step(1.0, mod(at.y, 2.0)) * 0.5;
					float ring = abs(length(fract(at) - 0.5) - 0.24);
					fur *= 1.0 - 0.8 * smoothstep(0.13, 0.05, ring) * smoothstep(0.35, 0.5, vAt.y + step(vAt.x, -0.75));
				#endif
				// The air between here and there turns far people pale
				float haze = 1.0 - exp(-max(0.0, vFar - 75.0) / 700.0);
				gl_FragColor = vec4(mix(fur, vec3(0.62, 0.36, 0.46), haze), 1.0);
			}
		`
	});
}

const shade = new MeshBasicMaterial({ color: 0x120a1c, transparent: true, opacity: 0.35 });
shade.depthWrite = false;
shade.polygonOffset = true;
shade.polygonOffsetFactor = shade.polygonOffsetUnits = -4;
const spot = new CircleGeometry(0.36, 14).rotateX(-Math.PI / 2).translate(-0.12, 0.03, 0);

/** A body that can stand anywhere on a line. */
class Walker {
	readonly body = new Group();
	readonly at = new Vector3();
	readonly ahead = new Vector3();
	yaw = 0;
	/** How far to the right of the line, in metres. */
	aside = 0;
	private lengths: number[] = [];
	private material: ShaderMaterial;
	private line: Line = [];

	constructor(
		shape: BufferGeometry,
		scale: number,
		line: Line,
		public metres = 0,
		{ wag = 0, legs = 0, spotted = false, sunny = 1 } = {}
	) {
		this.material = dress(spotted, sunny);
		this.material.uniforms.wag.value = wag;
		this.material.uniforms.legs.value = legs;
		this.body.add(new Mesh(shape, this.material), new Mesh(spot, shade));
		if (legs) this.body.children[1].scale.set(1.9, 1, 0.8);
		this.body.scale.setScalar(scale);
		this.follow(line, metres);
	}

	get length() {
		return this.lengths[this.lengths.length - 1];
	}

	follow(line: Line, metres: number) {
		this.line = line;
		this.metres = metres;
		this.lengths = [0];
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1], line[i]];
			this.lengths.push(this.lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
		}
	}

	private point(metres: number, into: Vector3) {
		const { lengths, line } = this;
		let low = 0;
		let high = lengths.length - 1;
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (lengths[middle] <= metres) low = middle;
			else high = middle;
		}
		const gap = Math.max(1e-6, lengths[high] - lengths[low]);
		const share = MathUtils.clamp((metres - lengths[low]) / gap, 0, 1);
		const [a, b] = [line[low], line[high]];
		return into.set(
			MathUtils.lerp(a[0], b[0], share),
			MathUtils.lerp(a[1], b[1], share),
			MathUtils.lerp(a[2], b[2], share)
		);
	}

	/** Shows a pose: `bow` and `talk` go from 0 to 1. */
	pose(bow: number, talk = 0) {
		this.material.uniforms.bow.value = bow;
		this.material.uniforms.talk.value = talk;
	}

	turnTo(goal: number, speed: number, delta: number) {
		const turn = MathUtils.euclideanModulo(goal - this.yaw + Math.PI, Math.PI * 2) - Math.PI;
		this.yaw += ease(0, turn, speed, delta);
	}

	turnToward(point: Vector3, delta: number) {
		this.turnTo(Math.atan2(this.at.z - point.z, point.x - this.at.x), 7, delta);
	}

	/** Goes along the line. `way` is 1 for forward and -1 for back. */
	walk(metres: number, way: number, delta: number, atOnce = false) {
		this.metres = MathUtils.clamp(this.metres + metres * way, 0, this.length);
		this.point(this.metres, this.at);
		this.point(MathUtils.clamp(this.metres + way * 0.5, 0, this.length), this.ahead).sub(this.at);
		if (way && Math.hypot(this.ahead.x, this.ahead.z) > 0.05) {
			const goal = Math.atan2(-this.ahead.z, this.ahead.x);
			if (atOnce) this.yaw = goal;
			else if (metres > 0) this.turnTo(goal, 5, delta);
		}
		const { stride, effort } = this.material.uniforms;
		stride.value += (metres / STRIDE_M) * Math.PI * 2;
		effort.value = ease(effort.value, metres > 0 ? 1 : 0, 6, delta);
	}

	show() {
		const { body, at, yaw, aside } = this;
		body.position.set(at.x + Math.sin(yaw) * aside, at.y, at.z + Math.cos(yaw) * aside);
		body.rotation.y = yaw;
	}
}

interface Habits {
	/** Metres per second. People take their time on the way down. */
	up: number;
	down: number;
	/** Seconds inside the house at the end of the line, and away at its start. */
	rest: number;
	away: number;
	/** The start of the line is a door too. */
	indoors?: boolean;
	/** Carries bags to the house, and comes from the valley again with new ones. */
	oneWay?: boolean;
}

/** Somebody who goes to a house, stays a while, and comes out again. */
class Person extends Walker {
	way: 1 | -1 = 1;
	waiting = 0;
	bowing = 0;
	private bowedTo?: Person;
	private since = Infinity;

	constructor(
		shape: BufferGeometry,
		scale: number,
		line: Line,
		metres: number,
		way: 1 | -1,
		private habits: Habits
	) {
		super(shape, scale, line, metres);
		this.way = way;
		this.walk(0, way, 0, true);
	}

	get gone() {
		return this.waiting > 0;
	}

	/** How far it is to the door at the end of the line, or at its start. */
	toDoor(end: 'last' | 'first') {
		// Somebody who is about to come out needs an open door too
		if (this.waiting > 1.2) return Infinity;
		return end === 'last' ? this.length - this.metres : this.metres;
	}

	private headsFor(other: Person) {
		return (
			Math.cos(this.yaw) * (other.at.x - this.at.x) - Math.sin(this.yaw) * (other.at.z - this.at.z)
		);
	}

	live(others: Person[], delta: number) {
		this.since += delta;
		if (this.waiting > 0) {
			this.waiting -= delta;
			if (this.waiting <= 0) this.walk(0, this.way, delta, true);
			return;
		}
		let wait = false;
		let aside = 0;
		for (const other of others) {
			if (other === this || other.gone) continue;
			const far = this.at.distanceTo(other.at);
			if (far > ASIDE_M) continue;
			const together = Math.cos(this.yaw - other.yaw) > 0;
			const ahead = this.headsFor(other);
			if (together) {
				const both = ahead > 0 && other.headsFor(this) > 0;
				if (ahead > 0 && far < GAP_M && (!both || others.indexOf(this) > others.indexOf(other)))
					wait = true;
			} else {
				aside = 0.34;
				if (far < BOW_M && ahead > 0 && !this.bowing && !other.bowing && this.mayBow(other)) {
					this.greet(other);
					other.greet(this);
				}
			}
		}
		this.aside = ease(this.aside, aside, 2.5, delta);
		if (this.bowing > 0) {
			this.bowing = Math.max(0, this.bowing - delta);
			if (this.bowedTo) this.turnToward(this.bowedTo.at, delta);
			this.pose(Math.sin((1 - this.bowing / BOW_S) * Math.PI) ** 2);
			this.walk(0, this.way, delta);
			return;
		}
		const { up, down, rest, away, indoors, oneWay } = this.habits;
		this.walk(wait ? 0 : (this.way > 0 ? up : down) * delta, this.way, delta);
		const inside = this.length - this.metres < INSIDE_M;
		if (this.way > 0 && inside) {
			this.waiting = rest;
			if (oneWay) this.metres = 0;
			else this.way = -1;
		} else if (this.way < 0 && this.metres < (indoors ? INSIDE_M : 0.1)) {
			this.waiting = away;
			this.way = 1;
		}
		if (this.waiting > 0) this.aside = 0;
	}

	private mayBow(other: Person) {
		return this.bowedTo !== other || this.since > 20;
	}

	private greet(other: Person) {
		this.bowing = BOW_S;
		this.bowedTo = other;
		this.since = 0;
	}

	show() {
		this.body.visible = !this.gone;
		super.show();
	}
}

/** The dog trots around the two monks who talk, and stops here and there. */
class Dog extends Walker {
	private pause = 3;
	private next = 3;

	live(delta: number) {
		this.pause -= delta;
		const moves = this.pause <= 0;
		if (moves && this.metres >= this.length - 0.05) {
			this.metres = 0;
			this.next -= this.length;
		}
		this.walk(moves ? 0.75 * delta : 0, 1, delta);
		if (moves && this.metres > this.next) {
			this.pause = 3 + 5 * Math.abs(Math.sin(this.next * 7));
			this.next = this.metres + 2.5 + 3 * Math.abs(Math.sin(this.next * 3));
		}
		// It sniffs at the snow where it stops
		this.pose(moves ? 0 : 0.35 * Math.max(0, Math.sin(this.pause * 1.3)));
	}
}

/** Walks around the lake, catches a fish at the open water, and runs away with it. */
class Leopard extends Walker {
	readonly fish = new Group();
	private hunt = 0;
	private rest = 0;
	private flees = false;
	private jaws = new Vector3();
	private water = new Vector3();
	private static WAIT_S = 3.4;
	private static JUMP_S = 0.9;
	private static BITE_S = 1.6;

	constructor(
		shape: BufferGeometry,
		private lines: { cat: Line; escape: Line }
	) {
		super(shape, 1.35, lines.cat, 40, { legs: 0.52, spotted: true, sunny: 0.12 });
		const silver = new MeshBasicMaterial({ color: 0xb9a9c4 });
		const belly = new Mesh(new SphereGeometry(0.3, 10, 6).scale(1, 0.42, 0.2), silver);
		const tail = new Mesh(new SphereGeometry(0.14, 6, 4).scale(0.6, 1.1, 0.15), silver);
		tail.position.x = -0.33;
		this.fish.add(belly, tail);
		this.walk(0, 1, 0, true);
	}

	live(delta: number) {
		if (this.rest > 0) {
			this.rest -= delta;
			if (this.rest > 0) return;
			this.flees = false;
			this.hunt = 0;
			this.follow(this.lines.cat, 0);
			this.walk(0, 1, delta, true);
		}
		const left = this.length - this.metres;
		if (this.flees) {
			this.walk(4.4 * delta, 1, delta);
			this.pose(0);
			if (left < 0.1) this.rest = 25;
			return;
		}
		if (left > 0.05) {
			// The last steps to the water are very quiet ones
			const sneaks = left < 5;
			this.walk((sneaks ? 0.55 : 1.5) * delta, 1, delta);
			this.pose(sneaks ? 0.25 : 0);
			return;
		}
		this.hunt += delta;
		this.walk(0, 1, delta);
		const strike = MathUtils.smoothstep(this.hunt, Leopard.WAIT_S, Leopard.WAIT_S + 0.35);
		const lift = MathUtils.smoothstep(this.hunt, Leopard.WAIT_S + 0.7, Leopard.WAIT_S + 1.2);
		this.pose(0.35 + strike * 0.65 - lift);
		if (this.hunt > Leopard.WAIT_S + Leopard.JUMP_S + Leopard.BITE_S) {
			this.flees = true;
			this.follow(this.lines.escape, 0);
		}
	}

	show() {
		super.show();
		this.body.visible = this.rest <= 0;
		const { fish, jaws, water, hunt, yaw, at } = this;
		const [cos, sin] = [Math.cos(yaw), -Math.sin(yaw)];
		jaws.set(at.x + cos * 1.4, at.y + 1, at.z + sin * 1.4);
		const jump = MathUtils.clamp((hunt - Leopard.WAIT_S + 0.5) / Leopard.JUMP_S, 0, 1);
		fish.visible = this.body.visible && jump > 0;
		if (jump < 1) {
			// It leaps out of the water, right into the jaws
			water.set(at.x + cos * 3, at.y - 0.5, at.z + sin * 3);
			fish.position.lerpVectors(water, jaws, jump).y += Math.sin(jump * Math.PI) * 0.8;
			fish.rotation.set(0, yaw, 1.4 - jump * 2);
		} else {
			fish.position.copy(jaws);
			fish.rotation.set(0, yaw + Math.PI / 2, Math.sin(hunt * 16) * 0.25 * Number(!this.flees));
		}
	}
}

const { climb, shrine, house, between, right, dog, cat, escape } = scene.lines as Record<
	string,
	Line
>;
const TO_SHRINE = [...climb, ...shrine];
const TO_HOUSE = [...climb, ...house];

interface Doors {
	left: Object3D[];
	right: Object3D[];
}
interface Entrance extends Doors {
	open: number;
	guests: [Person, 'last' | 'first'][];
}

/** Everyone who lives here, and the doors that open for them. */
export class People {
	readonly group = new Group();
	private people: Person[];
	private talkers: Walker[];
	private dog: Dog;
	private leopard: Leopard;
	private entrances: Entrance[];
	private clock?: number;

	constructor(
		shapes: Record<'monk' | 'porter' | 'dog' | 'leopard', BufferGeometry>,
		doors: { shrine: Doors; house: Doors }
	) {
		const { monk } = shapes;
		const far = lengthOf(TO_SHRINE);
		const pilgrim = { up: 1.15, down: 0.7, rest: 14, away: 6 };
		const pilgrims = (
			[
				// Metres before the shrine, and the way they go when the page opens
				[34, 1],
				[7, -1],
				[92, 1],
				[190, -1]
			] as const
		).map(([before, way]) => new Person(monk, 0.92, TO_SHRINE, far - before, way, pilgrim));
		const neighbour = new Person(monk, 0.92, between, 3, 1, {
			up: 0.95,
			down: 0.7,
			rest: 11,
			away: 16,
			indoors: true
		});
		const porter = new Person(shapes.porter, 0.95, TO_HOUSE, lengthOf(TO_HOUSE) - 62, 1, {
			up: 0.75,
			down: 0.75,
			rest: 20,
			away: 0,
			oneWay: true
		});
		const guard = new Person(monk, 0.92, right, 4, 1, { up: 0.75, down: 0.95, rest: 9, away: 9 });
		this.people = [...pilgrims, neighbour, porter, guard];
		this.talkers = scene.talkers.map((at) => new Walker(monk, 0.92, [at, at]));
		this.talkers.forEach((each) => each.walk(0, 0, 0));
		this.talkers.forEach((each, i) => each.turnToward(this.talkers[1 - i].at, 10));
		this.dog = new Dog(shapes.dog, 1.05, dog, 0, { wag: 1, legs: 0.46 });
		this.leopard = new Leopard(shapes.leopard, { cat, escape });
		this.entrances = [
			{
				...doors.shrine,
				open: 0,
				guests: [...pilgrims.map((each): [Person, 'last'] => [each, 'last']), [neighbour, 'last']]
			},
			{
				...doors.house,
				open: 0,
				guests: [
					[neighbour, 'first'],
					[porter, 'last']
				]
			}
		];
		const all = [...this.people, ...this.talkers, this.dog, this.leopard];
		this.group.add(...all.map(({ body }) => body), this.leopard.fish);
	}

	update(time: number) {
		const passed = Math.min(CATCH_UP_S, Math.max(0, time - (this.clock ?? time)));
		this.clock = time;
		const steps = Math.ceil(passed / STEP_S);
		for (let i = 0; i < steps; i++) this.live(passed / steps);
		const talks = Math.sin(time * 0.45);
		this.talkers.forEach((each, i) => {
			each.pose(0, MathUtils.smoothstep(i ? talks : -talks, -0.15, 0.25));
			each.show();
		});
		this.people.forEach((person) => person.show());
		this.dog.show();
		this.leopard.show();
	}

	private live(delta: number) {
		this.people.forEach((person) => person.live(this.people, delta));
		this.dog.live(delta);
		this.leopard.live(delta);
		for (const entrance of this.entrances) {
			// A door opens for whoever comes near, and closes once nobody stands in it
			const wanted = entrance.guests.some(([guest, end]) => {
				const far = guest.toDoor(end);
				return far < DOOR_M && (far > INSIDE_M || guest.way < 0 || end === 'first');
			});
			entrance.open = ease(entrance.open, Number(wanted), wanted ? 2.2 : 1.4, delta);
			const angle = MathUtils.degToRad(100) * entrance.open;
			entrance.left.forEach((door) => (door.rotation.y = -angle));
			entrance.right.forEach((door) => (door.rotation.y = angle));
		}
	}
}

function lengthOf(line: Line) {
	let sum = 0;
	for (let i = 1; i < line.length; i++)
		sum += Math.hypot(...line[i].map((value, axis) => value - line[i - 1][axis]));
	return sum;
}
