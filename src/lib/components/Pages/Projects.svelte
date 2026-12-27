<script>
	const projects = [
		{
			title: 'Clutch — Gamified Fitness App',
			bullets: [
				'Cofounder, building a SwiftUI iOS app, a Rust/Axum REST API, and a background worker for a squad fitness game that scores each user’s sleep, heart rate, steps, and screen time on-device against their own personal baseline',
				'Designing an idempotent PostgreSQL points ledger that stores points as whole numbers and never counts the same health data twice, even when the app retries a request or two requests arrive at once, verified by integration tests'
			],
			link: 'https://github.com/sisirpdl/clutch',
			tags: ['SwiftUI', 'Rust', 'Axum', 'PostgreSQL']
		},
		{
			title: 'BitLazarus',
			bullets: [
				'1st place, MIT Bitcoin Hackathon 2026',
				'Built the cryptographic proof-of-delivery checks for a decentralized bounty marketplace where users fund rewards to revive dead torrents and peers earn them by reseeding, so payouts never depend on trust',
				'Developed Node.js/Express escrow with Lightning hold invoices and collateral bonds that pays seeders automatically only after file delivery is cryptographically verified, with no human arbitration'
			],
			link: 'https://github.com/CroxxN/bit-lazarus',
			tags: ['Node.js', 'React', 'LND', 'Three.js', 'Lightning Network']
		},
		{
			title: 'LLMHub — Android LLM Toolkit',
			bullets: [
				'Engineered a private Android app that runs quantized LLMs fully on the phone with llama.cpp, with streamed responses, Hugging Face model import, and retrieval over the user’s own PDF, Markdown, and text files',
				'Implemented encrypted phone-to-phone model sharing over local Wi-Fi with explicit pairing, chunked transfers that resume after interruptions, and a final integrity check, moving multi-GB models with no internet'
			],
			link: 'https://play.google.com/store/apps/details?id=com.llmhub',
			tags: ['Android', 'llama.cpp', 'GGUF', 'Hugging Face', 'RAG']
		},
		{
			title: 'AgentPay (SURGE × OpenClaw)',
			bullets: [
				'Built a payment platform enabling autonomous transactions between AI agents and humans on Base',
				'Developed smart contracts for programmatic wallet provisioning and granular spending controls to support agent-initiated microtransactions'
			],
			link: 'https://github.com/sisirpdl/agentpay',
			tags: ['Node.js', 'OpenClaw', 'Base', 'Solidity']
		},
		{
			title: 'Android Mobile App — A-Level Notes',
			bullets: [
				'Launched a Flutter app on the Play Store that syncs notes and past papers via Firebase, serving over 10,000 users',
				'Designed a responsive UI with instant search capabilities, allowing students to find Math and Physics topics immediately and contributing to a 4.8-star average rating'
			],
			link: 'https://github.com/sisirpdl/alevelnotes',
			tags: ['Flutter', 'Firebase', 'Google Play']
		}
	];
</script>

<div class="space-y-16">
	<!-- Header -->
	<div class="space-y-3">
		<h1 class="text-[11px] font-light tracking-[0.2em] uppercase" style="color: #9ca3af;">
			Selected Work
		</h1>
		<h2
			class="text-3xl leading-tight font-light tracking-tight md:text-4xl"
			style="color: #111827;"
		>
			Projects
		</h2>
	</div>

	<!-- Projects List -->
	<div class="space-y-12">
		{#each projects as project, i}
			<article class="group relative">
				<!-- Project Number -->
				<div class="absolute top-1 -left-12 hidden md:block">
					<span class="font-mono text-[10px] tracking-wider" style="color: #d1d5db;">
						{String(i + 1).padStart(2, '0')}
					</span>
				</div>

				<!-- Title -->
				<h3
					class="mb-3 text-xl font-light tracking-tight transition-colors duration-300 md:text-2xl"
					style="color: #111827;"
				>
					{project.title}
				</h3>

				<!-- Description -->
				<ul class="mb-6 max-w-2xl space-y-2">
					{#each project.bullets as bullet}
						<li
							class="flex gap-3 text-[15px] leading-relaxed font-light transition-colors duration-300"
							style="color: #4b5563;"
						>
							<span class="mt-2 h-1 w-1 shrink-0 rounded-full" style="background: #9ca3af;"></span>
							<span>{bullet}</span>
						</li>
					{/each}
				</ul>

				<!-- Tech Stack Pills -->
				<div class="mb-6 flex flex-wrap gap-2">
					{#each project.tags as tag}
						<span
							class="rounded-full px-3 py-1.5 font-mono text-[11px] tracking-wide transition-all duration-300"
							style="border: 1px solid #e5e7eb; color: #6b7280;"
						>
							{tag}
						</span>
					{/each}
				</div>

				<!-- Link -->
				{#if project.link}
					<a
						href={project.link}
						target="_blank"
						rel="noopener noreferrer"
						class="project-link inline-flex items-center gap-2 text-[12px] tracking-[0.15em] uppercase transition-colors duration-300"
					>
						View Project
						<svg
							width="10"
							height="10"
							viewBox="0 0 12 12"
							fill="none"
							stroke="currentColor"
							stroke-width="1"
							class="translate-y-[-1px] transition-transform duration-300"
						>
							<path d="M1 11L11 1M11 1H1M11 1V11" />
						</svg>
					</a>
				{/if}
			</article>
		{/each}
	</div>
</div>

<style>
	/* Ensure ultra-clean typography */
	article {
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}

	/* Link styling */
	.project-link {
		color: #9ca3af;
	}

	/* Hover effects for link */
	.project-link:hover {
		color: #2563eb;
	}

	/* Arrow animation on link hover */
	.project-link:hover svg {
		transform: translate(2px, -2px);
	}
</style>
