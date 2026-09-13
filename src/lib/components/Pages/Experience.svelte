<script>
	const experiences = [
		{
			title: 'Software Developer Intern',
			company: 'Capital Services',
			period: 'May 2026 - Aug 2026',
			bullets: [
				'Enhanced C#/.NET fraud, authorization, and rewards systems integrated with Fiserv, FICO Falcon, and ACES, supporting transaction processing for 6 bank clients serving 1M+ cardholders',
				'Designed and shipped two rewards features end-to-end using a WinForms UI, C# business layer, and SQL stored procedures, enabling clients to configure reward tiers without code changes',
				'Integrated Plaid APIs to retrieve bank-account risk scores and compute cash-flow metrics for credit-line-increase decisions alongside traditional bureau scores',
				'Authored NUnit/Moq test suites for 30+ database-backed payment workflows, making previously untestable legacy code verifiable and reducing regression defects'
			],
			technologies: ['C#', '.NET', 'WinForms', 'SQL', 'Plaid API', 'NUnit', 'Moq']
		},
		{
			title: 'Assessment Software Developer',
			company: 'Dakota State University',
			period: 'Jan 2026 - May 2026',
			bullets: [
				'Led a 6-person Agile team to deploy a web app that automates scoring for literacy assessments, replacing static spreadsheets with a system that tracks historical progress and groups students for immediate academic support',
				'Structured a data model using Django ORM to track student history, automatically grouping students by skill level to help teachers formulate targeted intervention strategies daily',
				'Coded React forms that auto-generate based on database configuration, allowing teachers to create new assessment formats without requiring developer intervention'
			],
			technologies: ['Django', 'React', 'PostgreSQL', 'Agile']
		},
		{
			title: 'Junior Cybersecurity Analyst',
			company: 'DSU (Google Cybersecurity Clinics Fund)',
			period: 'Aug 2024 - Dec 2025',
			bullets: [
				'Served as primary developer for internal AI/ML automation tools, fine-tuning Mistral-7B and Phi-3 to translate natural language into executable KQL and saving analysts 8+ hours weekly on SIEM log analysis',
				'Automated Tier-1 threat-hunting workflows using Python and integrated VirusTotal with Microsoft Defender EDR, reducing false-positive investigations by 40%',
				'Built incident-response playbooks for email phishing that dynamically parse headers and validate attachments, cutting response times by 55%'
			],
			technologies: ['Python', 'Mistral-7B', 'Phi-3', 'KQL', 'SIEM', 'VirusTotal', 'Microsoft Defender EDR']
		},
		{
			title: 'Computer Science Researcher',
			company: 'Dakota State University',
			period: 'Aug 2023 - Feb 2024',
			bullets: [
				'Analyzed and benchmarked 10+ blockchain consensus protocols against strict data-integrity models, identifying vulnerabilities in secure electronic-voting architectures and synthesizing technical trade-offs into policy recommendations'
			],
			technologies: ['Blockchain', 'Consensus Protocols', 'Python']
		}
	];
</script>

<div class="space-y-16">
	<!-- Header -->
	<div class="space-y-3">
		<h1 class="text-[11px] font-light tracking-[0.2em] uppercase" style="color: #9ca3af;">
			Professional Journey
		</h1>
		<h2
			class="text-3xl leading-tight font-light tracking-tight md:text-4xl"
			style="color: #111827;"
		>
			Experience
		</h2>
	</div>

	<!-- Experience Timeline -->
	<div class="space-y-12">
		{#each experiences as exp, i}
			<article class="group relative">
				<!-- Number -->
				<div class="absolute top-1 -left-12 hidden md:block">
					<span class="font-mono text-[10px] tracking-wider" style="color: #d1d5db;">
						{String(i + 1).padStart(2, '0')}
					</span>
				</div>

				<div class="mb-4">
					<h3
						class="mb-1 text-xl font-light tracking-tight transition-colors duration-300 md:text-2xl"
						style="color: #111827;"
					>
						{exp.title}
					</h3>
					<div class="flex items-center gap-3 text-[13px]" style="color: #6b7280;">
						<span>{exp.company}</span>
						<span style="color: #d1d5db;">•</span>
						<span>{exp.period}</span>
					</div>
				</div>

				<ul class="mb-6 max-w-2xl space-y-2">
					{#each exp.bullets as bullet}
						<li
							class="flex gap-3 text-[15px] leading-relaxed font-light transition-colors duration-300"
							style="color: #4b5563;"
						>
							<span class="mt-2 h-1 w-1 shrink-0 rounded-full" style="background: #9ca3af;"></span>
							<span>{bullet}</span>
						</li>
					{/each}
				</ul>

				<div class="flex flex-wrap gap-2">
					{#each exp.technologies as tech}
						<span
							class="rounded-full px-3 py-1.5 font-mono text-[11px] tracking-wide transition-all duration-300"
							style="border: 1px solid #e5e7eb; color: #6b7280;"
						>
							{tech}
						</span>
					{/each}
				</div>
			</article>
		{/each}
	</div>
</div>

<style>
	article {
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}
</style>
