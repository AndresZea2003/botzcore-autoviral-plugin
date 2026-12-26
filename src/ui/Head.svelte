<script lang="ts">
	import type { Snippet } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { groups } from './ways';
	import { shell } from './shell.svelte';
	import { at, page } from '../shell/route.svelte';

	// La cabecera de una pantalla: su nombre, lo que hay que saber de ella y, a su derecha, lo que se hace. En el teléfono, además, el paso a
	// las otras pantallas de su grupo, que en la pantalla grande están en el lateral.
	let { title, group, children, said }: { title: string; group?: string; children?: Snippet; said?: Snippet } = $props();
	/** Deja a la vista el nombre de donde se está. Más de una vez: al cambiar de pantalla botzcore mueve la página de sitio, y lo recién puesto se pierde. */
	function shown(node: HTMLElement) {
		const nav = node.parentElement!;
		const tries = [0, 120, 350].map((wait) => setTimeout(() => (nav.scrollLeft = node.offsetLeft - (nav.clientWidth - node.offsetWidth) / 2), wait));
		return () => tries.forEach(clearTimeout);
	}
	const ways = $derived(shell.phone.current ? groups(desk).find((one) => one.name === group)?.ways : undefined);
</script>

<header class="head">
	{#if ways}
		<nav aria-label={group}>
			{#each ways as way (way.href)}
				<a class="chip" href={at(way.href)} aria-current={page.url.pathname === way.href ? 'page' : undefined} {@attach (node) => (page.url.pathname === way.href ? shown(node) : undefined)}>{way.name}{#if way.badge && way.many}<span class="figures">{way.many}</span>{/if}</a>
			{/each}
		</nav>
	{/if}
	<div class="title">
		<h1 class="page-title">{title}</h1>
		{#if said}<p class="quiet">{@render said()}</p>{/if}
	</div>
	{#if children}<div class="does">{@render children()}</div>{/if}
</header>

<style>
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
		margin-bottom: 1.25rem;
	}
	.title {
		flex: 1;
		min-width: min(100%, 16rem);

		& p {
			margin-top: 0.25rem;
		}
	}
	.does {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	nav {
		display: flex;
		flex: 1 1 100%;
		gap: 0.5rem;
		margin-inline: -1rem;
		padding-inline: 1rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	@media (width < 48rem) {
		.head {
			margin-bottom: 1rem;
		}
	}
</style>
