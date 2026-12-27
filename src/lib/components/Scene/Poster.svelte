<script lang="ts">
	import { onDestroy } from 'svelte';
	import { T } from '@threlte/core';
	import { LinearMipmapLinearFilter, SRGBColorSpace, TextureLoader } from 'three';
	import { POSTER } from '$lib/config/shots';
	import mountains from '$lib/images/mountains.webp';

	// A sharp copy of the mountain poster. It hangs just in front of the small one
	// in the model, and shows before the model has loaded.
	const texture = new TextureLoader().load(mountains);
	texture.colorSpace = SRGBColorSpace;
	texture.minFilter = LinearMipmapLinearFilter;
	texture.anisotropy = 8;
	onDestroy(() => texture.dispose());
</script>

<T.Mesh raycast={() => {}} position={POSTER.position} rotation={[0, Math.PI / 2, 0]}>
	<T.PlaneGeometry args={[POSTER.width, POSTER.height]} />
	<T.MeshBasicMaterial map={texture} toneMapped={false} />
</T.Mesh>
