<script lang="ts">
	interface Publication {
		title: string;
		authors: string;
		venue: string;
		abstract: string;
		link: string;
		tags: string[];
		image?: string;
	}

	interface Book {
		title: string;
		description: string;
		publisher: string;
		year: string;
		link: string;
		isbn: string;
		cover?: string;
	}

	const publications: Publication[] = [
		{
			title: 'Secure Electronic Voting via Blockchain Architectures',
			authors: 'Shishir Poudel',
			venue: 'South Dakota State Capitol (Best Undergraduate Research)',
			abstract:
				"Critically evaluated blockchain architectures for secure electronic voting by benchmarking 10+ consensus protocols against data integrity models. Awarded 'Best Undergraduate Research' for excellence in blockchain analysis.",
			link: '/research_poster.png',
			image: '/research_poster.png',
			tags: ['Blockchain', 'Security', 'Electronic Voting', 'Research Poster']
		}
	];

	const books: Book[] = [
		{
			title: 'PASHUPATINATH: A GUIDE TO SACRED JOURNEY',
			description:
				'Before this there was no book to highlight all dimensions of Pashupatinath, and everything it holds. This guide explores the sacred journey, history, and spiritual significance of the Pashupatinath Temple.',
			publisher: 'Reinstalling Hope',
			year: '2024',
			link: 'https://pashupatinath.reinstallinghope.org/',
			isbn: 'N/A',
			cover: '/pashupatinath.png'
		}
	];
</script>

<h2>My book and research</h2>
{#each books as book (book.title)}
	<article class="with-cover">
		{#if book.cover}<img src={book.cover} alt="" />{/if}
		<div>
			<h3>{book.title}</h3>
			<p class="lead">{book.publisher}, {book.year}</p>
			<p>{book.description}</p>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another website -->
			<a href={book.link} target="_blank" rel="noopener noreferrer">See the book</a>
		</div>
	</article>
{/each}
{#each publications as paper (paper.title)}
	<article class="with-cover">
		{#if paper.image}<img src={paper.image} alt="" />{/if}
		<div>
			<h3>{paper.title}</h3>
			<p class="lead">{paper.venue}</p>
			<p>{paper.abstract}</p>
			<ul class="tags">
				{#each paper.tags as tag (tag)}<li>{tag}</li>{/each}
			</ul>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a file, not a page -->
			<a href={paper.link} target="_blank" rel="noopener noreferrer">Read the poster</a>
		</div>
	</article>
{/each}

<style>
	.with-cover {
		display: grid;
		grid-template-columns: 9rem 1fr;
		gap: 2rem;
		align-items: start;
	}
	img {
		width: 100%;
		border-radius: 4px;
	}
	@media (max-width: 767px) {
		.with-cover {
			grid-template-columns: 5rem 1fr;
			gap: 1rem;
		}
	}
</style>
