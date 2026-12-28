<script>
	const education = [
		{
			degree: 'BS in Computer Science, AI specialization',
			institution: 'Dakota State University',
			period: 'Dec 2026',
			gpa: '3.85',
			focus: [
				'Algorithms & Optimization',
				'Database Management Systems',
				'Mathematical Foundations of AI',
				'Software Engineering',
				'Parallel Computing',
				'Number Theory & Cryptography'
			],
			awards: [
				'1st Place, MIT Bitcoin Hackathon (Apr 2026)',
				'1st Place, FBLA Nationals, Computer Science (Jun 2025)',
				'Outstanding Undergraduate Research Award (Mar 2024)',
				'Math Olympiad Finalist, Nepal (Feb 2022)'
			]
		}
	];
</script>

<h2>What I studied</h2>
{#each education as school (school.degree)}
	<article>
		<h3>{school.degree}</h3>
		<p class="lead">{school.institution}, {school.period}. GPA {school.gpa} of 4.0.</p>
		<ul class="tags">
			{#each school.focus as subject (subject)}<li>{subject}</li>{/each}
		</ul>
	</article>
	<article>
		<h3>Awards</h3>
		<ul class="points">
			{#each school.awards as award (award)}<li>{award}</li>{/each}
		</ul>
	</article>
{/each}
