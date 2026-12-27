import alevelHome from '$lib/images/apps/alevel-home.webp';
import alevelNotes from '$lib/images/apps/alevel-notes.webp';

/** Words for the one-page story. The full details stay in the pages the room opens. */

/** Landscapes that can stand behind the room. Each is a picture made in Blender. */
export type Place = 'nepal' | 'himalaya' | 'rushmore' | 'prairie' | 'chicago';

export interface Project {
	title: string;
	summary: string;
	details: string[];
	tags: string[];
	link: { text: string; href: string };
	/** Pictures of the app, shown on phones instead of the 3D pieces. */
	screens?: { src: string; alt: string }[];
}

export const PROJECTS: Project[] = [
	{
		title: 'Clutch',
		summary:
			'A fitness game where your squad competes on sleep, steps, heart rate and screen time.',
		details: [
			'You are scored against your own normal, so anyone can win.',
			'I am a cofounder, building the iPhone app and the server behind it.'
		],
		tags: ['SwiftUI', 'Rust', 'Axum', 'PostgreSQL'],
		link: { text: 'See Clutch on GitHub', href: 'https://github.com/sisirpdl/clutch' }
	},
	{
		title: 'BitLazarus',
		summary: 'Brings dead torrents back to life by paying people to share the files again.',
		details: [
			'First place at the 2026 MIT Bitcoin Hackathon.',
			'The reward is only paid once the file is proven to be delivered, so nobody has to trust anybody.'
		],
		tags: ['Node.js', 'React', 'Lightning Network', 'Three.js'],
		link: { text: 'See BitLazarus on GitHub', href: 'https://github.com/CroxxN/bit-lazarus' }
	},
	{
		title: 'LLMHub',
		summary: 'An Android app that runs AI models on the phone itself, so your chats stay private.',
		details: [
			'It can answer questions about your own files.',
			'Two phones can share a model over Wi-Fi, with no internet.'
		],
		tags: ['Android', 'llama.cpp', 'Hugging Face', 'RAG'],
		link: {
			text: 'Get LLMHub on Google Play',
			href: 'https://play.google.com/store/apps/details?id=com.llmhub'
		}
	},
	{
		title: 'AgentPay',
		summary: 'Lets AI agents pay each other, and people, without someone pressing the button.',
		details: [
			'Smart contracts give each agent its own wallet and limit what it is allowed to spend.'
		],
		tags: ['Node.js', 'OpenClaw', 'Base', 'Solidity'],
		link: { text: 'See AgentPay on GitHub', href: 'https://github.com/sisirpdl/agentpay' }
	},
	{
		title: 'A-Level Notes',
		summary: 'A study app that has helped more than 10,000 students find the right note.',
		details: [
			'On the Play Store with a 4.8-star average rating.',
			'Notes and past papers sync through Firebase, with instant search for math and physics.'
		],
		tags: ['Flutter', 'Firebase', 'Google Play'],
		link: { text: 'See A-Level Notes on GitHub', href: 'https://github.com/sisirpdl/alevelnotes' },
		screens: [
			{
				src: alevelHome,
				alt: 'The home screen of A-Level Notes, with physics, maths, past papers and the syllabus'
			},
			{ src: alevelNotes, alt: 'The notes screen of A-Level Notes, with maths and physics' }
		]
	}
];

export interface Chapter {
	when: string;
	title: string;
	text: string;
	place: Place;
	/** Straight-line miles from the place in the chapter before. */
	miles?: number;
}

export const CHAPTERS: Chapter[] = [
	{
		when: 'Nepal',
		title: 'Where I was born',
		text: 'In 2022 I was a Math Olympiad finalist here.',
		place: 'himalaya'
	},
	{
		when: '2023, Madison, South Dakota',
		title: 'Dakota State University',
		text: 'I came to study computer science and AI. I also joined a research project on keeping electronic voting secure.',
		place: 'rushmore',
		miles: 7479
	},
	{
		when: '2024 to 2025, Madison',
		title: 'Cybersecurity clinic',
		text: 'I trained small language models that turn plain English into security searches. It saved the analysts more than 8 hours a week.',
		place: 'rushmore'
	},
	{
		when: 'Spring 2026',
		title: 'Software for schools',
		text: 'I led a team of four students to replace reading-test spreadsheets with a web app that shows teachers who needs help.',
		place: 'prairie'
	},
	{
		when: 'Summer 2026, Sioux Falls',
		title: 'Capital Services',
		text: 'As a software developer intern, I worked on fraud and rewards systems for card programs with more than a million cardholders.',
		place: 'prairie',
		miles: 37
	},
	{
		when: 'April 2026, Boston',
		title: 'First place, MIT Bitcoin Hackathon',
		text: 'A year earlier I also won first place in computer science at FBLA Nationals.',
		place: 'chicago',
		miles: 1294
	},
	{
		when: 'Now, Chicago',
		title: 'Building from here',
		text: 'The next chapter starts in this city.',
		place: 'chicago',
		miles: 847
	}
];

/** Miles travelled by the time each chapter starts. */
export const MILES = CHAPTERS.map((_, index) =>
	CHAPTERS.slice(0, index + 1).reduce((total, { miles = 0 }) => total + miles, 0)
);
