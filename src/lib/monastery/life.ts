import {
	AdditiveBlending,
	BufferGeometry,
	Color,
	DoubleSide,
	Float32BufferAttribute,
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

/** Snow that keeps falling between the visitor and the monastery. */
export function letItSnow(flakes: number) {
	const geometry = new BufferGeometry();
	const places = Array.from({ length: flakes }, (_, i) => [
		random(i, 1),
		random(i, 2),
		// More of them close by, where they are large enough to see
		random(i, 3) ** 1.6
	]).flat();
	geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
	const material = new ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: air,
		vertexShader: /* glsl */ `
			uniform float time, pixels;
			varying float vShow;
			void main() {
				float deep = 6.0 + position.z * 90.0;
				float speed = 0.7 + 0.6 * fract(position.x * 91.7);
				float fall = fract(position.y - time * speed / 60.0);
				vec3 at = vec3((position.x - 0.5) * (30.0 + deep * 1.3), (fall - 0.45) * 60.0, -deep);
				at.x += sin(time * 0.5 + position.y * 40.0) * 0.7;
				at.z += cos(time * 0.4 + position.x * 40.0) * 0.5;
				vec4 seen = modelViewMatrix * vec4(at, 1.0);
				gl_Position = projectionMatrix * seen;
				float size = (0.09 + 0.09 * fract(position.x * 37.3)) * pixels * projectionMatrix[1][1] * 0.5;
				gl_PointSize = clamp(size / -seen.z, 1.2, 14.0);
				vShow = 0.75 * smoothstep(4.0, 12.0, deep) * smoothstep(0.0, 0.08, fall) * smoothstep(1.0, 0.92, fall);
			}
		`,
		fragmentShader: FLAKE_FRAGMENT
	});
	const snow = new Points(geometry, material);
	snow.frustumCulled = false;
	return snow;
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
				gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * near * near * 0.55 * on, 1.0);
			}
		`
	});
	return new Mesh(new PlaneGeometry(1, 1), material);
}
