import { writable } from 'svelte/store';

/** How far the line on the map has travelled from Nepal to South Dakota, 0 to 1. */
export const storyProgress = writable(0);

/** How far the resume has come out of the printer, 0 to 1. */
export const resumePaper = writable(0);
