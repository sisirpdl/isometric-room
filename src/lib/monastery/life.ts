import {
	AdditiveBlending,
	BufferGeometry,
	Color,
	DoubleSide,
	Float32BufferAttribute,
	IcosahedronGeometry,
	InstancedBufferAttribute,
	InstancedMesh,
	Mesh,
	Object3D,
	PlaneGeometry,
	Points,
	ShaderMaterial,
	Vector2,
	Vector3
} from 'three';
import { random } from '$lib/world';
import ropes from './ropes.json';

/** Everything that moves around the monastery: flags, snow, birds and puffs of snow. */

/** Values that every moving part reads. */
export const air = {
	time: { value: 0 },
	/** Seconds since the bell was struck. */
	bell: { value: 1000 },
	/** The pointer on the screen, from -1 to 1, and how fast it moves. */
	pointer: { value: new Vector2(0, 5) },
	wind: { value: 0 },
	aspect: { value: 16 / 9 },
	/** Height of the picture in pixels, for the size of the snow. */
	pixels: { value: 900 }
};

/** The roof of the monastery, where the bell hangs and the birds circle. */
const ROOF = new Vector3(-5.2, 17, -89.6);
const ROOF_GLSL = `vec3(${ROOF.x}, ${ROOF.y.toFixed(1)}, ${ROOF.z})`;

/** Prayer flags always hang in this order: sky, air, fire, water, earth. */
const CLOTH = ['#2f55b0', '#e8e2dc', '#b8261f', '#2c8747', '#e6ae2e'];

/** All flags are one instanced mesh, bent on the graphics card. The wind runs along each rope. */
export function hangFlags() {
	const cloth = new PlaneGeometry(1, 1, 1, 3).translate(0, -0.5, 0);
	const count = ropes.reduce((sum, rope) => sum + rope.flags, 0);
	const material = new ShaderMaterial({
		side: DoubleSide,
		uniforms: air,
		vertexShader: /* glsl */ `
			attribute float phase;
			uniform float time, bell, wind, aspect;
			uniform vec2 pointer;
			varying vec3 vColor;
			void main() {
				vec4 middle = modelViewMatrix * instanceMatrix * vec4(0.0, -0.5, 0.0, 1.0);
				vec4 seen = projectionMatrix * middle;
				vec2 away = (seen.xy / seen.w - pointer) * vec2(aspect, 1.0);
				// The visitor's hand and the bell both send wind through the flags
				float hand = exp(-dot(away, away) * 14.0) * wind;
				float ring = distance(instanceMatrix[3].xyz, ${ROOF_GLSL}) - bell * 22.0;
				float extra = hand + exp(-ring * ring * 0.02) * exp(-bell * 0.4) * 1.4;

				float down = -position.y;
				float gust = 0.6 + 0.4 * sin(time * 0.5 + phase * 0.05) + extra;
				float push = (sin(time * 3.2 - phase * 0.7) * 0.5 + 0.35) * min(gust, 1.2) + extra * 0.9;
				vec3 at = position;
				at.z += push * down * 0.7;
				at.y += min(push * push * 0.25, 0.85) * down;
				at.x += sin(time * 4.1 - phase * 0.7 - down * 2.0) * down * 0.12 * (1.0 + extra);
				vColor = instanceColor * (0.82 + min(push, 1.0) * 0.3);
				gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(at, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			varying vec3 vColor;
			void main() {
				gl_FragColor = vec4(vColor, 1.0);
			}
		`
	});
	const flags = new InstancedMesh(cloth, material, count);
	const phases = new Float32Array(count);
	const flag = new Object3D();
	const ahead = new Vector3();
	const color = new Color();
	let index = 0;
	ropes.forEach((rope, number) => {
		const start = new Vector3().fromArray(rope.from);
		const end = new Vector3().fromArray(rope.to);
		const along = (t: number, point: Vector3) => {
			point.lerpVectors(start, end, t).y -= rope.sag * 4 * t * (1 - t);
			return point;
		};
		for (let i = 0; i < rope.flags; i++, index++) {
			const t = (i + 0.5) / rope.flags;
			along(t, flag.position);
			along(t + 0.5 / rope.flags, ahead).sub(flag.position);
			flag.rotation.y = -Math.atan2(ahead.z, ahead.x);
			flag.scale.set(rope.width, rope.height, rope.height);
			flag.updateMatrix();
			flags.setMatrixAt(index, flag.matrix);
			flags.setColorAt(index, color.set(CLOTH[i % CLOTH.length]));
			phases[index] = i + number * 17;
		}
	});
	cloth.setAttribute('phase', new InstancedBufferAttribute(phases, 1));
	flags.frustumCulled = false;
	return flags;
}

const FLAKE_FRAGMENT = /* glsl */ `
	varying float vShow;
	void main() {
		float soft = 1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5));
		gl_FragColor = vec4(vec3(1.0, 0.93, 0.95), soft * vShow);
	}
`;

/**
 * Snow in three layers: a few large soft flakes close by, many in the middle, and fine snow
 * in front of the far cliffs. Flakes fill the view, not the valley, so none are wasted.
 */
export function letItSnow(flakes: number) {
	const geometry = new BufferGeometry();
	const places: number[] = [];
	const deep: number[] = [];
	for (let i = 0; i < flakes; i++) {
		const layer = random(i, 7);
		places.push(random(i, 1), random(i, 2), random(i, 3));
		if (layer < 0.05) deep.push(5 + random(i, 4) * 6);
		else if (layer < 0.42) deep.push(12 + random(i, 4) * 28);
		else deep.push(40 + random(i, 4) * 75);
	}
	geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
	geometry.setAttribute('deep', new Float32BufferAttribute(deep, 1));
	const material = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: air,
		vertexShader: /* glsl */ `
			attribute float deep;
			uniform float time, pixels;
			varying float vShow;
			void main() {
				float speed = 1.1 + 0.9 * position.z;
				float fall = fract(position.y - time * speed / deep / 2.0);
				vec3 at = vec3((position.x * 2.1 - 1.0) * deep, (fall * 2.0 - 1.35) * deep, -deep);
				at.x += sin(time * 0.5 + position.y * 40.0) * (0.5 + deep * 0.01);
				at.z += cos(time * 0.4 + position.x * 40.0) * 0.5;
				vec4 seen = modelViewMatrix * vec4(at, 1.0);
				gl_Position = projectionMatrix * seen;
				float size = (0.05 + 0.05 * position.z + deep * 0.0006) * pixels * projectionMatrix[1][1] * 0.5;
				gl_PointSize = clamp(size / -seen.z, 1.3, 16.0);
				float close = smoothstep(12.0, 5.0, deep);
				vShow = mix(0.8, 0.4, close) * smoothstep(0.0, 0.05, fall) * smoothstep(1.0, 0.95, fall);
			}
		`,
		fragmentShader: FLAKE_FRAGMENT
	});
	const snow = new Points(geometry, material);
	snow.frustumCulled = false;
	return snow;
}

/** Edges where loose snow now and then slides off: from, to, and how far it falls. */
const LEDGES: [Vector3, Vector3, number][] = [
	[new Vector3(-13, -9.5, -66), new Vector3(-9, -9.5, -65), 9],
	[new Vector3(3.6, -9.6, -67.5), new Vector3(6.6, -9.9, -69), 8],
	[new Vector3(-29, -5, -75.5), new Vector3(-26, -5, -73.5), 10],
	[new Vector3(33.5, -2.2, -73.5), new Vector3(36.5, -2.2, -72), 11],
	[new Vector3(-63, 2.4, -118), new Vector3(-59, 2.4, -119), 12]
];

/** A little powder that trickles off the cliffs, one ledge after the other. */
export function powder() {
	const GRAINS = 110;
	const at: number[] = [];
	const luck: number[] = [];
	LEDGES.forEach(([from, to, drop], ledge) => {
		for (let i = 0; i < GRAINS; i++) {
			const seed = ledge * GRAINS + i;
			at.push(...from.clone().lerp(to, random(seed, 1)).toArray());
			luck.push(random(seed, 2), drop, ledge * 0.61);
		}
	});
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
	geometry.setAttribute('luck', new Float32BufferAttribute(luck, 3));
	const material = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: air,
		vertexShader: /* glsl */ `
			attribute vec3 luck;
			uniform float time, pixels;
			varying float vShow;
			void main() {
				// Each ledge lets go for four seconds, then rests for nine
				float age = fract(time / 13.0 + luck.z) * 13.0 - luck.x * 2.2;
				float gone = clamp(age / 3.2, 0.0, 1.0);
				vec3 p = position;
				p.y -= luck.y * gone * gone;
				p.x += gone * (0.6 + luck.x * 3.4);
				p.z += gone * (0.8 + fract(luck.x * 17.0));
				vec4 seen = modelViewMatrix * vec4(p, 1.0);
				gl_Position = projectionMatrix * seen;
				float size = (0.3 + (1.2 + 1.4 * fract(luck.x * 31.0)) * gone) * pixels * projectionMatrix[1][1] * 0.5 / -seen.z;
				gl_PointSize = clamp(size, 1.0, 64.0);
				vShow = 0.045 * smoothstep(0.0, 0.15, gone) * (1.0 - gone);
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vShow;
			void main() {
				// Very soft grains, so that together they look like dust and not like dots
				float near = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
				gl_FragColor = vec4(0.5, 0.42, 0.8, near * near * vShow * 2.0);
			}
		`
	});
	const grains = new Points(geometry, material);
	grains.frustumCulled = false;
	return grains;
}

/** The one place where snow hangs over the edge, in front of the right house. */
const LOOSE = { from: new Vector3(7.9, -10.05, -76.7), to: new Vector3(11.6, -10.3, -76.9) };

/** When a piece of loose snow lets go after the bell, and how far it has slid by then. */
const SLIDE_GLSL = /* glsl */ `
	// The middle breaks off first. Then it falls faster and faster, a little out from the cliff
	float slideAge(float along, float chance) {
		return bell - 0.7 - abs(along - 0.45) * 1.1 - chance * 0.5;
	}
	vec3 slide(float age, float chance) {
		float t = max(0.0, age);
		return vec3((chance - 0.45) * t * 1.6, -3.4 * t * t, min(t, 1.2) * 1.7 + t * (0.4 + chance));
	}
`;

/** Snow that breaks off when the bell is struck, and falls down the cliff. */
export function looseSnow() {
	const LUMPS = 170;
	const lump = new IcosahedronGeometry(1, 2);
	const material = new ShaderMaterial({
		uniforms: air,
		vertexShader: /* glsl */ `
			attribute vec4 luck;
			uniform float bell;
			varying vec3 vFacing;
			${SLIDE_GLSL}
			void main() {
				float age = slideAge(luck.x, luck.y);
				float t = max(0.0, age);
				// Lumps break out of the snow on the ledge and crumble while they fall
				float size = smoothstep(0.0, 0.35, t) * mix(1.0, 0.3, smoothstep(0.1, 1.8, t));
				size *= smoothstep(3.6, 2.9, t);
				vec3 p = position * (1.0 + 0.16 * sin(position.x * 5.0 + luck.z * 40.0) * sin(position.z * 4.0 + luck.w * 9.0));
				// They come off as flat slabs and turn into round lumps
				p.y *= 1.0 + 1.2 * smoothstep(0.0, 0.4, t);
				float turn = t * (luck.z - 0.5) * 7.0;
				p.yz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.yz;
				// The further they fall, the more of their round sides show
				vFacing = normalize(mix(vec3(0.15, 1.0, 0.25), normalize(p), 0.5 + 0.35 * smoothstep(0.0, 0.5, t)));
				vec4 at = instanceMatrix * vec4(p * size, 1.0);
				at.xyz += slide(t, luck.y);
				gl_Position = projectionMatrix * modelViewMatrix * at;
			}
		`,
		fragmentShader: /* glsl */ `
			varying vec3 vFacing;
			void main() {
				vec3 facing = normalize(vFacing);
				float sun = max(0.0, dot(facing, normalize(vec3(0.9, 0.27, 0.16))));
				vec3 color = vec3(0.42, 0.31, 0.52) * (0.7 + 0.3 * facing.y) + vec3(0.65, 0.36, 0.28) * sun;
				gl_FragColor = vec4(color, 1.0);
			}
		`
	});
	const lumps = new InstancedMesh(lump, material, LUMPS);
	const lucks: number[] = [];
	const piece = new Object3D();
	for (let i = 0; i < LUMPS; i++) {
		const along = random(i, 1);
		// Thick in the middle, thin at both ends
		const thick = Math.sin(Math.PI * (0.08 + along * 0.84));
		piece.position.lerpVectors(LOOSE.from, LOOSE.to, along);
		piece.position.z += (random(i, 2) - 0.92) * 1.6;
		piece.position.y += (random(i, 3) * 0.2 - 0.12) * thick;
		const wide = (0.2 + random(i, 4) ** 2 * 0.5) * (0.5 + thick * 0.6);
		piece.scale.set(wide * 1.5, wide * 0.5, wide);
		piece.rotation.y = random(i, 8) * 3;
		piece.updateMatrix();
		lumps.setMatrixAt(i, piece.matrix);
		lucks.push(along, random(i, 5), random(i, 6), random(i, 7));
	}
	lump.setAttribute('luck', new InstancedBufferAttribute(new Float32Array(lucks), 4));
	lumps.frustumCulled = false;

	const GRAINS = 900;
	const at: number[] = [];
	const luck: number[] = [];
	for (let i = 0; i < GRAINS; i++) {
		const along = random(i, 11);
		at.push(...LOOSE.from.clone().lerp(LOOSE.to, along).toArray());
		luck.push(along, random(i, 12), random(i, 13), random(i, 14));
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
	geometry.setAttribute('luck', new Float32BufferAttribute(luck, 4));
	const dust = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: air,
		vertexShader: /* glsl */ `
			attribute vec4 luck;
			uniform float bell, pixels;
			varying float vShow;
			${SLIDE_GLSL}
			void main() {
				// Every grain leaves the falling snow somewhere on the way, and then hangs in the air
				float leaves = luck.z * luck.z * 2.9;
				float age = slideAge(luck.x, luck.y);
				float free = max(0.0, age - leaves);
				vec3 p = position + slide(min(age, leaves), luck.y);
				float drift = 1.0 - exp(-free * 1.4);
				p += vec3((luck.w - 0.4) * 4.5, 1.0 - luck.y * 5.0, 0.6 + luck.y * 2.0) * drift;
				p.y -= free * 0.5;
				vec4 seen = modelViewMatrix * vec4(p, 1.0);
				gl_Position = projectionMatrix * seen;
				float size = (0.5 + luck.w * 0.6 + drift * 2.6) * pixels * projectionMatrix[1][1] * 0.5;
				gl_PointSize = clamp(size / -seen.z, 1.0, 90.0);
				vShow = step(0.0, age) * smoothstep(0.0, 0.12, free) * exp(-free * 0.7) * 0.085;
				if (vShow < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vShow;
			void main() {
				float near = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
				gl_FragColor = vec4(0.72, 0.5, 0.66, near * near * vShow * 1.6);
			}
		`
	});
	const cloud = new Points(geometry, dust);
	cloud.frustumCulled = false;
	return [lumps, cloud];
}

/** A handful of snow that flies up where the visitor clicks. */
export function snowPuff() {
	const geometry = new BufferGeometry();
	const ways = Array.from({ length: 70 }, (_, i) => {
		const around = random(i, 4) * Math.PI * 2;
		const speed = 0.4 + random(i, 5);
		return [Math.cos(around) * speed, 0.6 + random(i, 6) * 1.6, Math.sin(around) * speed];
	}).flat();
	geometry.setAttribute('position', new Float32BufferAttribute(ways, 3));
	const material = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		depthTest: false,
		uniforms: { age: { value: 10 }, at: { value: new Vector3() }, pixels: air.pixels },
		vertexShader: /* glsl */ `
			uniform float age, pixels;
			uniform vec3 at;
			varying float vShow;
			void main() {
				// Far away the puff is larger, so it is easy to see everywhere
				float scale = max(0.5, length(at) * 0.035);
				vec3 p = at + position * scale * (1.0 - exp(-age * 2.6));
				p.y -= age * age * scale * 0.9;
				vec4 seen = modelViewMatrix * vec4(p, 1.0);
				gl_Position = projectionMatrix * seen;
				gl_PointSize = scale * 0.28 * pixels * projectionMatrix[1][1] * 0.5 / -seen.z;
				vShow = 0.9 * smoothstep(1.5, 0.3, age);
			}
		`,
		fragmentShader: FLAKE_FRAGMENT
	});
	const puff = new Points(geometry, material);
	puff.frustumCulled = false;
	return {
		puff,
		throwAt(point: Vector3) {
			material.uniforms.at.value.copy(point);
			material.uniforms.age.value = 0;
		},
		update(delta: number) {
			material.uniforms.age.value += delta;
			puff.visible = material.uniforms.age.value < 1.5;
		}
	};
}

/** Birds that circle the roof, and fly up when the bell rings. */
export function birds() {
	const BIRDS = 14;
	const WINGS = [-1, 1].flatMap((side) => [
		[0, 0, 0.35],
		[side, 0, 0],
		[0, 0, -0.35]
	]);
	const corners: number[] = [];
	const luck: number[] = [];
	for (let i = 0; i < BIRDS; i++) {
		for (const corner of WINGS) {
			corners.push(...corner);
			luck.push(random(i, 1), random(i, 2), random(i, 3));
		}
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
	geometry.setAttribute('luck', new Float32BufferAttribute(luck, 3));
	const material = new ShaderMaterial({
		side: DoubleSide,
		uniforms: air,
		vertexShader: /* glsl */ `
			attribute vec3 luck;
			uniform float time, bell;
			void main() {
				float scared = smoothstep(0.0, 1.2, bell) * smoothstep(9.0, 3.5, bell);
				float way = time * (0.22 + luck.x * 0.12) + luck.y * 6.283;
				float wide = 9.0 + luck.z * 9.0 + scared * 9.0;
				vec3 at = ${ROOF_GLSL} + vec3(cos(way) * wide, 1.0 + luck.x * 5.0 + sin(way * 1.7) * 1.2 + scared * 5.0, sin(way) * wide * 0.7);
				// Birds flap for a moment, then glide. Scared birds only flap.
				float effort = max(scared, smoothstep(-0.2, 0.5, sin(time * 0.9 + luck.z * 12.0)));
				float flap = sin(time * (9.0 + luck.y * 3.0) + luck.x * 40.0) * (0.15 + 0.6 * effort) + 0.2;
				vec3 ahead = vec3(-sin(way), 0.0, cos(way) * 0.7);
				vec3 side = vec3(ahead.z, 0.0, -ahead.x);
				float size = 0.75 + luck.z * 0.3;
				at += (side * position.x + ahead * position.z + vec3(0.0, abs(position.x) * flap, 0.0)) * size;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			void main() {
				gl_FragColor = vec4(0.045, 0.03, 0.05, 1.0);
			}
		`
	});
	const flock = new Mesh(geometry, material);
	flock.frustumCulled = false;
	return flock;
}

/** A soft warm light around a house whose lamps are on. */
export function lampGlow() {
	const material = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: AdditiveBlending,
		uniforms: { on: { value: 0 } },
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv - 0.5;
				vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
				seen.xy += position.xy * length(modelMatrix[0].xyz);
				gl_Position = projectionMatrix * seen;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform float on;
			varying vec2 vUv;
			void main() {
				float near = max(0.0, 1.0 - length(vUv) * 2.0);
				gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * near * near * 0.13 * on, 1.0);
			}
		`
	});
	return new Mesh(new PlaneGeometry(1, 1), material);
}
