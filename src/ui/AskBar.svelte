<script lang="ts">
	import { Button, Input, Presence, Select, ToolButton } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import { slide } from 'svelte/transition';
	import { untrack } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import { desk } from '../desk/desk.svelte';
	import type { Piece } from '../desk/types';
	import Asked from './Asked.svelte';
	import Buddies from './Buddies.svelte';
	import Cover from './Cover.svelte';
	import Face from './Face.svelte';
	import HoldNote from './HoldNote.svelte';
	import NetMark from './NetMark.svelte';
	import { simple } from './rooms';
	import { shell } from './shell.svelte';
	import { heart } from '../shell/heart.svelte';

	// El bot que ayuda con una pieza, sentado donde se le escribe: se le pide algo y lo que ofrece se usa con un toque. Contesta en
	// su misma conversación de Equipo.
	let { piece, tab }: { piece: Piece; tab: string } = $props();
	/** El que se elige, si se elige; si no, el que sabe de lo que se está viendo. */
	let who = $state<string>();
	const bots = $derived(desk.bots.filter((one) => one.here));
	const bot = $derived(
		bots.find((one) => one.id === who) ?? (tab === 'portada' ? bots.find((one) => one.craft === 'miniaturas') : (bots.find((one) => one.id === piece.owner && one.craft !== 'miniaturas') ?? bots.find((one) => one.area === 'ideas'))) ?? bots[0]
	);
	const hint = $derived(desk.hints[piece.id]);
	const asks = $derived(tab === 'portada' ? ['Haz tres miniaturas', 'Con más contraste', 'Con menos palabras'] : tab === 'textos' ? ['Escribe el texto de cada red', 'Dame ganchos'] : piece.script.length > 3 ? ['Dame ganchos', 'Acórtalo a 30 segundos', 'Escribe el texto de cada red'] : ['Dame ganchos', 'Arma el guion', 'Escribe el texto de cada red']);

	const presence = new Presence();
	let answering = false;
	$effect(() => {
		const now = bot && desk.doingOf(bot.id);
		untrack(() => {
			if (now) [presence.at, presence.words] = [now.mood, now.words];
			else if (answering) presence.ended('complete');
			answering = !!now;
		});
	});
	const trouble = $derived(bot && !desk.helping ? desk.troubleOf(bot.id) : undefined);
	let text = $state('');
	function ask(words: string) {
		if (bot && asked) return void desk.answer(bot.id, words).then((did) => did && (text = ''));
		if (!bot || !words.trim() || desk.helping || busy) return;
		void desk.help(piece.id, bot.id, words.trim());
		text = '';
	}
	/** Si preguntó algo y espera: lo que se escriba es la respuesta. */
	const asked = $derived(bot && desk.askedIn(bot.id));
	const busy = $derived(!!bot && !!desk.doingOf(bot.id) && !asked);
	async function sound(file: File) {
		const [to, sent] = [bot.id, await heart.put(bot.id, file, () => undefined).catch(() => undefined)];
		if (!sent || busy || desk.helping) return shell.tell('No se pudo enviar la nota de voz');
		void desk.help(piece.id, to, '', sent);
	}
	/** Con Intro o con el botón, que envía el formulario: mandar lo escrito o, si está en ello, pararlo. */
	const send = () => (busy && bot ? void desk.hush(bot.id) : ask(text));
</script>

{#if bot}
	<div class="ask">
		{#if asked}
			<div class="hint offer sheet" transition:slide={eased(260)}><Asked bot={bot.id} /></div>
		{:else if hint}
			<div class="hint offer sheet" transition:slide={eased(260)} role="status">
				<header><Face who={hint.bot} size={24} /><p>{simple(hint.words)}</p><ToolButton label="Quitar" icon={X} onclick={() => desk.decline(piece.id)} /></header>
				{#if hint.kind === 'ganchos'}
					<ul class="hooks">{#each hint.hooks as one (one)}<li><button type="button" onclick={() => desk.accept(piece.id, one)}><span>{one}</span><span class="use">Usar</span></button></li>{/each}</ul>
				{:else if hint.kind === 'guion'}
					<ol>{#each hint.script as beat (beat.id)}<li>{beat.say}</li>{/each}</ol>
				{:else if hint.kind === 'portadas'}
					<ul class="covers">{#each hint.covers as cover, at (at)}<li><button type="button" aria-label="Usar la opción {at + 1}" onclick={() => desk.accept(piece.id, undefined, cover)}><Cover {cover} /></button></li>{/each}</ul>
				{:else if hint.kind === 'textos'}
					<ul class="texts">{#each hint.versions as one (one.net)}<li><NetMark net={one.net} size={18} /><span class="clamp2">{one.title ? `${one.title}. ` : ''}{one.text}</span></li>{/each}</ul>
				{/if}
				{#if hint.kind === 'guion' || hint.kind === 'textos'}<div class="ends"><Button size="small" label="Descartar" onclick={() => desk.decline(piece.id)} /><Button size="small" look="primary" label={hint.kind === 'guion' ? 'Usar este guion' : 'Usar estos textos'} onclick={() => desk.accept(piece.id)} /></div>{/if}
			</div>
		{:else}
			<div class="asks">
				{#each asks as one (one)}<button type="button" class="chip" disabled={busy || !!desk.helping} onclick={() => ask(one)}>{one}</button>{/each}
				{#if desk.bots.length > 1}<span class="who"><Select bind:value={() => bot.id, (to) => (who = to)} options={desk.bots.map((one) => ({ value: one.id, label: one.name }))} label="Con quién" /></span>{/if}
			</div>
		{/if}
		{#if trouble}<p class="late" role="status">{trouble}</p>{/if}
		<form onsubmit={(event) => (event.preventDefault(), send())}>
			<footer>
				{#key bot.id}<Buddies room={{ id: `estudio:${piece.id}`, bots: [bot.id], said: [] }} {presence} />{/key}
				<div class="chat-entry"><Input {presence} bind:text {busy} longest={20000} faces={(id) => desk.bot(id)} onsend={send} placeholder={asked ? `Contéstale a ${bot.name}…` : `Pídele algo a ${bot.name} sobre esta pieza…`} /><HoldNote empty={!busy && !asked && !desk.helping && !text.trim()} onnote={sound} /></div>
			</footer>
		</form>
	</div>
{/if}

<style>
	.ask {
		flex: none;
		padding: 0.5rem 1.25rem 1rem;
	}
	form {
		--radius: 1.375rem;
		position: relative;
	}
	.asks {
		/* El selector lleva dentro uno invisible: sin esto se sale de la fila y ensancha la pantalla del teléfono. */
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.375rem;
		padding-block: 0.25rem 2.25rem;
		overflow-x: auto;
		scrollbar-width: none;

		& .chip:disabled {
			opacity: 0.5;
			cursor: default;
		}
	}
	.who {
		flex: none;
		margin-left: auto;
	}
	.hint {
		--pad: 1rem;
		max-height: 40dvh;
		margin-bottom: 2.5rem;
		padding: 0.75rem var(--pad);
		overflow-y: auto;
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& header {
			display: flex;
			align-items: center;
			gap: 0.625rem;

			& p {
				flex: 1;
				font-weight: 550;
			}
		}
	}
	.hooks {
		display: grid;
		margin: 0.375rem -0.5rem 0;

		& button {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
			width: 100%;
			min-height: 2.5rem;
			padding: 0.375rem 0.5rem;
			border-radius: var(--round-md);
			text-align: left;
			cursor: pointer;

			&:hover {
				background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}
	}
	.covers {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 8.5rem));
		gap: 0.75rem;
		margin-top: 0.75rem;

		& button {
			display: block;
			width: 100%;
			overflow: hidden;
			border-radius: var(--round-md);
			cursor: pointer;
			transition: scale 220ms var(--ease-fluid);

			&:hover {
				scale: 1.03;
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
				outline-offset: 3px;
			}
		}
	}
	.use {
		flex: none;
		font-weight: 650;
	}
	ol {
		display: grid;
		gap: 0.25rem;
		margin-top: 0.5rem;
		padding-left: 1.75rem;
		list-style: decimal;
	}
	.texts {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.625rem;

		& li {
			display: flex;
			align-items: flex-start;
			gap: 0.625rem;
		}
	}
	.ends {
		display: flex;
		justify-content: flex-end;
		gap: 0.25rem;
		margin-top: 0.75rem;
	}
	@media (width < 48rem) {
		.ask {
			padding: 0.25rem 0.75rem var(--gutter-foot);
		}
		.asks {
			margin-inline: -0.75rem;
			padding-inline: 0.75rem;
		}
	}
</style>
