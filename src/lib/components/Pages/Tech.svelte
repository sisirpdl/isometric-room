<script>
	const techStack = [
		{
			category: 'Languages',
			technologies: ['C#', 'SQL', 'Python', 'TypeScript', 'JavaScript', 'Rust', 'Swift']
		},
		{
			category: 'Frameworks',
			technologies: [
				'.NET',
				'ASP.NET Core',
				'Node.js',
				'Express',
				'Django',
				'Axum',
				'React',
				'React Native',
				'SwiftUI'
			]
		},
		{
			category: 'Data and tools',
			technologies: [
				'SQL Server',
				'PostgreSQL',
				'Microsoft Azure',
				'Docker',
				'CI/CD',
				'Git',
				'Plaid API',
				'Supabase'
			]
		},
		{
			category: 'AI and machine learning',
			technologies: [
				'PyTorch',
				'Hugging Face Transformers',
				'LoRA/QLoRA Fine-Tuning',
				'RAG',
				'llama.cpp',
				'GGUF'
			]
		}
	];
</script>

<h2>Tools I use</h2>
<div class="columns">
	{#each techStack as group (group.category)}
		<article>
			<h3>{group.category}</h3>
			<ul class="tags">
				{#each group.technologies as tool (tool)}<li>{tool}</li>{/each}
			</ul>
		</article>
	{/each}
</div>

<style>
	.columns {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
		column-gap: 3rem;
	}
</style>
