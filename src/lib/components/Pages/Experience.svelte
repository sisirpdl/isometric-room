<script>
	const experiences = [
		{
			title: 'Software Developer Intern',
			company: 'Capital Services',
			period: 'May 2026 - Aug 2026',
			bullets: [
				'Developed and deployed C# features for production card fraud, authorization, and rewards systems serving 1M+ cardholders at 5+ bank clients through Azure CI/CD, integrating with Fiserv, FICO Falcon, and ACES',
				'Built 2 new rewards programs end-to-end (ASP.NET Core logic, SQL stored procedures, unit tests) and refactored the shared rewards code so future programs can be added more easily without duplicating business logic',
				'Integrated Plaid APIs into a new credit line increase feature, pulling risk scores and computing cash-flow metrics from linked bank accounts as an extra decision signal alongside traditional credit bureau scores',
				'Cut average outage detection time from 7 hours to under 1 hour by implementing card-type-specific SQL response-time baselines and configurable health checks that can be updated without redeploying the service'
			],
			technologies: ['C#', 'ASP.NET Core', 'SQL Server', 'Azure', 'Plaid API']
		},
		{
			title: 'Assessment Software Developer',
			company: 'Dakota State University',
			period: 'Jan 2026 - May 2026',
			bullets: [
				'Led a 4-student Agile team to develop a Django application that automated literacy-assessment scoring, replacing manual spreadsheet-based scoring and tracking with a centralized system for managing student results',
				'Designed the Django ORM data model that stores each student’s assessment history and automatically groups students by skill level, so teachers can see who needs which targeted intervention each day',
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
			technologies: [
				'Python',
				'Mistral-7B',
				'Phi-3',
				'KQL',
				'SIEM',
				'VirusTotal',
				'Microsoft Defender EDR'
			]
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
