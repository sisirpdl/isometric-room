<script>
	const hobbies = [
		{
			name: 'Fishing',
			description:
				'Passionate about the outdoors and fishing. Developed an AI-powered fishing guide to help others identify fish and find the best spots.',
			focus: ['Outdoors', 'Nature', 'Conservation']
		},
		{
			name: 'Outdoor Adventures',
			description:
				'Finding balance through physical challenges and nature. Whether scaling walls, carving snow, or camping under the stars.',
			focus: ['Wall Climbing', 'Snowboarding', 'Camping']
		},
		{
			name: 'Coffee Brewing',
			description:
				'Exploring different brew methods, origins, and grind profiles to make a consistently great cup of coffee.',
			focus: ['Pour-Over', 'Espresso', 'Coffee Origins']
		},
		{
			name: 'Wild Food Identification',
			description:
				'Learning to identify edible plants and fungi responsibly while spending time outdoors.',
			focus: ['Foraging', 'Plant Identification', 'Outdoor Safety']
		},
		{
			name: 'Raspberry Pi & Microcontroller Tinkering',
			description:
				'Building small hands-on projects that connect sensors, hardware, and everyday ideas.',
			focus: ['Raspberry Pi', 'Microcontrollers', 'DIY Projects']
		}
	];
</script>

<h2>When I'm not coding</h2>
{#each hobbies as hobby (hobby.name)}
	<article>
		<h3>{hobby.name}</h3>
		<p>{hobby.description}</p>
		<ul class="tags">
			{#each hobby.focus as item (item)}<li>{item}</li>{/each}
		</ul>
	</article>
{/each}
