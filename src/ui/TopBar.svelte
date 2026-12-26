<script lang="ts">
	import Bot from '@lucide/svelte/icons/bot';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Clapperboard from '@lucide/svelte/icons/clapperboard';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import MessageSquarePlus from '@lucide/svelte/icons/message-square-plus';
	import Users from '@lucide/svelte/icons/users';
	import Workflow from '@lucide/svelte/icons/workflow';
	import { agenda } from '../desk/agenda.svelte';
	import { desk } from '../desk/desk.svelte';
	import { lens } from './lens';
	import Options, { type Option } from './Options.svelte';
	import PlaceMenu from './PlaceMenu.svelte';
	import { shell } from './shell.svelte';
	import { at, goto, page } from '../shell/route.svelte';

	// En el teléfono, lo de arriba: el proyecto, o volver al canal desde lo que cuelga de su pantalla, y buscar y crear. Flota, y lo
	// que se desliza pasa por debajo.
	const path = $derived(page.url.pathname);
	const under = $derived(['/marca', '/automatizaciones', '/bots'].includes(path));
	/** Lo de la pantalla en que se está va primero. */
	const near = $derived(({ '/ideas': ['idea', 'pieza'], '/calendario': ['programar'], '/automatizaciones': ['tarea', 'automatizacion'], '/bots': ['bot'], '/equipo': ['grupo', 'bot'], '/comentarios': ['comentario'] } as Record<string, string[]>)[path] ?? ['pieza', 'idea']);
	const makes = $derived.by<Option[][]>(() => {
		const bots = desk.bots.length;
		const all: Option[] = [
			{ value: 'pieza', label: 'Nueva pieza', icon: Clapperboard },
			{ value: 'idea', label: 'Nueva idea', icon: Lightbulb },
			{ value: 'programar', label: 'Programar una publicación', icon: CalendarPlus },
			{ value: 'comentario', label: 'Traer un comentario', icon: MessageSquarePlus },
			...(bots && agenda.works ? [{ value: 'tarea', label: 'Tarea para un bot', icon: CalendarClock }] : []),
			...(bots ? [{ value: 'automatizacion', label: 'Nueva automatización', icon: Workflow }] : []),
			{ value: 'bot', label: 'Nuevo bot', icon: Bot },
			...(bots > 1 ? [{ value: 'grupo', label: 'Nuevo grupo', icon: Users }] : [])
		];
		return [near.flatMap((one) => all.find((other) => other.value === one) ?? []), all.filter((one) => !near.includes(one.value))].filter((one) => one.length);
	});
	function make(what: string) {
		if (what === 'pieza') shell.piece = {};
		else if (what === 'idea') shell.idea = {};
		else if (what === 'programar') shell.plan = {};
		else if (what === 'tarea') shell.job = {};
		else if (what === 'automatizacion') shell.recipe = {};
		else if (what === 'comentario') shell.pasting = true;
		else if (what === 'grupo') void goto('/equipo').then(() => (shell.making = 'grupo'));
		else shell.making = 'bot';
	}
</script>

<div class="top-bar">
	{#if under}
		<a class="round" {@attach lens} href={at('/canal')} aria-label="Volver al canal" onclick={(event) => shell.back(event)}><ChevronLeft size={24} strokeWidth={1.75} /></a>
	{:else}<PlaceMenu look="chip" />{/if}
	<span class="gap"></span>
	<button type="button" class="round" {@attach lens} aria-label="Buscar" onclick={() => (shell.searching = true)}><Search size={21} strokeWidth={1.75} /></button>
	<Options class="round make" label="Crear" groups={makes} onact={make}>{#snippet trigger()}<Plus size={24} strokeWidth={2} />{/snippet}</Options>
</div>

<style>
	.top-bar {
		position: fixed;
		inset: 0 0 auto;
		z-index: 19;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: calc(var(--under) + 0.625rem) 1rem 0.875rem;
		pointer-events: none;

		/* Lo que pasa por debajo se desvanece en el papel, sin una raya que lo corte. */
		&::before {
			content: '';
			position: absolute;
			inset: 0;
			z-index: -1;
			background: linear-gradient(var(--paper), color-mix(in oklab, var(--paper) 60%, transparent) 55%, transparent);
		}
		& > :global(*) {
			pointer-events: auto;
		}
	}
	.gap {
		flex: 1;
		pointer-events: none;
	}
</style>
