<script lang="ts">
	import { isSceneLoading, sceneProgress } from '$lib/stores/loading';
	import { stage } from '$lib/stage.svelte';
</script>

<section class="hero" data-shot="home" id="top">
	<div class="words" class:revealed={stage.revealed}>
		<h1>Namaste, I'm Shishir.</h1>
		<div class="after">
			<p>
				I'm a software developer from Nepal. I studied computer science and AI at Dakota State
				University.
			</p>
			<div class="actions">
				<a class="button primary" href="#projects">See my work</a>
				<button type="button" class="button" onclick={() => stage.openRoom()}>
					Explore my room
				</button>
			</div>
		</div>
	</div>
	{#if stage.revealed}
		<!-- Mouse shortcut for the button above, so keyboards and screen readers skip it -->
		<button
			type="button"
			class="room"
			tabindex="-1"
			aria-hidden="true"
			onclick={() => stage.openRoom()}
		></button>
	{/if}
	{#if $isSceneLoading}
		<p class="loading" role="status">
			Getting the room ready, {Math.round($sceneProgress * 100)}%
		</p>
	{/if}
</section>

<style>
	.hero {
		position: relative;
		display: flex;
		align-items: center;
		height: 100svh;
		padding: 5rem clamp(1.5rem, 5vw, 5rem) 2rem;
	}

	.words {
		position: relative;
		z-index: 1;
		width: min(30rem, 36vw);
	}

	h1 {
		font-family: var(--font-display);
		font-size: clamp(2.75rem, 5.6vw, 5.5rem);
		line-height: 1.02;
		text-wrap: balance;
		text-shadow:
			0 1px 3px rgb(12 34 70 / 0.5),
			0 2px 28px rgb(12 34 70 / 0.85);
	}

	p {
		margin-top: 1.25rem;
		max-width: 23rem;
		font-size: clamp(1.125rem, 1.5vw, 1.375rem);
		line-height: 1.45;
	}

	.after {
		visibility: hidden;
		opacity: 0;
		transition:
			opacity 0.6s ease,
			visibility 0.6s;
	}
	.revealed .after {
		visibility: visible;
		opacity: 1;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 1.75rem;
	}

	.room {
		position: absolute;
		inset: 12% 3% 8% 42%;
		cursor: pointer;
	}

	.loading {
		position: absolute;
		bottom: 1.5rem;
		left: clamp(1.5rem, 5vw, 5rem);
		margin: 0;
		font-size: 1rem;
		text-shadow: 0 1px 8px rgb(12 34 70 / 0.8);
	}

	/* The words fade before the camera carries them over the desk */
	@supports (animation-timeline: scroll()) {
		.words {
			animation: leave linear both;
			animation-timeline: scroll();
			animation-range: 8vh 40vh;
		}
		@keyframes leave {
			to {
				opacity: 0;
			}
		}
	}

	@media (max-width: 767px) {
		.hero {
			align-items: flex-end;
			padding-bottom: 2.25rem;
		}
		.words {
			width: 100%;
		}
		p {
			margin-top: 0.75rem;
		}
		.actions {
			margin-top: 1.25rem;
		}
		.room {
			inset: 12% 0 46%;
		}
		.loading {
			bottom: 0.75rem;
		}
	}
</style>
