<script>
	const experiences = [
		{
			title: 'Software Developer Intern',
			company: 'Capital Services',
			period: 'May 2026 to Aug 2026',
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
			period: 'Jan 2026 to May 2026',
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
			period: 'Aug 2024 to Dec 2025',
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
			period: 'Aug 2023 to Feb 2024',
			bullets: [
				'Analyzed and benchmarked 10+ blockchain consensus protocols against strict data-integrity models, identifying vulnerabilities in secure electronic-voting architectures and synthesizing technical trade-offs into policy recommendations'
			],
			technologies: ['Blockchain', 'Consensus Protocols', 'Python']
		}
	];
</script>

<h2>Where I've worked</h2>
{#each experiences as job (job.title)}
	<article>
		<h3>{job.title}</h3>
		<p class="lead">{job.company}, {job.period}</p>
		<ul class="points">
			{#each job.bullets as bullet (bullet)}<li>{bullet}</li>{/each}
		</ul>
		<ul class="tags">
			{#each job.technologies as tag (tag)}<li>{tag}</li>{/each}
		</ul>
	</article>
{/each}
