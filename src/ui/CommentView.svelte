<script lang="ts">
	import { ActionMenu, ago, Button, TextArea } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Copy from '@lucide/svelte/icons/copy';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import Plug from '@lucide/svelte/icons/plug';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import { slide } from 'svelte/transition';
	import { desk } from '../desk/desk.svelte';
	import { type Comment } from '../desk/types';
	import Cover from './Cover.svelte';
	import Asked from './Asked.svelte';
	import Face from './Face.svelte';
	import { lens } from './lens';
	import Proposal from './Proposal.svelte';
	import { shell } from './shell.svelte';
	import { answering, send as entrust } from './sending';
	import { nets } from '../desk/nets.svelte';
	import { copy } from './talking';
	import { at } from '../shell/route.svelte';

	// Lo que alguien escribió, dónde, y lo que se le contesta: uno mismo, o con lo que prepare un bot. Se copia y se pega en la red, o la deja allí
	// un bot, si se entró en ella.
	let { comment }: { comment: Comment } = $props();
	const phone = $derived(shell.phone.current);
	const piece = $derived(desk.piece(comment.piece));
	const draft = $derived(desk.draftFor(comment.id));
	const bots = $derived(desk.bots.filter((one) => one.here && desk.can(one.id, 'responder') !== 'no').sort((a, b) => Number(b.area === 'comunidad') - Number(a.area === 'comunidad')));
	const helper = $derived(bots[0]);
	/** Si se le ha pedido a él y aún está con ello. */
	let asked = $state(false);
	const busy = $derived(asked && helper ? desk.doingOf(helper.id) : undefined);
	const trouble = $derived(asked && helper && !busy ? desk.troubleOf(helper.id) : undefined);
	function prepare() {
		asked = true;
		void desk.ask(helper.id, `Prepara la respuesta para ${comment.who}.`, desk.aboutOf('comentario', comment.id));
	}
	let text = $state('');
	async function send(event?: Event) {
		event?.preventDefault();
		const [id, answer] = [comment.id, text.trim()];
		if (!answer || !(await copy(answer))) return;
		desk.reply(id, answer);
		text = '';
	}
	const options = $derived([
		[...(nets.inside(comment.net) ? [{ value: 'red', label: `Que un bot conteste en ${comment.net}`, icon: Plug }] : []), { value: 'idea', label: 'Guardar como idea', icon: Lightbulb }, { value: 'equipo', label: 'Comentar con un bot', icon: Team }, comment.done ? { value: 'abrir', label: 'Volver a pendientes', icon: RotateCcw } : { value: 'cerrar', label: 'Dar por atendido', icon: Check }],
		[{ value: 'ocultar', label: 'Quitar de aquí', icon: Trash, danger: true }]
	]);
	function act(value: string) {
		if (value === 'red') entrust({ net: comment.net, comment: comment.id, ask: answering(comment, text.trim()) });
		if (value === 'idea') desk.borrow(comment.id);
		if (value === 'equipo') shell.consult = desk.aboutOf('comentario', comment.id);
		if (value === 'abrir' || value === 'cerrar') desk.settle(comment.id, value === 'cerrar');
		if (value === 'ocultar') desk.hide(comment.id);
	}
</script>

<section class="talking" aria-label="{comment.who} en {comment.net}">
	<header>
		{#if phone}<a class="round" {@attach lens} href={at('/comentarios')} aria-label="Volver" onclick={(event) => shell.back(event)}><ChevronLeft size={24} strokeWidth={1.75} /></a>{/if}
		<Face who="alguien" name={comment.who} size={36} />
		<div class="lines-of"><strong class="cut">{comment.who}</strong><span class="quiet cut">{comment.private ? 'Mensaje' : 'Comentario'} en {comment.net}</span></div>
		<ActionMenu label="Opciones" acts={options.flat()} onact={act} />
	</header>
	<div class="wall">
		<div class="thread"><div class="lines">
			{#if piece}
				<button type="button" class="sheet on" onclick={() => shell.open(piece.id)}>
					<span class="art"><Cover cover={piece.cover} /></span>
					<span class="lines-of"><span class="quiet">{comment.private ? 'Escribió por' : 'Comentó en'}</span><strong class="clamp2">{piece.title}</strong></span>
				</button>
			{/if}
			<div class="line">
				<div class="bubble tail">
					<div class="words">{comment.text}</div>
					<div class="under"><time datetime={new Date(comment.at).toISOString()}>{ago(comment.at, Date.now())}</time></div>
				</div>
			</div>
			{#each comment.answers as one (one.id)}
				<div class="line ours" in:slide={eased(220)}>
					<div class="bubble tail">
						<div class="words">{one.text}</div>
						<div class="under"><span>{desk.nameOf(one.by)}</span><time datetime={new Date(one.at).toISOString()}>{ago(one.at, Date.now())}</time></div>
					</div>
				</div>
			{/each}
			{#if busy?.mood === 'waiting'}
				<div class="line ours"><div class="bubble"><Asked bot={helper.id} /><a class="more" href={at(`/equipo?con=${helper.id}`)}>Contestarle en su chat</a></div></div>
			{:else if busy}
				<div class="line ours" role="status"><Face who={helper.id} size={32} live /><div class="bubble"><div class="words">{busy.words}…</div></div></div>
			{:else if draft}
				<div class="draft" in:slide={eased(260)}><Proposal proposal={draft} inside /></div>
			{:else if !comment.done && helper}
				<div class="line ours by"><button type="button" class="chip" onclick={prepare}><Face who={helper.id} size={20} />Que {helper.name} prepare la respuesta</button></div>{#if trouble}<p class="late" role="status">{trouble}</p>{/if}
			{/if}
		</div></div>
		<form onsubmit={send}>
			<TextArea label="Respuesta para {comment.who}" inline rows={1} bind:value={text} placeholder={comment.answers.length ? 'Añade algo más…' : 'Escribe tu respuesta y cópiala…'} onkeydown={(event) => event.key === 'Enter' && !event.shiftKey && !event.isComposing && send(event)} />
			<Button type="submit" look="primary" icon={Copy} aria-label="Copiar y dar por contestado" title="Copiar y dar por contestado" disabled={!text.trim()} />
		</form>
	</div>
</section>

<style>
	header {
		gap: 0.75rem !important;
	}
	.on {
		display: flex;
		align-items: center;
		align-self: flex-start;
		gap: 0.75rem;
		width: min(100%, 22rem);
		padding: 0.5rem 1rem 0.5rem 0.5rem;
		text-align: left;
		cursor: pointer;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	.art {
		flex: none;
		width: 3rem;
		overflow: hidden;
		border-radius: var(--round-sm);
	}
	.words {
		font-size: 1rem;
		line-height: 1.5rem;
		white-space: pre-line;
	}
	.under {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin-top: 0.25rem;
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1rem;

		& time {
			margin-left: auto;
			padding-left: 0.75rem;
		}
	}
	.by {
		justify-content: flex-end;

		& .chip {
			height: 2.125rem;
			background-color: var(--color-card);
			color: var(--color-ink);
		}
	}
	.line.ours:has(> :global(.face)) {
		justify-content: flex-end;

		& .bubble {
			margin-left: 0;
		}
	}
	.draft {
		width: min(100%, 34rem);
		margin-left: auto;
	}
	form {
		display: flex;
		align-items: flex-end;
		gap: 0.5rem;
	}
	form :global(textarea) {
		field-sizing: content;
		flex: 1;
		min-width: 0;
		min-height: 2.5rem;
		max-height: 9rem;
		background-color: var(--color-card);
		padding-block: 0.5rem;
		resize: none;
	}
</style>
