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

type Kind = 'plain' | 'house' | 'leaves' | 'lake' | 'stream' | 'fall';

const COLOR: Record<Kind, string> = {
	plain: '',
	house: /* glsl */ `
		// The light of the windows is part of the picture. Brighten only that
		float window = smoothstep(0.45, 0.8, paint.r)
			* smoothstep(0.55, 0.35, paint.b / max(paint.r, 0.01))
			* smoothstep(0.22, 0.32, paint.g / max(paint.r, 0.01));
		paint.rgb *= mix(1.0, lamps, window);
	`,
	leaves: /* glsl */ `
		paint.a = clamp((paint.a - 0.5) / max(fwidth(paint.a), 0.001) + 0.5, 0.0, 1.0);
		if (paint.a < 0.02) discard;
	`,
	lake: /* glsl */ `
		float glint = sin(vAt.x * 5.1 + time * 1.3 + sin(vAt.z * 2.3 + time)) * sin(vAt.z * 6.3 - time * 1.7 + sin(vAt.x * 3.1));
		paint.rgb += vec3(0.5, 0.42, 0.5) * smoothstep(0.8, 1.0, glint) * vOpen * 0.35;
	`,
	stream: '',
	fall: /* glsl */ `
		// Streaks of water running down between the ice
		float lane = floor(vAt.x * 5.0);
		float chance = fract(sin(lane * 91.7) * 4375.5);
		float drop = fract(vAt.y * 0.05 + time * (0.32 + chance * 0.2) + chance * 7.0);
		paint.rgb *= 0.92 + 0.5 * smoothstep(0.55, 0.95, drop) * smoothstep(1.0, 0.95, drop);
	`
};

const WOBBLE: Partial<Record<Kind, string>> = {
	lake: 'at += vec2(sin(vAt.z * 2.1 + time * 1.6), sin(vAt.x * 1.7 - time * 1.3 + vAt.z)) * 0.0016 * vOpen;',
	stream: 'at += vec2(sin(vAt.z * 1.3 + time * 2.6), sin(vAt.z * 2.2 + time * 3.4)) * 0.0011;'
};

/** Throws a picture onto a shape. `lamps` is how bright the windows are. */
export function projected(name: string, kind: Kind, map: Texture, lamps = { value: 1 }) {
	const [left, right, bottom, top] = scene.rects[name as keyof typeof scene.rects];
	const eye = new Vector3().fromArray(scene.eyes[name.slice(-1) as keyof typeof scene.eyes]);
	return new ShaderMaterial({
		side: DoubleSide,
		alphaToCoverage: kind === 'leaves',
		uniforms: {
			map: { value: map },
			eye: { value: eye },
			frame: { value: new Vector4(left, bottom, right - left, top - bottom) },
			lamps,
			time: air.time
		},
		defines: kind === 'lake' ? { OPEN: 1 } : {},
		vertexShader: /* glsl */ `
			#ifdef OPEN
				attribute vec4 color;
			#endif
			varying vec3 vAt;
			varying float vOpen;
			void main() {
				// The place it was photographed at, so the picture stays on a swinging bell or door
				vAt = position;
				vOpen = 0.0;
				#ifdef OPEN
					vOpen = color.r;
				#endif
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: /* glsl */ `
			uniform sampler2D map;
			uniform vec3 eye;
			uniform vec4 frame;
			uniform float lamps, time;
			varying vec3 vAt;
			varying float vOpen;
			void main() {
				vec3 way = vAt - eye;
				vec2 at = (way.xy / -way.z - frame.xy) / frame.zw;
				${WOBBLE[kind] ?? ''}
				vec4 paint = texture2D(map, at);
				${COLOR[kind]}
				gl_FragColor = ${kind === 'leaves' ? 'paint' : 'vec4(paint.rgb, 1.0)'};
			}
		`
	});
}

/** Loads every picture. Phones get them at half the size, which takes a quarter of the memory. */
export async function loadPictures(small: boolean) {
	const loader = new TextureLoader();
	const pictures = await Promise.all(
		Object.entries(urls).map(async ([path, url]) => {
			const texture = await loader.loadAsync(url);
			const name = path.match(/(\w+)\.webp$/)![1];
			const picture = texture.image as HTMLImageElement;
			if (small && picture.width > 900) {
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
