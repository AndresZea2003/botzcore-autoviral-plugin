<script lang="ts">
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clapperboard from '@lucide/svelte/icons/clapperboard';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import { desk } from '../desk/desk.svelte';
	import { errands } from '../desk/errands.svelte';
	import Face from './Face.svelte';
	import { lens } from './lens';
	import { at as to, page } from '../shell/route.svelte';

	// En el teléfono, los grupos al alcance del pulgar: una barra que flota abajo. Dentro de cada uno, sus pantallas van arriba (Head.svelte); lo
	// demás (la marca, las automatizaciones, los bots, los ajustes) está en la última, la del canal.
	const tabs = $derived([
		{ href: '/', name: 'Hoy', icon: CircleCheck, many: desk.soon.length + desk.overdue.length + desk.data.proposals.length + (errands.asked ? 1 : 0), ways: ['/'] },
		{ href: '/tablero', name: 'Crear', icon: Clapperboard, many: 0, ways: ['/tablero', '/ideas', '/estudio'] },
		{ href: '/calendario', name: 'Publicar', icon: CalendarDays, many: desk.waiting.length, ways: ['/calendario', '/comentarios', '/resultados'] },
		{ href: '/equipo', name: 'Equipo', icon: Team, many: desk.rooms.filter((one) => one.unread).length, ways: ['/equipo'] },
		{ href: '/canal', name: 'Canal', icon: undefined, many: 0, ways: [] as string[] }
	]);
	const at = $derived.by(() => {
		const found = tabs.findIndex((one) => one.ways.includes(page.url.pathname));
		return found < 0 ? 4 : found;
	});

	// La seña es una gota: el lado hacia el que va llega antes, y se estira hasta que la alcanza el otro.
	let was = 0;
	let back = $state(false);
	$effect.pre(() => {
		if (at !== was) back = at < was;
		was = at;
	});
</script>

<nav class="tab-bar" aria-label="Secciones" style:--at={at} {@attach lens}>
	<span class={['drop', { back }]} aria-hidden="true"></span>
	{#each tabs as { href, name, icon: Icon, many }, index (href)}
		<a href={to(href)} class={{ current: index === at }} aria-current={index === at ? 'page' : undefined}>
			<span class="sign">
				{#if Icon}<Icon size={23} strokeWidth={1.75} />{:else}<Face who="canal" name={desk.name} size={25} />{/if}
				{#if many}<span class="many figures">{many}</span>{/if}
			</span>
			<span class="name">{name}</span>
		</a>
	{/each}
</nav>

<style>
	nav {
		--inset: 0.25rem;
		position: fixed;
		right: max(0.75rem, env(safe-area-inset-right));
		bottom: max(0.75rem, env(safe-area-inset-bottom));
		left: max(0.75rem, env(safe-area-inset-left));
		z-index: 20;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		max-width: 30rem;
		margin-inline: auto;
		padding: var(--inset);
		border-radius: 999px;
	}
	/* La que se ve, señalada. */
	.drop {
		--each: calc((100% - 2 * var(--inset)) / 5);
		position: absolute;
		top: var(--inset);
		bottom: var(--inset);
		left: calc(var(--inset) + var(--at) * var(--each));
		right: calc(var(--inset) + (4 - var(--at)) * var(--each));
		border-radius: 999px;
		background-color: var(--tab-current, color-mix(in oklab, var(--color-ink) 12%, transparent));
		box-shadow: var(--drop-rim, none);
		transition:
			left 520ms var(--ease-fluid),
			right 260ms var(--ease-fluid);

		&.back {
			transition:
				left 260ms var(--ease-fluid),
				right 520ms var(--ease-fluid);
		}
	}
	a {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 0.125rem;
		height: 3.375rem;
		border-radius: 999px;
		color: var(--color-muted);
		font-size: 0.6875rem;
		font-weight: 500;
		line-height: 0.875rem;
		transition: color 180ms var(--ease-fluid);

		&.current {
			color: var(--on-tab, var(--color-ink));
			font-weight: 600;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
		&:active .sign {
			transform: scale(0.9);
		}
	}
	.sign {
		position: relative;
		display: grid;
		place-items: center;
		height: 1.5625rem;
		transition: transform 180ms var(--ease-fluid);
	}
	.many {
		position: absolute;
		top: -0.25rem;
		left: calc(100% - 0.5rem);
		display: grid;
		place-items: center;
		min-width: 1.125rem;
		height: 1.125rem;
		padding-inline: 0.25rem;
		border-radius: 999px;
		background-color: var(--accent);
		color: var(--on-accent);
		font-size: 0.6875rem;
		font-weight: 700;
	}
	@media (prefers-reduced-motion: reduce) {
		.drop {
			transition: none;
		}
	}
</style>
