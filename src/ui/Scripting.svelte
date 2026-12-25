<script lang="ts">
	import { Button } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import MonitorPlay from '@lucide/svelte/icons/monitor-play';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { flip } from 'svelte/animate';
	import { tick } from 'svelte';
	import { lengthOf, secondsOf } from '../desk/craft';
	import { clock } from '../desk/said';
	import type { Beat, Piece } from '../desk/types';
	import Options from './Options.svelte';
	import Prompter from './Prompter.svelte';
	import Tick from './Tick.svelte';

	// El guion: el gancho, que es lo que más se cuida, y los momentos del video, con lo que se dice y lo que se ve. La tira de arriba enseña
	// cuánto dura cada uno, y lleva a él.
	let { piece }: { piece: Piece } = $props();
	const total = $derived(lengthOf(piece));
	const shots = $derived(piece.script.filter((one) => one.shot).length);
	let list = $state<HTMLElement>();
	let reading = $state(false);

	function rehook(to: string) {
		// Si el video empieza por el gancho, el primer momento lo sigue.
		if (piece.script[0] && piece.script[0].say === piece.hook) piece.script[0].say = to;
		piece.hook = to;
	}
	function swap(to: string) {
		const was = piece.hook;
		piece.hooks = [...piece.hooks.filter((one) => one !== to), ...(was ? [was] : [])];
		rehook(to);
	}
	async function focus(at: number) {
		await tick();
		const row = list?.children[at];
		row?.querySelector('textarea')?.focus({ preventScroll: true });
		row?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}
	function add(at = piece.script.length) {
		piece.script.splice(at, 0, { id: crypto.randomUUID(), say: !piece.script.length ? piece.hook : '', show: '' });
		void focus(at);
	}
	function act(value: string, at: number) {
		if (value === 'quitar') return void piece.script.splice(at, 1);
		const [one] = piece.script.splice(at, 1);
		piece.script.splice(at + (value === 'subir' ? -1 : 1), 0, one);
	}
	const optionsOf = (at: number) => [
		[...(at ? [{ value: 'subir', label: 'Subir', icon: ArrowUp }] : []), ...(at < piece.script.length - 1 ? [{ value: 'bajar', label: 'Bajar', icon: ArrowDown }] : [])],
		[{ value: 'quitar', label: 'Quitar', icon: Trash, danger: true }]
	];
	function onkeydown(event: KeyboardEvent, at: number) {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			add(at + 1);
		}
	}
	const secondsIn = (beat: Beat) => Math.round(secondsOf(beat));
</script>

<section class="hook">
	<label for="gancho">Gancho</label>
	<textarea id="gancho" rows="1" maxlength="200" placeholder="La primera frase. Es la que decide si se quedan." value={piece.hook} oninput={(event) => rehook(event.currentTarget.value)}></textarea>
	{#if piece.hooks.length}
		<div class="others"><span class="quiet">También probaste</span>{#each piece.hooks as one (one)}<button type="button" class="lead-to" onclick={() => swap(one)}>{one}</button>{/each}</div>
	{/if}
</section>

<section class="script" aria-labelledby="momentos">
	<header>
		<h2 class="part-title" id="momentos">Momentos</h2>
		{#if piece.script.length}
			<p class="quiet figures"><strong class={{ late: total > 60 }}>{clock(total)}</strong> {total > 60 ? 'Largo para un video corto' : shots ? `${shots} de ${piece.script.length} grabados` : ''}</p>
			<Button size="small" look="bordered" icon={MonitorPlay} label="Teleprónter" onclick={() => (reading = true)} />
		{/if}
	</header>
	{#if piece.script.length}
		<div class="strip" role="group" aria-label="Cuánto dura cada momento">
			{#each piece.script as beat, at (beat.id)}
				<button type="button" class={{ shot: beat.shot }} style:flex-grow={secondsOf(beat)} title="{at + 1}. {beat.say || beat.show}" aria-label="Momento {at + 1}, {secondsIn(beat)} segundos" onclick={() => focus(at)}><span class="figures">{at + 1}</span></button>
			{/each}
		</div>
		<ol bind:this={list}>
			{#each piece.script as beat, at (beat.id)}
				<li animate:flip={eased(240)}>
					<span class="done"><Tick checked={!!beat.shot} onchange={(on) => (beat.shot = on || undefined)}><span class="hidden-words">Momento {at + 1} grabado</span></Tick></span>
					<label class="say"><span class="hidden-words">Se dice</span><textarea rows="1" bind:value={beat.say} placeholder="Lo que dices" onkeydown={(event) => onkeydown(event, at)}></textarea></label>
					<label class="show"><span class="hidden-words">Se ve</span><textarea rows="1" bind:value={beat.show} placeholder="Lo que se ve"></textarea></label>
					<span class="quiet figures long">{secondsIn(beat)} s</span>
					<Options label="Opciones del momento {at + 1}" groups={optionsOf(at)} onact={(value) => act(value, at)}>{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}</Options>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="quiet none">Todavía no hay guion. Escribe el primer momento, o pídele a tu bot una estructura abajo.</p>
	{/if}
	<Button look="dashed" icon={Plus} label="Añadir un momento" onclick={() => add()} />
</section>

{#if reading}<Prompter beats={piece.script} onshut={() => (reading = false)} />{/if}

<style>
	.hook {
		display: grid;
		gap: 0.25rem;

		& > label {
			font-size: 0.8125rem;
			font-weight: 600;
		}
		& textarea {
			font-size: 1.5rem;
			font-weight: 650;
			letter-spacing: -0.015em;
			line-height: 1.875rem;
		}
	}
	textarea {
		field-sizing: content;
		width: 100%;
		margin-inline: -0.5rem;
		padding: 0.25rem 0.5rem;
		border-radius: var(--round-sm);
		background: none;
		resize: none;
		outline: none;
		transition: background-color 180ms var(--ease-fluid);
		width: calc(100% + 1rem);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
			box-shadow: inset 0 0 0 1px var(--color-line-strong);
		}
		&::placeholder {
			color: var(--color-muted);
			font-weight: 450;
		}
	}
	.others {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.875rem;
		font-size: 0.8125rem;
	}
	.script {
		margin-top: 1.75rem;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.875rem;
		min-height: 2rem;

		& p {
			flex: 1;
		}
		& strong {
			color: var(--color-ink);
			font-weight: 650;

			&.late {
				color: var(--color-problem);
			}
		}
	}
	.strip {
		display: flex;
		gap: 2px;
		height: 1.75rem;
		margin-block: 0.625rem 0.375rem;

		& button {
			flex-basis: 0;
			min-width: 1rem;
			border-radius: var(--round-xs);
			background-color: color-mix(in oklab, var(--color-ink) 11%, transparent);
			font-size: 0.75rem;
			font-weight: 600;
			cursor: pointer;
			transition:
				flex-grow 280ms var(--ease-fluid),
				background-color 180ms var(--ease-fluid);

			&.shot {
				background-color: var(--accent);
				color: var(--on-accent);
			}
			&:hover:not(.shot) {
				background-color: color-mix(in oklab, var(--color-ink) 18%, transparent);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: 2px;
			}
		}
	}
	ol {
		margin-bottom: 0.75rem;
	}
	li {
		display: grid;
		grid-template-columns: 1.625rem minmax(0, 1.35fr) minmax(0, 1fr) 2.25rem auto;
		gap: 1rem;
		align-items: start;
		padding-block: 0.625rem;
		border-bottom: 1px solid var(--color-line);

		& .quiet {
			font-size: 0.75rem;
			line-height: 1rem;
		}
		& textarea {
			font-size: 0.9375rem;
			line-height: 1.375rem;
		}
	}
	.done {
		padding-top: 0.0625rem;
	}
	.show textarea {
		color: var(--color-muted);
	}
	.long {
		padding-top: 0.1875rem;
		text-align: right;
	}
	li > :global(.tool) {
		margin-block: -0.25rem;
	}
	@container estudio (width < 30rem) {
		header p {
			order: 1;
			flex: 1 1 100%;
		}
		header h2 {
			flex: 1;
		}
	}
	.none {
		margin-block: 0.75rem;
	}
	@container estudio (width < 38rem) {
		li {
			grid-template-columns: 1.625rem minmax(0, 1fr) auto auto;
			gap: 0.125rem 0.625rem;
		}
		.show {
			grid-row: 2;
			grid-column: 2 / -1;
		}
	}
</style>
