import {
	BufferGeometry,
	CircleGeometry,
	Group,
	MathUtils,
	Mesh,
	MeshBasicMaterial,
	ShaderMaterial,
	Vector3,
	type Object3D
} from 'three';
import { ease } from '$lib/world';
import { air } from './life';
import { LIGHT } from './pictures';
import scene from './scene.json';

/**
 * The people of the monastery. Everyone follows a line that was drawn in Blender, on the real
 * steps and ledges, and knows from the clock alone where to be. So nobody ever bumps into
 * anybody, and nobody pops up out of nowhere.
 */

type Line = number[][];

/** Somebody's day: where on the line, in metres, at which second. Then it starts over. */
type Plan = [second: number, metres: number][];

/** After this many seconds the two monks on the main stairs start over. */
const DAY_S = 112;
const STRIDE_M = 1.15;
/** Closer than this to the end of their line, the monk is inside the shrine. */
const INSIDE_M = 0.9;

const BODY = /* glsl */ `
	attribute vec4 color;
	uniform float stride, effort, time, wag;
	varying vec3 vColor;
	varying float vFar;
	void main() {
		vec3 p = position;
		// Each side of the robe swings forward in turn, feet lift, the body rises and sways
		float low = smoothstep(0.95, 0.08, p.y);
		float side = tanh(-p.z / 0.05);
		p.x += effort * (side * sin(stride) * 0.19 * low + 0.03 * p.y);
		p.y += effort * (max(0.0, side * cos(stride)) * 0.06 * smoothstep(0.3, 0.0, position.y)
			+ 0.022 * abs(cos(stride)));
		p.z -= effort * 0.022 * sin(stride) * position.y / 1.6;
		// Standing still, people breathe. A dog wags its tail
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

function dress() {
	return new ShaderMaterial({
		uniforms: {
			stride: { value: 0 },
			effort: { value: 0 },
			wag: { value: 0 },
			time: air.time,
			sun: { value: LIGHT.sun },
			warm: { value: LIGHT.warm },
			sky: { value: LIGHT.sky }
		},
		vertexShader: `uniform vec3 sun, warm, sky;\n${BODY}`,
		fragmentShader: /* glsl */ `
			varying vec3 vColor;
			varying float vFar;
			void main() {
				// The air between here and there turns far people pale
				float haze = 1.0 - exp(-max(0.0, vFar - 75.0) / 700.0);
				gl_FragColor = vec4(mix(vColor, vec3(0.62, 0.36, 0.46), haze), 1.0);
			}
		`
	});
}

const shade = new MeshBasicMaterial({ color: 0x120a1c, transparent: true, opacity: 0.35 });
shade.depthWrite = false;
shade.polygonOffset = true;
shade.polygonOffsetFactor = shade.polygonOffsetUnits = -4;
const spot = new CircleGeometry(0.36, 14).rotateX(-Math.PI / 2).translate(-0.12, 0.03, 0);

class Person {
	readonly body = new Group();
	private material = dress();
	private yaw = 0;
	private lengths: number[] = [0];
	private at = new Vector3();
	private ahead = new Vector3();
	metres = 0;

	constructor(
		shape: BufferGeometry,
		scale: number,
		private line: Line,
		private plan: Plan,
		private shift = 0,
		wag = 0
	) {
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1], line[i]];
			this.lengths.push(this.lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
		}
		this.material.uniforms.wag.value = wag;
		const mesh = new Mesh(shape, this.material);
		this.body.add(mesh, new Mesh(spot, shade));
		this.body.scale.setScalar(scale);
	}

	get length() {
		return this.lengths[this.lengths.length - 1];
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
		const share = MathUtils.clamp((metres - lengths[low]) / (lengths[high] - lengths[low]), 0, 1);
		const [a, b] = [line[low], line[high]];
		return into.set(
			MathUtils.lerp(a[0], b[0], share),
			MathUtils.lerp(a[1], b[1], share),
			MathUtils.lerp(a[2], b[2], share)
		);
	}

	/** Looks a way without walking there. */
	face(yaw: number) {
		this.yaw = yaw;
	}

	/** Starts the day at a point of the line. */
	startAt(index: number) {
		const metres = this.lengths[index];
		const next = this.plan.findIndex(([, at]) => at >= metres);
		const [from, to] = [this.plan[next - 1], this.plan[next]];
		this.shift = MathUtils.mapLinear(metres, from[1], to[1], from[0], to[0]);
	}

	update(time: number, delta: number) {
		const { plan, material, body } = this;
		const day = plan[plan.length - 1][0];
		const now = (time + this.shift) % day;
		const next = Math.max(
			1,
			plan.findIndex(([second]) => second > now)
		);
		const [from, to] = [plan[next - 1], plan[next]];
		const before = this.metres;
		this.metres = MathUtils.mapLinear(now, from[0], to[0], from[1], to[1]);
		const way = Math.sign(to[1] - from[1]);

		this.point(this.metres, this.at);
		body.position.copy(this.at);
		if (way !== 0) {
			this.point(MathUtils.clamp(this.metres + way * 0.5, 0, this.length), this.ahead);
			this.ahead.sub(this.at);
			if (Math.hypot(this.ahead.x, this.ahead.z) > 0.05) {
				const goal = Math.atan2(-this.ahead.z, this.ahead.x);
				const turn = MathUtils.euclideanModulo(goal - this.yaw + Math.PI, Math.PI * 2) - Math.PI;
				// Far from where they were, somebody else might have started: no turning on the spot
				this.yaw += Math.abs(this.metres - before) > 2 ? turn : ease(0, turn, 5, delta);
			}
		}
		body.rotation.y = this.yaw;
		const { stride, effort } = material.uniforms;
		stride.value = (this.metres / STRIDE_M) * Math.PI * 2;
		effort.value = ease(effort.value, way === 0 ? 0 : 1, 6, delta);
	}
}

/** Up to the end of a line and back again, with a rest at both ends. */
function backAndForth(from: number, to: number, speed: number, rest: number): Plan {
	const walk = Math.abs(to - from) / speed;
	return [
		[0, from],
		[walk, to],
		[walk + rest, to],
		[walk * 2 + rest, from],
		[walk * 2 + rest * 2, from]
	];
}

/** Climbs with a rest now and then, because the bags are heavy. */
function slowly(length: number, speed: number): Plan {
	const plan: Plan = [[0, 0]];
	const walk = 22;
	for (let metres = 0, second = 0; metres < length; ) {
		const next = Math.min(length, metres + walk);
		second += (next - metres) / speed;
		plan.push([second, next], [second + 5, next]);
		second += 5;
		metres = next;
	}
	return plan;
}

const { shrine, ledge, climb, trail, right } = scene.lines as Record<string, Line>;

/** Everyone who lives here, and the two doors of the shrine. */
export class People {
	readonly group = new Group();
	private people: Person[];
	private shrineMonk: Person;
	private open = 0;

	constructor(
		shapes: { monk: BufferGeometry; porter: BufferGeometry; dog: BufferGeometry },
		private doors: { left: Object3D[]; right: Object3D[] }
	) {
		const { monk, porter, dog } = shapes;
		const still = ({ at, yaw }: { at: number[]; yaw: number }): Line => [
			at,
			[at[0] + Math.cos(yaw), at[1], at[2] - Math.sin(yaw)]
		];
		const stay: Plan = [
			[0, 0],
			[1, 0]
		];
		// Two monks share the stairs. This one leaves them free while the other one uses them
		const [up, down] = [lengthOf(shrine), lengthOf(ledge)];
		const climbs = up / 1.25;
		this.shrineMonk = new Person(monk, 0.92, shrine, [
			[0, 0],
			[climbs, up],
			[climbs + 9, up],
			[climbs * 2 + 9, 0],
			[DAY_S, 0]
		]);
		const ledgeMonk = new Person(monk, 0.92, ledge, [
			[0, 0],
			[14, 0],
			[14 + down / 1.1, down],
			[24 + down / 1.1, down],
			[24 + (2 * down) / 1.1, 0],
			[DAY_S, 0]
		]);
		const carrier = new Person(porter, 0.95, climb, slowly(lengthOf(climb), 0.7));
		// When the page opens, the bags are already halfway up
		carrier.startAt(climb.findIndex(([, y]) => y > -33));
		const watcher = new Person(monk, 0.92, still(scene.still.Monk_3), stay);
		const pet = new Person(dog, 1.05, still(scene.still.Dog), stay, 0, 1);
		watcher.face(scene.still.Monk_3.yaw);
		pet.face(scene.still.Dog.yaw);
		this.people = [
			this.shrineMonk,
			ledgeMonk,
			carrier,
			watcher,
			pet,
			new Person(monk, 0.92, right, backAndForth(1, lengthOf(right) - 1, 0.95, 9), 6),
			new Person(monk, 1.05, trail, backAndForth(4, lengthOf(trail) - 4, 1.2, 4), 30)
		];
		this.group.add(...this.people.map(({ body }) => body));
	}

	update(time: number, delta: number) {
		this.people.forEach((person) => person.update(time, delta));
		const { shrineMonk: monk } = this;
		const left = monk.length - monk.metres;
		monk.body.visible = left > INSIDE_M;
		// The doors open for the monk, and close again once nobody stands in them
		const wanted = left < 5.5 && left > INSIDE_M ? 1 : 0;
		this.open = ease(this.open, wanted, wanted ? 2.2 : 1.4, delta);
		const angle = MathUtils.degToRad(100) * this.open;
		this.doors.left.forEach((door) => (door.rotation.y = -angle));
		this.doors.right.forEach((door) => (door.rotation.y = angle));
	}
}

function lengthOf(line: Line) {
	let sum = 0;
	for (let i = 1; i < line.length; i++)
		sum += Math.hypot(...line[i].map((value, axis) => value - line[i - 1][axis]));
	return sum;
}
