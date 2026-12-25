<script lang="ts">
	import Settings from '@lucide/svelte/icons/settings';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import { desk } from '../desk/desk.svelte';
	import { given } from '../shell/given.svelte';
	import PlaceMenu from './PlaceMenu.svelte';
	import { shell } from './shell.svelte';
	import { groups } from './ways';
	import { at as to, page } from '../shell/route.svelte';

	// El lateral, hecho como el de los bots de botzcore: abierto, cada pantalla con su nombre; cerrado, donde hay sitio,
	// solo sus iconos. Donde no cabe al lado, abierto va por encima de la pantalla.
	const areas = $derived(groups(desk));
	const over = $derived(!shell.roomy.current);
	const leave = () => over && (shell.dock = false);
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && over && (shell.dock = false)} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if over}<div class="scrim" class:open={shell.dock} onclick={leave}></div>{/if}

<aside id="lateral" class="dock" class:open={shell.dock} class:over={over && shell.dock} aria-label={given.name}>
	<div class="head">
		<h2 inert={!shell.dock}>{given.name}</h2>
		<span class="does" inert={!shell.dock}>
			<button type="button" class="tool" aria-label="Buscar" title="Buscar (Ctrl K)" aria-keyshortcuts="Control+K" onclick={() => (leave(), (shell.searching = true))}><Search size={16} strokeWidth={1.75} /></button>
			<button type="button" class="tool" aria-label="Nueva pieza" title="Nueva pieza" onclick={() => (leave(), (shell.piece = {}))}><Plus size={17} strokeWidth={1.75} /></button>
		</span>
		<button type="button" class="tool" aria-label={shell.dock ? 'Cerrar el lateral' : 'Abrir el lateral'} title={shell.dock ? 'Cerrar el lateral' : 'Abrir el lateral'} aria-expanded={shell.dock} aria-controls="lateral" onclick={() => (shell.dock = !shell.dock)}><PanelLeft size={16} strokeWidth={1.75} /></button>
	</div>
	<PlaceMenu look="side" tight={!shell.dock} onpick={leave} />
	<nav aria-label="Secciones">
		{#each areas as area (area.name)}
			<div class="area" role="group" aria-label={area.name || undefined}>
				{#if area.name}<p class="quiet" aria-hidden="true">{area.name}</p>{/if}
				{#each area.ways as { href, name, icon: Icon, many } (href)}
					{@const current = page.url.pathname === href}
					<a href={to(href)} class="way" class:current aria-current={current ? 'page' : undefined} title={shell.dock ? undefined : name} onclick={leave}>
						<span class="sign"><Icon size={17} strokeWidth={1.75} /></span>
						<span class="name">{name}</span>
						<span class="many figures">{many || ''}</span>
					</a>
				{/each}
			</div>
		{/each}
	</nav>
	<div class="last">
		<button type="button" class="way" title={shell.dock ? undefined : 'Configuración'} onclick={() => (leave(), (shell.settings = 'cuenta'))}>
			<span class="sign"><Settings size={17} strokeWidth={1.75} /></span>
			<span class="name">Configuración</span>
		</button>
	</div>
</aside>

<style>
	.dock {
		--inset: 0.375rem;
		--tool: 2.25rem;
		position: fixed;
		top: calc(var(--under) + 0.75rem - var(--inset));
		left: max(0.375rem, env(safe-area-inset-left));
		z-index: 22;
		max-height: calc(100dvh - var(--under) - 1.5rem);
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		width: calc(var(--tool) + 2 * var(--inset));
		padding: var(--inset);
		overflow: hidden;
		border-radius: var(--radius);
		transition:
			width 320ms var(--ease-fluid),
			background-color 240ms var(--ease-fluid),
			box-shadow 240ms var(--ease-fluid),
			opacity 180ms var(--ease-fluid),
			translate 220ms var(--ease-fluid);

		&.open {
			width: var(--dock);
			background-color: var(--surface);
			box-shadow:
				inset 0 0 0 1px var(--color-line),
				inset 0 1px 0 var(--sheen),
				0 1px 2px rgb(0 0 0 / 0.04),
				0 8px 24px -16px rgb(0 0 0 / 0.25);
		}
		&.over {
			width: var(--dock);
			background-color: var(--color-card);
			box-shadow:
				inset 0 0 0 1px var(--color-line-strong),
				0 24px 56px -24px rgb(0 0 0 / 0.5);
		}
	}

	/* El nombre y lo que se hace desde cualquier sitio; cerrado, solo el botón de abrirlo. */
	.head {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: flex-end;
		height: var(--tool);
		padding-right: 0.125rem;

		& h2 {
			flex: 1;
			padding-left: 0.5rem;
			font-size: 1rem;
			font-weight: 700;
			letter-spacing: -0.015em;
		}
		& .does {
			display: flex;
		}
		& :is(h2, .does) {
			transition: opacity 200ms var(--ease-fluid);
		}
		& :is(h2, .does)[inert] {
			position: absolute;
			opacity: 0;
		}
	}

	nav {
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none;
	}
	/* Cada área, con su nombre; con el lateral cerrado, una raya. */
	.area {
		display: grid;
		gap: 0.125rem;

		& p {
			position: relative;
			height: 1.75rem;
			padding: 0.625rem 0.5rem 0;
			overflow: hidden;
			font-size: 0.75rem;
			line-height: 1rem;
			white-space: nowrap;
			transition:
				height 320ms var(--ease-fluid),
				color 200ms var(--ease-fluid);
		}
	}
	.dock:not(.open, .over) .area p {
		height: 0.5625rem;
		color: transparent;

		&::after {
			content: '';
			position: absolute;
			inset: 0.25rem 0.5rem auto;
			height: 1px;
			background-color: var(--color-line);
		}
	}

	.way {
		display: flex;
		width: 100%;
		text-align: left;
		cursor: pointer;
		align-items: center;
		height: var(--tool);
		border-radius: max(var(--round-sm), calc(var(--radius) - var(--inset)));
		color: var(--color-muted);
		font-size: 0.875rem;
		font-weight: 500;
		outline-offset: -2px;
		transition:
			color 180ms var(--ease-fluid),
			background-color 180ms var(--ease-fluid),
			transform 180ms var(--ease-fluid);

		@media (hover: hover) {
			&:not(.current):hover {
				background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
				color: var(--color-ink);
			}
		}
		&:active {
			transform: scale(0.97);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
		&.current {
			background-color: var(--color-line);
			color: var(--color-ink);
		}
	}
	.sign {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--tool);
		height: var(--tool);
	}
	.name {
		flex: 1;
	}
	.many {
		padding-right: 0.625rem;
		color: var(--color-muted);
		font-size: 0.75rem;
	}
	.name,
	.many {
		white-space: nowrap;
		transition: opacity 200ms var(--ease-fluid);
	}
	.dock:not(.open, .over) :is(.name, .many) {
		opacity: 0;
	}

	/* El proyecto, encima de sus pantallas: del mismo alto que ellas, con el borde de lo que se abre. */
	.dock :global(.place-side) {
		display: flex;
		flex: none;
		align-items: center;
		width: 100%;
		height: var(--tool);
		margin-block: 0.125rem 0.375rem;
		padding-right: 0.625rem;
		overflow: hidden;
		border-radius: max(var(--round-sm), calc(var(--radius) - var(--inset)));
		box-shadow: inset 0 0 0 1px var(--color-line-strong);
		color: var(--color-ink);
		font-size: 0.875rem;
		font-weight: 600;
		text-align: left;
		cursor: pointer;
		outline-offset: -2px;
		transition:
			background-color 180ms var(--ease-fluid),
			box-shadow 180ms var(--ease-fluid);
	}
	.dock :global(.place-side:is(:hover, [data-state='open'])) {
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
	}
	.dock :global(.place-side:focus-visible) {
		outline: 2px solid var(--color-ink);
	}
	.dock :global(.place-side .place-sign) {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--tool);
		height: var(--tool);
	}
	.dock :global(.place-side .cut) {
		flex: 1;
	}
	.dock :global(.place-side > svg) {
		flex: none;
		opacity: 0.6;
	}
	.dock :global(.place-side.tight) {
		padding-right: 0;
		box-shadow: none;
	}
	.dock :global(.place-side.tight :is(.cut, .place-sign + .cut + svg)) {
		opacity: 0;
	}

	.last {
		margin-top: 0.25rem;
		padding-top: 0.25rem;
		border-top: 1px solid var(--color-line);
	}

	.scrim {
		position: fixed;
		inset: var(--under) 0 0;
		z-index: 21;
		background-color: var(--scrim);
		opacity: 0;
		pointer-events: none;
		transition: opacity 200ms var(--ease-fluid);

		&.open {
			opacity: 0.7;
			pointer-events: auto;
		}
	}
</style>
