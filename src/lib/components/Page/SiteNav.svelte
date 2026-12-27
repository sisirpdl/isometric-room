<nav aria-label="Main">
	<a class="name" href="#top">Shishir</a>
	<a href="#projects">Projects</a>
	<a href="#story">Story</a>
	<a href="#resume">Resume</a>
</nav>

<style>
	nav {
		position: fixed;
		z-index: 20;
		top: 1rem;
		right: clamp(1rem, 3vw, 2.5rem);
		display: flex;
		align-items: center;
		padding: 0 0.5rem;
		border-radius: 4px;
		background: var(--ink);
	}

	a {
		padding: 0.625rem 0.75rem;
		font-weight: 600;
		text-underline-offset: 0.35em;
	}
	a:focus-visible {
		outline: 3px solid var(--flag-yellow);
		outline-offset: -3px;
	}

	.name {
		font-family: var(--font-display);
		font-size: 1.25rem;
		font-weight: 400;
		line-height: 1.2;
	}

	@media (hover: hover) and (pointer: fine) {
		a:hover {
			text-decoration: underline;
			text-decoration-thickness: 2px;
		}
	}

	@media (max-width: 767px) {
		nav {
			left: 1rem;
			right: 1rem;
			justify-content: space-between;
		}
	}
</style>
