import {
	Color,
	DoubleSide,
	ShaderMaterial,
	SRGBColorSpace,
	TextureLoader,
	Vector3,
	Vector4,
	type Texture
} from 'three';
import { air } from './life';
import scene from './scene.json';

/**
 * The scene has no painted textures. Blender photographed it from three places next to each
 * other, one layer at a time (ground, cliffs, houses, trees), and each picture is thrown back
 * onto its own shapes like a slide projector would. From the middle it looks exactly like
 * Blender's own render.
 */
const urls = import.meta.glob<string>('./pictures/*.webp', {
	eager: true,
	query: '?url',
	import: 'default'
});

type Kind = 'plain' | 'house' | 'leaves' | 'lake' | 'stream';

/** Soft bumps that drift over the water. */
const RIPPLES = /* glsl */ `
	float chance(vec2 cell) {
		vec3 p = fract(vec3(cell.xyx) * 0.1031);
		p += dot(p, p.yzx + 33.33);
		return fract((p.x + p.y) * p.z);
	}
	float bump(vec2 p) {
		vec2 cell = floor(p), part = fract(p);
		part = part * part * part * (part * (part * 6.0 - 15.0) + 10.0);
		float near = mix(chance(cell), chance(cell + vec2(1.0, 0.0)), part.x);
		float far = mix(chance(cell + vec2(0.0, 1.0)), chance(cell + vec2(1.0, 1.0)), part.x);
		return mix(near, far, part.y);
	}
`;

const COLOR: Record<Kind, string> = {
	plain: '',
	house: /* glsl */ `
		// The windows are dark. A second picture holds nothing but the light they give
		paint.rgb += max(vec3(0.0), texture2D(lit, at).rgb - 0.008) * lamps;
	`,
	leaves: /* glsl */ `
		paint.a = clamp((paint.a - 0.5) / max(fwidth(paint.a), 0.001) + 0.5, 0.0, 1.0);
		if (paint.a < 0.02) discard;
	`,
	lake: /* glsl */ `
		// The picture stays still. Only the open water mirrors the sky, on ripples that drift
		float wet = smoothstep(0.35, 0.75, vData.r);
		if (wet > 0.0) {
			vec2 p = vAt.xz;
			vec2 one = mat2(0.8, 0.6, -0.6, 0.8) * p * vec2(0.55, 0.9) + vec2(time * 0.14, time * 0.09);
			vec2 two = mat2(0.6, -0.8, 0.8, 0.6) * p * vec2(1.3, 1.9) + vec2(-time * 0.17, time * 0.2);
			float e = 0.12;
			float here = bump(one) + 0.45 * bump(two);
			float right = bump(one + vec2(e, 0.0)) + 0.45 * bump(two + vec2(e * 2.0, 0.0));
			float down = bump(one + vec2(0.0, e)) + 0.45 * bump(two + vec2(0.0, e * 2.0));
			vec3 up = normalize(vec3((here - right) / e * 0.08, 1.0, (here - down) / e * 0.08));
			vec3 see = normalize(vAt - cameraPosition);
			vec3 off = reflect(see, up);
			vec3 sky = mix(vec3(0.34, 0.27, 0.56), vec3(0.05, 0.08, 0.3), smoothstep(0.2, 0.8, off.y));
			float mirror = 0.04 + 0.8 * pow(1.0 - max(0.0, dot(-see, up)), 3.0);
			vec3 deep = mix(vec3(0.003, 0.016, 0.055), vec3(0.008, 0.045, 0.1), here * 0.7);
			paint.rgb = mix(paint.rgb, deep + sky * mirror * 0.9, wet);
		}
	`,
	stream: /* glsl */ `
		// Snow and ice are bright and stay still. Light runs along the dark water between them
		float bright = dot(paint.rgb, vec3(0.3, 0.5, 0.2));
		float across = abs(vData.r * 2.0 - 1.0);
		float wet = smoothstep(0.12, 0.05, bright) * smoothstep(0.75, 0.45, across);
		// Long thin streaks, bent by a second, slower noise so that no pattern repeats
		float along = vData.g * 120.0;
		float bend = bump(vec2(vData.r * 4.0, along * 0.5 - time * 0.3)) - 0.5;
		vec2 run = vec2(vData.r * 16.0 + bend * 3.0, along * 0.8 - time * 0.9);
		float foam = bump(run) * 0.5 + bump(run * 2.3 + 3.7) * 0.3 + bump(run * 4.9 + 8.1) * 0.2;
		paint.rgb += vec3(0.2, 0.2, 0.36) * smoothstep(0.5, 0.85, foam) * wet * 0.55;
	`
};

/** Throws a picture onto a shape. `lamps` is how bright the windows are. */
export function projected(
	name: string,
	kind: Kind,
	pictures: Map<string, Texture>,
	lamps = { value: 0 }
) {
	const sharp = pictures.get(`${name}_zoom`);
	const eye = new Vector3().fromArray(scene.eyes[name.slice(-1) as keyof typeof scene.eyes]);
	const frame = ([left, right, bottom, top]: number[]) =>
		new Vector4(left, bottom, right - left, top - bottom);
	return new ShaderMaterial({
		side: DoubleSide,
		alphaToCoverage: kind === 'leaves',
		uniforms: {
			map: { value: pictures.get(name) },
			/** The light of the windows. */
			lit: { value: pictures.get(`${name}_lamp`) },
			/** The middle of the picture again, taken from closer. */
			sharp: { value: sharp },
			sharpFrame: { value: frame(scene.zooms[name as keyof typeof scene.zooms] ?? [0, 1, 0, 1]) },
			eye: { value: eye },
			frame: { value: frame(scene.rects[name as keyof typeof scene.rects]) },
			lamps,
			time: air.time
		},
		defines: {
			...((kind === 'lake' || kind === 'stream') && { WATER: 1 }),
			...(sharp && { SHARP: 1 })
		},
		vertexShader: /* glsl */ `
			#ifdef WATER
				attribute vec4 color;
			#endif
			varying vec3 vAt, vData;
			void main() {
				// The place it was photographed at, so the picture stays on a swinging bell or door
				vAt = position;
				vData = vec3(0.0);
				#ifdef WATER
					// Lake: how open the water is. Stream: how far across, and how far along
					vData = color.rgb;
				#endif
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform sampler2D map, lit, sharp;
			uniform vec3 eye;
			uniform vec4 frame, sharpFrame;
			uniform float lamps, time;
			varying vec3 vAt, vData;
			${kind === 'lake' || kind === 'stream' ? RIPPLES : ''}
			void main() {
				vec3 way = vAt - eye;
				vec2 slope = way.xy / -way.z;
				vec2 at = (slope - frame.xy) / frame.zw;
				vec4 paint = texture2D(map, at);
				#ifdef SHARP
					vec2 closer = (slope - sharpFrame.xy) / sharpFrame.zw;
					vec2 inside = min(closer, 1.0 - closer);
					float share = smoothstep(0.0, 0.05, min(inside.x, inside.y));
					paint.rgb = mix(paint.rgb, texture2D(sharp, closer).rgb, share);
				#endif
				${COLOR[kind]}
				gl_FragColor = ${kind === 'leaves' ? 'paint' : 'vec4(paint.rgb, 1.0)'};
			}
		`
	});
}

/**
 * Loads every picture. Half the size takes a quarter of the memory. Phones get the pictures from
 * the sides that small, because those only fill gaps. Phones with little memory get them all so,
 * without the sharp ones.
 */
export async function loadPictures(small: boolean) {
	const { deviceMemory = 8 } = navigator as Navigator & { deviceMemory?: number };
	const poor = small && deviceMemory < 4;
	const wanted = Object.entries(urls).filter(([path]) => !(poor && path.includes('_zoom')));
	const loader = new TextureLoader();
	const pictures = await Promise.all(
		wanted.map(async ([path, url]) => {
			const texture = await loader.loadAsync(url);
			const name = path.match(/(\w+)\.webp$/)![1];
			const picture = texture.image as HTMLImageElement;
			const fromSide = /_[lr]$/.test(name);
			if (small && picture.width > 900 && (fromSide || poor)) {
				const canvas = document.createElement('canvas');
				canvas.width = picture.width / 2;
				canvas.height = picture.height / 2;
				canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
				(texture as Texture<unknown>).image = canvas;
			}
			texture.colorSpace = SRGBColorSpace;
			texture.anisotropy = small ? 1 : 4;
			return [name, texture] as const;
		})
	);
	return new Map(pictures);
}

/** The light in the valley: a low warm sun from the right, and a violet sky. */
export const LIGHT = {
	sun: new Vector3(0.9, 0.27, 0.16).normalize(),
	warm: new Color(2.3, 1.15, 0.7),
	sky: new Color(0.62, 0.36, 0.6)
};
