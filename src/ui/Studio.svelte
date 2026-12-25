<script lang="ts">
	import { Button, Segments, Select } from '@botzcore/ui';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { moment } from '../desk/said';
	import { stages, type Net, type Piece, type Stage } from '../desk/types';
	import AskBar from './AskBar.svelte';
	import CoverEdit from './CoverEdit.svelte';
	import NetMark from './NetMark.svelte';
	import Options from './Options.svelte';
	import PhoneView from './PhoneView.svelte';
	import Scripting from './Scripting.svelte';
	import Texts from './Texts.svelte';
	import { lens } from './lens';
	import { shell } from './shell.svelte';
	import { at, goto } from '../shell/route.svelte';

	// Una pieza en el estudio: su guion, lo que se lee en cada red y su portada; al lado, cómo se verá, y abajo, el bot que ayuda.
	let { piece }: { piece: Piece } = $props();
	const phone = $derived(shell.phone.current);
	let width = $state(0);
	const beside = $derived(width >= 960);
	type Tab = 'guion' | 'textos' | 'portada' | 'vista';
	let tab = $state<Tab>('guion');
	const shown = $derived(beside && tab === 'vista' ? 'guion' : tab);
	const tabs = $derived([{ value: 'guion' as Tab, label: 'Guion' }, { value: 'textos' as Tab, label: 'Textos' }, { value: 'portada' as Tab, label: 'Portada' }, ...(beside ? [] : [{ value: 'vista' as Tab, label: 'Vista' }])]);
	let net = $state<Net>(untrack(() => piece.versions[0]?.net ?? 'TikTok'));
	const seen = $derived(piece.versions.some((one) => one.net === net) ? net : (piece.versions[0]?.net ?? net));
	const coming = $derived(desk.comingOf(piece.id));
	function act(value: string) {
		if (value === 'equipo') shell.consult = desk.aboutOf('pieza', piece.id);
		if (value === 'fuera') void goto('/tablero').then(() => desk.remove(piece.id));
	}
	const options = [[{ value: 'equipo', label: 'Comentar con un bot', icon: Team }], [{ value: 'fuera', label: 'Eliminar la pieza', icon: Trash, danger: true }]];
</script>

{#snippet preview()}
	<div class="view">
		<div class="switch" role="group" aria-label="En qué red se ve">
			{#each piece.versions as one (one.net)}<button type="button" class="tool" aria-pressed={one.net === seen} aria-label="Ver en {one.net}" title={one.net} onclick={() => (net = one.net)}><NetMark net={one.net} size={22} /></button>{/each}
		</div>
		<PhoneView {piece} net={seen} />
	</div>
{/snippet}

<div class="studio" bind:clientWidth={width}>
	<header>
		<a {@attach phone ? lens : undefined} class={phone ? 'round' : 'tool'} href={at('/tablero')} aria-label="Volver" title="Volver" onclick={(event) => shell.back(event)}><ChevronLeft size={phone ? 24 : 18} strokeWidth={1.75} /></a>
		<input class="title page-title" aria-label="Título de la pieza" bind:value={piece.title} maxlength="120" autocomplete="off" />
		<div class="does">
			<span class="stage"><Select value={piece.stage} options={stages.map(({ value, label }) => ({ value, label }))} label="Etapa" onchange={(to) => desk.move(piece.id, to as Stage)} /></span>
			<Button look="primary" icon={CalendarPlus} label={coming.length ? moment(coming[0].at) : 'Programar'} title={coming.length ? 'Cambiar cuándo sale' : undefined} onclick={() => (shell.plan = { piece: piece.id })} />
			<Options label="Opciones de la pieza" groups={options} onact={act}>{#snippet trigger()}<EllipsisVertical size={17} strokeWidth={1.75} />{/snippet}</Options>
		</div>
	</header>
	<div class="work">
		<div class="sheet window">
			<div class="tabs"><Segments bind:value={() => shown as Tab, (to) => (tab = to)} options={tabs} label="Qué se edita" /></div>
			<div class="scroll body">
				{#if shown === 'guion'}<Scripting {piece} />{:else if shown === 'textos'}<Texts {piece} bind:net />{:else if shown === 'portada'}<CoverEdit {piece} />{:else}{@render preview()}{/if}
			</div>
			{#if shown !== 'vista'}<AskBar {piece} tab={shown} />{/if}
		</div>
		{#if beside}<aside aria-label="Cómo se verá">{@render preview()}</aside>{/if}
	</div>
</div>

<style>
	.studio {
		display: flex;
		flex-direction: column;
		height: 100%;
		padding: 0.75rem 1rem 0.75rem;
	}
	header {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		padding: 0.25rem 0 0.75rem;
	}
	.title {
		flex: 1;
		min-width: 0;
		padding: 0.25rem 0.5rem;
		border-radius: var(--round-sm);
		background: none;
		text-overflow: ellipsis;
		outline: none;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
			box-shadow: inset 0 0 0 1px var(--color-line-strong);
		}
	}
	.does {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
	}
	.work {
		display: grid;
		flex: 1;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 1.25rem;
		min-height: 0;
	}
	.window {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		container: estudio / inline-size;
	}
	.tabs {
		flex: none;
		padding: 0.875rem 1.25rem 0.5rem;
	}
	.body {
		flex: 1;
		height: auto;
		min-height: 0;
		padding: 0.75rem 1.5rem 1.5rem;
	}
	aside {
		display: grid;
		align-content: center;
		width: min(19rem, (100dvh - 15rem) * 0.5625 + 2rem);
		padding-inline: 1rem;
	}
	.view {
		width: 100%;
		max-width: 19rem;
		margin-inline: auto;
	}
	.switch {
		display: flex;
		justify-content: center;
		gap: 0.25rem;
		min-height: 2.25rem;
		margin-bottom: 0.875rem;

		& .tool {
			width: 2.25rem;
			height: 2.25rem;
			opacity: 0.5;
			transition: opacity 180ms var(--ease-fluid);

			&:hover {
				opacity: 0.8;
			}
			&[aria-pressed='true'] {
				background-color: color-mix(in oklab, var(--color-ink) 10%, transparent);
				opacity: 1;
			}
		}
	}
	@media (width < 48rem) {
		.studio {
			padding: calc(var(--under) + 0.625rem) 0 0;
		}
		header {
			flex-wrap: wrap;
			padding: 0 0.75rem 0.5rem;
		}
		.title {
			height: 2.75rem;
			font-size: 1.375rem !important;
			line-height: 2rem !important;
		}
		.does {
			flex: 1 1 100%;

			& > :global(.settings-button) {
				flex: 1;
				justify-content: center;
			}
		}
		.stage {
			flex: 1;

			& :global(*) {
				max-width: none;
			}
			& :global(button) {
				width: 100%;
			}
		}
		.work {
			gap: 0;
			grid-template-columns: minmax(0, 1fr);
		}
		.window {
			border-radius: 1.25rem 1.25rem 0 0;
		}
		.tabs {
			padding: 0.75rem 1rem 0.25rem;

			& > :global(*) {
				width: 100%;
			}
		}
		.body {
			padding: 0.75rem 1.125rem 1.25rem;
		}
	}
</style>
