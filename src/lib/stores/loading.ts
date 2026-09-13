import { writable } from 'svelte/store';

export const isSceneLoading = writable(true);
export const sceneProgress = writable(0);
export const sceneBytes = writable({ loaded: 0, total: 0 });

export function updateSceneProgress(loaded: number, total: number) {
	sceneBytes.set({ loaded, total });
	sceneProgress.set(total > 0 ? Math.min(loaded / total, 1) : 0);
}

export function finishSceneLoading() {
	sceneProgress.set(1);
	isSceneLoading.set(false);
}
