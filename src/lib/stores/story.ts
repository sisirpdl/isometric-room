import { writable } from 'svelte/store';

/** How far the resume has come out of the printer, 0 to 1. */
export const resumePaper = writable(0);
