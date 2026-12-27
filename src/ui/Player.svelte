<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import { playerOf, tubeOf, tubeShots } from '../desk/figures';
	import type { Piece, Post } from '../desk/types';
	import Cover from './Cover.svelte';

	// Lo publicado, para verlo aquí mismo: su miniatura y, al tocarla, el reproductor de su red. Hasta entonces no se le pide nada a la red.
	let { piece, post }: { piece: Piece; post: Post } = $props();
	const player = $derived(playerOf(post));
	let on = $state(false);
	/** Un video largo de YouTube es horizontal. De los verticales, YouTube tiene una imagen vertical. */
	let wide = $state(false);
	$effect(() => {
		const id = post.net === 'YouTube' && post.link ? tubeOf(post.link) : undefined;
		wide = false;
		if (!id) return;
		const one = new Image();
		one.onload = () => (wide = one.naturalWidth > one.naturalHeight);
		one.onerror = () => (wide = true);
		one.src = tubeShots(id)[0];
		return () => (one.onload = one.onerror = null);
	});
</script>

{#if player}
	<div class={['player', { on, wide, page: on && player.page }]}>
		{#if on}
			{#key player.src}<iframe src={player.src} title="{piece.title}, en {post.net}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>{/key}
		{:else}
			<button type="button" aria-label="Reproducir en {post.net}" onclick={() => (on = true)}><Cover cover={piece.cover} tall={!wide} /><span class="go"><Play size={26} fill="currentColor" strokeWidth={0} /></span></button>
		{/if}
	</div>
{/if}

<style>
	.player {
		position: relative;
		width: min(100%, 11.5rem);
		aspect-ratio: 9 / 16;
		margin: 0 auto 1.125rem;
		overflow: hidden;
		border-radius: var(--radius);
		background-color: #000000;

		&.wide {
			width: 100%;
			aspect-ratio: 16 / 9;
		}
		&.on:not(.wide) {
			width: min(100%, 18rem, (100dvh - 14rem) * 0.5625);
		}
		/* Instagram da la publicación entera, con su cabecera: necesita su ancho. */
		&.page {
			width: 100% !important;
			aspect-ratio: auto;
			height: min(38rem, 100dvh - 12rem);
			background-color: #ffffff;
		}
	}
	iframe {
		display: block;
		width: 100%;
		height: 100%;
		border: 0;
	}
	button {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		cursor: pointer;

		& > :global(svg.cover) {
			position: absolute;
			inset: 0;
			height: 100%;
		}
		&:focus-visible {
			outline: 2px solid #ffffff;
			outline-offset: -4px;
		}
		&:hover .go {
			scale: 1.06;
		}
		&:active .go {
			scale: 0.95;
		}
	}
	.go {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		/* El triángulo pesa hacia la izquierda: así se ve en el centro. */
		padding-left: 0.1875rem;
		border-radius: 50%;
		background-color: rgb(0 0 0 / 0.66);
		color: #ffffff;
		transition: scale 180ms var(--ease-fluid);
	}
	@media (prefers-reduced-motion: reduce) {
		.go {
			transition: none;
		}
	}
</style>
