import { writable } from 'svelte/store';

// Fallback for hosts that stream the GLB without a Content-Length header.
// Update this if static/models/isometric_room_002.glb is replaced.
const MODEL_SIZE_BYTES = 18_088_600;

export const isSceneLoading = writable(true);
export const sceneProgress = writable(0);
export const sceneBytes = writable({ loaded: 0, total: 0 });

export function updateSceneProgress(loaded: number, total: number) {
	const expectedTotal = total > 0 ? total : MODEL_SIZE_BYTES;
	sceneBytes.set({ loaded, total: expectedTotal });
	sceneProgress.set(Math.min(loaded / expectedTotal, 1));
}

export function finishSceneLoading() {
	sceneProgress.set(1);
	isSceneLoading.set(false);
}
