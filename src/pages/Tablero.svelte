<script lang="ts">
	import { Blank, Button, Segments } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Plus from '@lucide/svelte/icons/plus';
	import { flip } from 'svelte/animate';
	import Lone from '../ui/Lone.svelte';
	import { desk } from '../desk/desk.svelte';
	import { stages, type Stage } from '../desk/types';
	import Head from '../ui/Head.svelte';
	import PieceCard from '../ui/PieceCard.svelte';
	import { near } from '../ui/near';
	import { shell } from '../ui/shell.svelte';
	import { at } from '../shell/route.svelte';

	// Lo que se está haciendo, de la idea a estar listo. Se arrastra de una etapa a otra; con el teclado o en el teléfono, desde el menú de
	// cada una.
	let whose = $state('todas');
	const owners = $derived([{ value: 'todas', label: 'Todas' }, { value: 'yo', label: 'Tuyas' }, ...desk.bots.filter((bot) => desk.making.some((one) => one.owner === bot.id)).map(({ id, name }) => ({ value: id, label: name }))]);
	const lanes = $derived(stages.map((stage) => ({ ...stage, pieces: desk.making.filter((one) => one.stage === stage.value && (whose === 'todas' || one.owner === whose)).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || b.since - a.since) })));

	/** Cuántas se pintan de cada etapa: las demás, al acercarse a ellas. */
	const seen = $state<Partial<Record<Stage, number>>>({});
	const batch = 7;

	// En el teléfono se ve una etapa cada vez: se pasa de una a otra deslizando, o por su nombre.
	let board = $state<HTMLElement>();
	let chips = $state<HTMLElement>();
	let lane = $state(0);
	const go = (index: number) => board?.scrollTo({ left: index * board.clientWidth, behavior: 'smooth' });
	$effect(() => {
		const chip = chips?.children[lane] as HTMLElement | undefined;
		if (chip) chips?.scrollTo({ left: chip.offsetLeft - (chips.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
	});

	/** En el teléfono solo se ve una etapa: se pintan esa y las de al lado, y lo ya pintado se queda. */
	let drawn = $state<Record<number, true>>({ 0: true });
	$effect(() => {
		const now = lane;
		const wait = setTimeout(() => {
			for (const one of [now - 1, now, now + 1]) drawn[one] = true;
		}, 120);
		return () => clearTimeout(wait);
	});
	const draws = (index: number) => !shell.phone.current || index === lane || !!drawn[index];

	let carried = $state<string>();
	let over = $state<Stage>();
	function drop(event: DragEvent, stage: Stage) {
		event.preventDefault();
		if (carried) desk.move(carried, stage);
		carried = over = undefined;
	}
</script>

<div class="board-page">
	<div class="top">
		<Head title="Tablero" group="Crear">
			{#if owners.length > 2 && !shell.phone.current}<Lone><Segments bind:value={whose} options={owners} label="De quién son" size="small" /></Lone>{/if}
			<span class="by-top"><Button look="primary" size="small" icon={Plus} label="Nueva pieza" onclick={() => (shell.piece = {})} /></span>
		</Head>
	</div>
	{#if !desk.making.length}
		<div class="nothing"><Blank title="El tablero está vacío">Empieza por una pieza, o conviértela desde una idea.{#snippet actions()}<Button look="primary" icon={Plus} label="Nueva pieza" onclick={() => (shell.piece = {})} /><Button look="bordered" label="Ver ideas" href={at('/ideas')} />{/snippet}</Blank></div>
	{:else}
		{#if shell.phone.current}
			<div class="chips" role="group" aria-label="Etapas" bind:this={chips}>
				{#each lanes as one, index (one.value)}
					<button type="button" class="step" aria-pressed={lane === index} onclick={() => go(index)}>{one.label}<span class="figures">{one.pieces.length}</span></button>
				{/each}
			</div>
		{/if}
		<div class="board" bind:this={board} onscroll={({ currentTarget: it }) => (lane = Math.round(it.scrollLeft / it.clientWidth))}>
			{#each lanes as lane, index (lane.value)}
				<section
					class:over={over === lane.value}
					aria-label="{lane.label}: {lane.pieces.length}"
					ondragover={(event) => carried && (event.preventDefault(), (over = lane.value))}
					ondragleave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && over === lane.value && (over = undefined)}
					ondrop={(event) => drop(event, lane.value)}
				>
					<h2 class="part-title"><span class="cut">{lane.label}</span><span class="count figures">{lane.pieces.length}</span></h2>
					<div class="cards">
						{#each (draws(index) ? lane.pieces.slice(0, seen[lane.value] ?? batch) : []) as piece (piece.id)}
							<div animate:flip={eased(280)}><PieceCard {piece} lifted={carried === piece.id} onlift={() => (carried = piece.id)} ondrop={() => (carried = over = undefined)} /></div>
						{:else}
							{#if !lane.pieces.length}<p class="empty">{shell.phone.current || whose !== 'todas' ? 'Nada en esta etapa.' : 'Arrastra aquí una pieza.'}</p>{/if}
						{/each}
						{#if draws(index) && lane.pieces.length > (seen[lane.value] ?? batch)}{#key seen[lane.value]}<div {@attach near(() => (seen[lane.value] = (seen[lane.value] ?? batch) + batch))}></div>{/key}{/if}
						{#if lane.value !== 'lista'}<button type="button" class="more" aria-label="Nueva pieza en {lane.label}" onclick={() => (shell.piece = { stage: lane.value })}><Plus size={16} strokeWidth={1.75} />Añadir</button>{/if}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>

<style>
	.board-page {
		display: flex;
		flex-direction: column;
		height: 100%;
		container-type: inline-size;
	}
	.top {
		flex: none;
		padding: 1.5rem 1.25rem 0;
	}
	.nothing {
		flex: 1;
	}
	.board {
		display: grid;
		flex: 1;
		grid-template-columns: repeat(5, minmax(14rem, 1fr));
		gap: 0.25rem;
		min-height: 0;
		padding: 0 0.875rem 0.375rem;
		overflow-x: auto;
		overscroll-behavior-x: contain;
	}
	section {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
		border-radius: var(--radius);
		scroll-snap-align: start;
		transition: background-color 180ms var(--ease-fluid);

		&.over {
			background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		}
	}
	h2 {
		display: flex;
		flex: none;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.375rem 0.625rem 0.5rem;
	}
	.count {
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 500;
	}
	.cards {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 0;
		padding: 0.125rem 0.375rem 3rem;
		overflow-y: auto;
		overscroll-behavior-y: contain;
	}
	.empty {
		padding: 1.25rem 0.75rem;
		border: 1px dashed var(--color-line-strong);
		border-radius: var(--radius);
		color: var(--color-muted);
		font-size: 0.8125rem;
		text-align: center;
	}
	.more {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		min-height: 2.25rem;
		border-radius: var(--radius);
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	@media (width < 48rem) {
		.top {
			padding: var(--head-room) 1rem 0;
		}
		.chips {
			position: relative;
			display: flex;
			flex: none;
			gap: 1.25rem;
			padding: 0 1rem 0.75rem;
			overflow-x: auto;
			scrollbar-width: none;
		}
		.step {
			display: flex;
			flex: none;
			align-items: baseline;
			gap: 0.3125rem;
			min-height: 2.5rem;
			padding-top: 0.5rem;
			border-bottom: 2.5px solid transparent;
			color: var(--color-muted);
			font-size: 1rem;
			font-weight: 550;
			transition: border-color 220ms var(--ease-fluid), color 220ms var(--ease-fluid);

			& .figures {
				font-size: 0.8125rem;
			}
			&[aria-pressed='true'] {
				border-color: var(--color-ink);
				color: var(--color-ink);
			}
		}
		.board {
			grid-template-columns: repeat(5, 100cqw);
			gap: 0;
			padding: 0;
			scroll-snap-type: x mandatory;
			scrollbar-width: none;
		}
		section {
			scroll-snap-stop: always;
		}
		h2 {
			display: none;
		}
		.cards {
			gap: 0.75rem;
			padding: 0.125rem 1rem var(--foot-room);
		}
		.more {
			min-height: 3rem;
			font-size: 0.9375rem;
		}
	}
</style>
