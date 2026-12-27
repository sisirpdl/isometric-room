<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T } from '@threlte/core';
	import { Color, CylinderGeometry, Float32BufferAttribute, Vector3 } from 'three';
	import { random } from '$lib/world';

	// The room stands on a piece of mountain that floats above the landscape.
	const rock = new CylinderGeometry(2.05, 0.25, 2.6, 13, 6).toNonIndexed();
	const position = rock.getAttribute('position');
	const point = new Vector3();
	for (let i = 0; i < position.count; i++) {
		point.fromBufferAttribute(position, i);
		// The same corner must move the same way in every triangle that shares it
		const key = Math.round(point.x * 50) * 7 + Math.round(point.y * 50) * 13 + point.z * 100;
		const id = Math.round(key);
		const depth = (1.3 - point.y) / 2.6;
		if (depth > 0.01) {
			point.x *= 0.82 + random(id) * 0.42;
			point.z *= 0.82 + random(id, 1) * 0.42;
			point.y += (random(id, 2) - 0.5) * 0.3 * depth;
		}
		position.setXYZ(i, point.x, point.y, point.z);
	}
	rock.computeVertexNormals();

	const normal = rock.getAttribute('normal');
	const light = new Vector3(0.75, 0.45, 0.5).normalize();
	const dark = new Color('#141d2f');
	const stone = new Color('#5d6f8c');
	const shade = new Color();
	const colors: number[] = [];
	for (let i = 0; i < normal.count; i++) {
		const lit = Math.max(0, point.fromBufferAttribute(normal, i).dot(light));
		shade.lerpColors(dark, stone, lit * 0.9 + random(Math.floor(i / 3)) * 0.12);
		colors.push(shade.r, shade.g, shade.b);
	}
	rock.setAttribute('color', new Float32BufferAttribute(colors, 3));
	onDestroy(() => rock.dispose());
</script>

<T.Mesh geometry={rock} position={[0.1, -1.45, 0.02]} raycast={() => {}}>
	<T.MeshBasicMaterial vertexColors toneMapped={false} />
</T.Mesh>
