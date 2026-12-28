/** Sounds made on the spot, so nothing extra downloads. They only ever play after a click. */
let context: AudioContext | undefined;

function audio() {
	context ??= new AudioContext();
	void context.resume();
	return context;
}

function noise(ctx: AudioContext, seconds: number) {
	const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	const source = ctx.createBufferSource();
	source.buffer = buffer;
	return source;
}

/** Low noise that swells about 25 times a second. */
export function purr() {
	const ctx = audio();
	const now = ctx.currentTime;
	const source = noise(ctx, 2.4);
	const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 160 });
	const flutter = new GainNode(ctx, { gain: 0.5 });
	const rate = new OscillatorNode(ctx, { frequency: 25 });
	const volume = new GainNode(ctx, { gain: 0 });
	rate.connect(new GainNode(ctx, { gain: 0.5 })).connect(flutter.gain);
	volume.gain.linearRampToValueAtTime(0.7, now + 0.3);
	volume.gain.setValueAtTime(0.7, now + 1.8);
	volume.gain.linearRampToValueAtTime(0, now + 2.4);
	source.connect(low).connect(flutter).connect(volume).connect(ctx.destination);
	rate.start(now);
	rate.stop(now + 2.4);
	source.start(now);
}

let playingUntil = 0;

/** Two quiet bars with a madal-like drum and a plucked pentatonic line. */
export function playBeat() {
	const ctx = audio();
	const start = ctx.currentTime + 0.05;
	if (start < playingUntil) return;
	const step = 0.17;
	const master = new GainNode(ctx, { gain: 0.22 });
	master.connect(ctx.destination);

	const hit = (time: number, frequency: number, length: number, level: number) => {
		const tone = new OscillatorNode(ctx, { frequency: frequency * 1.6 });
		const envelope = new GainNode(ctx, { gain: level });
		tone.frequency.exponentialRampToValueAtTime(frequency, time + 0.05);
		envelope.gain.setValueAtTime(level, time);
		envelope.gain.exponentialRampToValueAtTime(0.001, time + length);
		tone.connect(envelope).connect(master);
		tone.start(time);
		tone.stop(time + length);
	};
	const pluck = (time: number, frequency: number) => {
		const tone = new OscillatorNode(ctx, { type: 'triangle', frequency });
		const envelope = new GainNode(ctx, { gain: 0 });
		envelope.gain.setValueAtTime(0, time);
		envelope.gain.linearRampToValueAtTime(0.45, time + 0.008);
		envelope.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
		tone.connect(envelope).connect(master);
		tone.start(time);
		tone.stop(time + 0.55);
	};

	const low = [0, 3, 6, 8, 11, 14];
	const high = [2, 4, 7, 10, 12, 13, 15];
	const melody = [392, 0, 440, 0, 523, 440, 0, 392, 330, 0, 392, 0, 294, 330, 0, 262];
	for (let bar = 0; bar < 2; bar++) {
		const at = (index: number) => start + (bar * 16 + index) * step;
		low.forEach((index) => hit(at(index), 82, 0.3, 1));
		high.forEach((index) => hit(at(index), 260, 0.09, 0.5));
		melody.forEach((frequency, index) => frequency && pluck(at(index), frequency));
	}
	playingUntil = start + 32 * step;
}

/** Says namaste with the device's own voice, until there is a recording. */
export function sayNamaste() {
	if (!('speechSynthesis' in window)) return;
	const voices = speechSynthesis.getVoices();
	const voice =
		voices.find(({ lang }) => lang.startsWith('ne')) ??
		voices.find(({ lang }) => lang.startsWith('hi'));
	const words = new SpeechSynthesisUtterance(voice ? 'नमस्ते' : 'Namastay');
	if (voice) words.voice = voice;
	words.lang = voice?.lang ?? 'en-US';
	words.rate = 0.85;
	speechSynthesis.cancel();
	speechSynthesis.speak(words);
}

/** A large temple bell: a few tones that do not quite fit together, and fade one by one. */
export function ringBell() {
	const ctx = audio();
	const now = ctx.currentTime;
	const volume = new GainNode(ctx, { gain: 0.2 });
	volume.connect(ctx.destination);
	const TONES = [
		[0.5, 0.8, 7],
		[1, 1, 5.5],
		[1.19, 0.5, 4],
		[1.5, 0.35, 3],
		[2, 0.45, 2.6],
		[2.74, 0.25, 1.6],
		[4.1, 0.16, 0.8]
	];
	for (const [pitch, level, seconds] of TONES) {
		// Two tones a hair apart make the slow beating of a real bell
		for (const apart of [-0.35, 0.35]) {
			const tone = new OscillatorNode(ctx, { frequency: 196 * pitch + apart });
			const envelope = new GainNode(ctx, { gain: 0 });
			envelope.gain.setValueAtTime(0, now);
			envelope.gain.linearRampToValueAtTime(level * 0.5, now + 0.006);
			envelope.gain.exponentialRampToValueAtTime(0.0005, now + seconds);
			tone.connect(envelope).connect(volume);
			tone.start(now);
			tone.stop(now + seconds);
		}
	}
}
