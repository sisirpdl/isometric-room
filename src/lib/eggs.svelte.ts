import { SvelteSet } from 'svelte/reactivity';

/** The five hidden finds in the room, and what the page says when one is found. */
export const EGGS = {
	cat: 'You woke the cat.',
	speaker: 'The speaker says namaste.',
	printer: 'You found the printer.',
	cactus: 'The cactus changes color.',
	beat: 'The desk speakers play a beat.'
} as const;
export type Egg = keyof typeof EGGS;

class EggHunt {
	found = new SvelteSet<Egg>();
	message = $state('');
	/** The thank-you is open. */
	thanks = $state(false);
	total = Object.keys(EGGS).length;
	complete = $derived(this.found.size === this.total);
	#timer: ReturnType<typeof setTimeout> | undefined;

	find(egg: Egg) {
		const isNew = !this.found.has(egg);
		this.found.add(egg);
		this.message = EGGS[egg];
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => (this.message = ''), 3500);
		if (isNew && this.complete) setTimeout(() => (this.thanks = true), 1400);
	}
}

export const eggs = new EggHunt();
