<script lang="ts">
	import { Blank, Modal, SearchField } from '@botzcore/ui';
	import { desk } from '../desk/desk.svelte';
	import { brief } from '../desk/said';
	import { stageName } from '../desk/types';
	import { plain } from './plain';
	import { shell } from './shell.svelte';
	import { goto } from '../shell/route.svelte';

	// Buscar una pieza, una idea, un comentario o un bot desde cualquier sitio, con Ctrl K. Flechas para elegir e Intro para abrir.
	let asked = $state('');
	let at = $state(0);
	let box = $state<HTMLElement>();

	const hits = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		const fits = (...said: string[]) => words.every((word) => plain(said.join(' ')).includes(word));
		const pieces = desk.data.pieces.filter((one) => fits(one.title, one.hook, one.series ?? '')).map((one) => ({ id: one.id, name: one.title, aside: one.series ?? one.hook, end: one.out ? (desk.outcomeOf(one.id) ? `${brief(desk.outcomeOf(one.id)!.views)} vistas` : 'Publicada') : stageName(one.stage), go: () => shell.open(one.id) }));
		const ideas = desk.data.ideas.filter((one) => fits(one.title, one.why)).map((one) => ({ id: one.id, name: one.title, aside: one.why, end: 'Idea', go: () => void goto('/ideas') }));
		const comments = desk.comments.filter((one) => fits(one.who, one.text)).map((one) => ({ id: one.id, name: one.who, aside: one.text, end: one.net, go: () => void goto(`/comentarios?con=${one.id}`) }));
		const bots = desk.bots.filter((one) => fits(one.name, one.does)).map((one) => ({ id: one.id, name: one.name, aside: one.does, end: 'Bot', go: () => void goto(`/equipo?con=${one.id}`) }));
		// Un poco de cada cosa, para que de lo primero no se llene.
		return (words.length ? [...pieces.slice(0, 5), ...ideas.slice(0, 3), ...comments.slice(0, 3), ...bots.slice(0, 2)] : [...pieces.slice(0, 7), ...bots.slice(0, 3)]).slice(0, 10);
	});

	$effect(() => {
		if (shell.searching) ((asked = ''), (at = 0));
	});

	function open(hit: (typeof hits)[number] | undefined) {
		if (!hit) return;
		shell.searching = false;
		hit.go();
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		at = (at + (event.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1);
	}
</script>

<Modal open={shell.searching} title="Buscar" onclose={() => (shell.searching = false)} initialFocusEl={() => box?.querySelector('input') ?? null}>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div bind:this={box} {onkeydown}>
		<SearchField bind:value={asked} label="Buscar en el canal" placeholder="Una pieza, una idea, un comentario, un bot…" oninput={() => (at = 0)} onenter={() => open(hits[at])} />
		<div class="hits">
			{#each hits as hit, index (hit.id)}
				<button type="button" class:current={index === at} onpointermove={() => (at = index)} onfocus={() => (at = index)} onclick={() => open(hit)}>
					<span class="cut">{hit.name}</span><span class="quiet figures">{hit.end}</span>
					<span class="quiet cut">{hit.aside}</span>
				</button>
			{:else}
				<Blank small title={asked.trim() ? `Nada con «${asked.trim()}»` : 'Aún no hay nada que buscar'}>{asked.trim() ? 'Prueba con una palabra del título o con menos palabras.' : 'Aquí saldrán tus piezas, ideas, comentarios y bots.'}</Blank>
			{/each}
		</div>
		<p class="visually-hidden" role="status">{hits[at] ? `${hits[at].name}, ${hits[at].aside}` : 'Sin resultados'}</p>
	</div>
</Modal>

<style>
	.hits {
		min-height: 16rem;
		margin: 0.5rem -0.5rem -0.5rem;
	}
	button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 0.75rem;
		width: 100%;
		padding: 0.4375rem 0.5rem;
		border-radius: var(--round-md);
		font-size: 0.875rem;
		text-align: left;
		cursor: pointer;
		outline: none;

		&.current {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		}
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
