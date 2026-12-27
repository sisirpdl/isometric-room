export type HotspotSide = 'top' | 'bottom' | 'left' | 'right';

export interface Hotspot {
	/** Object in the 3D model that the tooltip belongs to. */
	object: string;
	label: string;
	/** How the object reacts on hover. The map only shows its tooltip. */
	reaction: 'lift' | 'brighten' | 'brighten-picture' | 'none';
	/** Where the tooltip sits relative to its anchor. */
	side: HotspotSide;
	/** Anchor inside the object's bounding box, from 0 (min) to 1 (max) on x, y, z. */
	anchor: [number, number, number];
	/** Has a neighbour with the same tooltip, so it gets no dot of its own. */
	quiet?: boolean;
	/** Part of the first-visit introduction. */
	intro?: boolean;
}

// Keys are what Room.svelte tags on clickable meshes. Edit labels here.
export const HOTSPOTS: Record<string, Hotspot> = {
	projects: {
		object: 'projects',
		label: "See what I've built",
		reaction: 'brighten',
		side: 'top',
		anchor: [0.5, 1, 1],
		intro: true
	},
	experience: {
		object: 'experience',
		label: "Where I've worked",
		reaction: 'brighten',
		side: 'left',
		anchor: [0, 0.5, 1],
		intro: true
	},
	education: {
		object: 'education',
		label: 'What I studied, and awards',
		reaction: 'brighten',
		side: 'bottom',
		anchor: [0.5, 0, 1],
		intro: true
	},
	tech: {
		object: 'tech',
		label: 'Tools I use',
		reaction: 'brighten',
		side: 'right',
		anchor: [1, 0.5, 1],
		intro: true
	},
	screen: {
		object: 'screen',
		label: "See what I've built",
		reaction: 'brighten-picture',
		side: 'top',
		anchor: [0.5, 0.5, 0.5]
	},
	nepal: {
		object: 'worldmap',
		label: 'Born in Nepal',
		reaction: 'none',
		side: 'top',
		anchor: [1, 0.71, 0.3]
	},
	printer: {
		object: 'printer',
		label: 'Print my resume',
		reaction: 'lift',
		side: 'bottom',
		anchor: [0.5, 0.5, 0.5]
	},
	nataraj: {
		object: 'nataraj',
		label: 'My research and book',
		reaction: 'lift',
		side: 'top',
		anchor: [0.5, 1, 0.5]
	},
	books: {
		object: 'books',
		label: 'My research and book',
		reaction: 'lift',
		side: 'top',
		anchor: [0.5, 1, 0.5],
		quiet: true
	},
	guitar: {
		object: 'guitar',
		label: 'My hobbies',
		reaction: 'lift',
		side: 'bottom',
		anchor: [0.5, 0, 0.5]
	}
};
