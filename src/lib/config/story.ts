/** Words for the one-page story. The full details stay in the pages the room opens. */

export interface Project {
	title: string;
	summary: string;
	details: string[];
	tags: string[];
	link: string;
	/** Cloth colour, in the order prayer flags always hang. */
	flag: 'blue' | 'white' | 'red' | 'green' | 'yellow';
}

export const PROJECTS: Project[] = [
	{
		title: 'BitLazarus',
		summary: 'Brings dead torrents back to life by paying people to share the files again.',
		details: [
			'Built in 36 hours as a marketplace where anyone can put a reward on a lost file.',
			'The reward is held in escrow over the Lightning Network, and is only paid once the file is proven to be delivered.'
		],
		tags: ['Node.js', 'React', 'LND', 'Three.js'],
		link: 'https://github.com/CroxxN/bit-lazarus',
		flag: 'blue'
	},
	{
		title: 'AgentPay',
		summary: 'Lets AI agents pay each other, and people, without someone pressing the button.',
		details: [
			'Smart contracts give each agent its own wallet and limit what it is allowed to spend.'
		],
		tags: ['Node.js', 'OpenClaw', 'Base', 'Solidity'],
		link: 'https://github.com/sisirpdl/agentpay',
		flag: 'white'
	},
	{
		title: 'Kanban Board',
		summary: 'A task board where many people can move cards at the same moment.',
		details: [
			'Changes reach everyone in under 42 ms with 300 simulated users.',
			'Runs as separate .NET 8 services that talk through RabbitMQ, deployed to Azure.'
		],
		tags: ['.NET 8', 'SignalR', 'RabbitMQ', 'Docker', 'Azure'],
		link: 'https://github.com/sisirpdl/kanbanboard',
		flag: 'red'
	},
	{
		title: 'Talking Avatar',
		summary: 'A face you can talk to. It answers out loud, and its lips match the words.',
		details: [
			'Built with a team of five. Replies start in under a second, 82% faster than the first version.',
			'The face moves at 30 frames per second.'
		],
		tags: ['LLaMA 2', 'Python', 'Docker', 'Wav2Lip'],
		link: 'https://github.com/sisirpdl/LlamaAnimate',
		flag: 'green'
	},
	{
		title: 'A-Level Notes',
		summary: 'A study app that has helped more than 10,000 students find the right note.',
		details: [
			'On the Play Store with a 4.8-star average rating.',
			'Notes and past papers sync through Firebase, with instant search for math and physics.'
		],
		tags: ['Flutter', 'Firebase', 'Google Play'],
		link: 'https://github.com/sisirpdl/alevelnotes',
		flag: 'yellow'
	}
];

export interface Chapter {
	when: string;
	title: string;
	text: string;
}

export const CHAPTERS: Chapter[] = [
	{
		when: 'Nepal',
		title: 'Where I was born',
		text: 'In 2022 I was a Math Olympiad finalist here.'
	},
	{
		when: '2023',
		title: 'Dakota State University',
		text: 'I came to study computer science and AI. I also joined a research project on keeping electronic voting secure.'
	},
	{
		when: '2024 to 2025',
		title: 'Cybersecurity clinic',
		text: 'I trained small language models that turn plain English into security searches. It saved the analysts more than 8 hours a week.'
	},
	{
		when: 'Spring 2026',
		title: 'Software for schools',
		text: 'I led six people to replace reading-test spreadsheets with a web app that shows teachers who needs help.'
	},
	{
		when: 'April 2026',
		title: 'First place, MIT Bitcoin Hackathon',
		text: 'A year after winning first place in computer science at FBLA Nationals.'
	},
	{
		when: 'Summer 2026',
		title: 'Capital Services',
		text: 'As a software developer intern, I worked on fraud and rewards systems used by 6 banks with more than a million cardholders.'
	}
];
