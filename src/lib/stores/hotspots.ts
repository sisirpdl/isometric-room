import { writable } from 'svelte/store';

/** Hotspot whose tooltip is showing, from hover, tap, focus or the introduction. */
export const activeHotspot = writable<string | null>(null);

/** True while the "?" button is showing every tooltip. */
export const showAllHotspots = writable(false);
