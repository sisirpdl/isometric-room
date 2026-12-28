/**
 * Shared state of the website, which has two places.
 *
 * monastery: the first screen. The visitor looks around the mountains.
 * room:      the room is open on top of them, and the visitor turns it.
 */
class Stage {
	mode = $state<'monastery' | 'room'>('monastery');
	/** The visitor asked for the room before it had loaded. */
	waiting = $state(false);
	/** The room has arrived, so its tooltips can show. */
	arrived = $state(false);
	/** The visitor clicked the map, and the room is showing Nepal. */
	nepal = $state(false);

	openRoom() {
		this.waiting = false;
		this.mode = 'room';
	}

	closeRoom() {
		this.mode = 'monastery';
	}
}

export const stage = new Stage();
