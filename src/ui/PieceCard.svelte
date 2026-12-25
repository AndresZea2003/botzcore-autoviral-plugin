<script lang="ts">
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { desk } from '../desk/desk.svelte';
	import { daysTo, due, moment } from '../desk/said';
	import { stages, type Piece, type Stage } from '../desk/types';
		import Face from './Face.svelte';
	import NetMark from './NetMark.svelte';
	import Options, { type Option } from './Options.svelte';
	import { shell } from './shell.svelte';
	import Thumb from './Thumb.svelte';
	import { at } from '../shell/route.svelte';

	// Una pieza en el tablero: su portada, quién la lleva, dónde saldrá y lo que le falta.
	let { piece, lifted = false, onlift, ondrop }: { piece: Piece; lifted?: boolean; onlift?: () => void; ondrop?: () => void } = $props();
	const coming = $derived(desk.comingOf(piece.id));
	const shots = $derived(piece.script.filter((one) => one.shot).length);
	const state = $derived(
		coming.length ? moment(Math.min(...coming.map((one) => one.at)))
		: piece.stage === 'lista' ? 'Sin fecha'
		: piece.stage === 'grabacion' ? `${shots} de ${piece.script.length} tomas` : ''
	);
	const groups = $derived<Option[][]>([
		[{ value: 'programar', label: coming.length ? 'Cambiar cuándo sale' : 'Programar', icon: CalendarPlus }, { value: 'equipo', label: 'Comentar con un bot', icon: Team }],
		stages.filter((one) => one.value !== piece.stage).map((one) => ({ value: one.value, label: `Pasar a ${one.label}`, icon: ArrowRight })),
		[{ value: 'fuera', label: 'Eliminar', icon: Trash, danger: true }]
	]);
	function act(value: string) {
		if (value === 'programar') shell.plan = { piece: piece.id };
		else if (value === 'equipo') shell.consult = desk.aboutOf('pieza', piece.id);
		else if (value === 'fuera') desk.remove(piece.id);
		else desk.move(piece.id, value as Stage);
	}
</script>

<article class={['sheet', { lifted }]} draggable={!shell.phone.current} ondragstart={(event) => { event.dataTransfer?.setData('text/plain', piece.id); onlift?.(); }} ondragend={() => ondrop?.()}>
	<a href={at(`/estudio?pieza=${piece.id}`)} draggable="false">
		<span class="cover"><Thumb {piece} small /></span>
		<span class="what">
			<strong class="clamp3">{piece.title}</strong>
			{#if state}<span class="quiet cut">{state}</span>{/if}
		</span>
	</a>
	<footer>
		<Face who={piece.owner} size={20} />
		<span class="marks">{#each piece.versions as one (one.net)}<NetMark net={one.net} size={16} />{/each}</span>
		{#if piece.due && !coming.length}<span class={['quiet figures when', { late: daysTo(piece.due) < 0 }]}>{due(piece.due)}</span>{/if}
		<Options label="Opciones de «{piece.title}»" {groups} onact={act}>{#snippet trigger()}<EllipsisVertical size={15} strokeWidth={1.75} />{/snippet}</Options>
	</footer>
</article>

<style>
	article {
		transition:
			opacity 180ms var(--ease-fluid),
			box-shadow 180ms var(--ease-fluid);

		&.lifted {
			opacity: 0.4;
		}
		&[draggable='true'] {
			cursor: grab;
		}
	}
	a {
		display: flex;
		gap: 0.75rem;
		padding: 0.625rem 0.75rem 0.375rem 0.625rem;
		border-radius: var(--radius) var(--radius) 0 0;
		outline-offset: -2px;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
		&:hover strong {
			text-decoration: underline;
			text-decoration-color: var(--color-line-strong);
			text-underline-offset: 0.2em;
		}
	}
	.cover {
		flex: none;
		align-self: flex-start;
		width: 4rem;
		overflow: hidden;
		border-radius: var(--round-sm);
	}
	.what {
		display: grid;
		align-content: start;
		gap: 0.1875rem;
		min-width: 0;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 600;
		line-height: 1.1875rem;
	}
	.clamp3 {
		display: -webkit-box;
		overflow: hidden;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
	}
	.quiet {
		font-size: 0.75rem;
		line-height: 1rem;
	}
	footer {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0 0.25rem 0.25rem 0.75rem;

		& > :global(:last-child) {
			margin-left: auto;
		}
	}
	@media (width < 48rem) {
		.cover {
			width: 5rem;
		}
		strong {
			font-size: 1.0625rem;
			line-height: 1.375rem;
		}
		.quiet {
			font-size: 0.875rem;
			line-height: 1.25rem;
		}
		a {
			gap: 0.875rem;
			padding: 0.875rem 0.875rem 0.375rem;
		}
		footer {
			padding: 0 0.375rem 0.375rem 0.875rem;
		}
	}
</style>
