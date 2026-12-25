<script lang="ts">
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import { desk } from '../desk/desk.svelte';
	import type { About } from '../desk/types';
	import Cover from './Cover.svelte';
	import Face from './Face.svelte';
	import { at } from '../shell/route.svelte';

	// Aquello de lo que se le habla al equipo: una pieza, un comentario, una idea o algo publicado. Lleva a ello, si sigue estando.
	let { about, still = false }: { about: About; /** Solo para verlo, sin llevar a ningún sitio. */ still?: boolean } = $props();
	const names = { pieza: 'Pieza', comentario: 'Comentario', idea: 'Idea', salida: 'Publicada' };
	const piece = $derived(about.kind === 'pieza' || about.kind === 'salida' ? desk.piece(about.id) : undefined);
	const comment = $derived(about.kind === 'comentario' ? desk.comment(about.id) : undefined);
	const to = $derived(still ? undefined : piece ? (piece.out ? `/resultados?salida=${piece.id}` : `/estudio?pieza=${piece.id}`) : comment ? `/comentarios?con=${comment.id}` : about.kind === 'idea' && desk.idea(about.id) ? '/ideas' : undefined);
	const href = $derived(to && at(to));
</script>

<svelte:element this={href ? 'a' : 'div'} {href} class="about">
	{#if piece}<span class="cover"><Cover cover={piece.cover} /></span>
	{:else if comment}<Face who="alguien" name={comment.who} size={32} />
	{:else}<span class="sign"><Lightbulb size={18} strokeWidth={1.75} /></span>{/if}
	<span class="lines-of">
		<span class="kind">{names[about.kind]}</span>
		<strong class="clamp2">{about.title}</strong>
		{#each about.said as one, nth (nth)}<span class="clamp2 said">{one}</span>{/each}
	</span>
</svelte:element>

<style>
	.about {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		min-width: min(16rem, 100%);
		padding: 0.625rem 0.75rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		color: inherit;
		font-size: 0.875rem;
		text-align: left;
	}
	a.about {
		margin-block: 0.25rem 0.375rem;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 11%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 1px;
		}
	}
	.cover {
		flex: none;
		width: 2.75rem;
		border-radius: var(--round-xs);
		overflow: hidden;
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: 2rem;
		height: 2rem;
	}
	.kind {
		opacity: 0.75;
		font-size: 0.75rem;
		line-height: 1rem;
	}
	.said {
		overflow-wrap: anywhere;
	}
</style>
