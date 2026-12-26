<script lang="ts">
	import { ago, Button } from '@botzcore/ui';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { desk } from '../desk/desk.svelte';
	import { errands } from '../desk/errands.svelte';
	import { nets } from '../desk/nets.svelte';
	import { clock, count, date, due } from '../desk/said';
	import { secondsOf } from '../desk/craft';
	import { stageName, type Proposal } from '../desk/types';
	import Cover from './Cover.svelte';
	import CoverPick from './CoverPick.svelte';
	import Face from './Face.svelte';
	import NetMark from './NetMark.svelte';
	import { local, parsed } from './when';
	import { shell } from './shell.svelte';
	import { answering, send } from './sending';
	import { copy } from './talking';
	import { at } from '../shell/route.svelte';

	// Lo que un bot quiere hacer, dicho como un mensaje suyo: por qué, qué hará exactamente y el visto bueno.
	let { proposal, inside = false, whole = false, bare = false }: { proposal: Proposal; /** Solo lo que se decide: quién lo trae y por qué ya está dicho encima. */ bare?: boolean; /** Ocupa todo el alto que se le da. */ whole?: boolean; /** Dentro de donde ya se ve de qué es. */ inside?: boolean } = $props();
	const name = $derived(desk.nameOf(proposal.bot));
	const piece = $derived('piece' in proposal ? desk.piece(proposal.piece) : undefined);
	const comment = $derived(proposal.does === 'responder' ? desk.comment(proposal.comment) : undefined);
	const approves = { publicar: 'Programar', responder: 'Copiar respuesta', guion: 'Usar guion', textos: 'Usar textos', idea: 'Guardar idea', mover: 'Mover pieza', portada: 'Usar esta', plan: 'Empezar el plan', tarea: 'Crear tarea', marca: 'Añadir a la marca', red: 'Empezar' };
	/** Una respuesta se copia, para pegarla en la red: contestar allí es de la persona. */
	async function yes() {
		if (proposal.does === 'red' && !nets.inside(proposal.net)) return void (shell.joining = proposal.net);
		if (proposal.does === 'red' && errands.busy) return shell.tell('Ya hay un bot en tus redes. Espera a que acabe, o páralo.');
		if (proposal.does === 'responder' && !(await copy(proposal.draft.trim()))) return;
		desk.approve(proposal.id);
	}
	const stuck = $derived((proposal.does === 'responder' && !proposal.draft.trim()) || (proposal.does === 'publicar' && !proposal.posts.length));
</script>

<article class={{ inside, whole }} aria-label="Propuesta de {name}">
	<div class={['said offer', { sheet: !inside }]}>
		{#if !bare}<header>
			<Face who={proposal.bot} size={26} still={inside} />
			<strong>{name}</strong>
			<time class="quiet" datetime={new Date(proposal.at).toISOString()}>{ago(proposal.at, Date.now())}</time>
		</header>{/if}
		<div class="body">
		{#if !bare}<p>{proposal.said}</p>{/if}

		{#if proposal.does === 'publicar'}
			<div class="post">
				{#if piece && !inside}<button type="button" class="cover" aria-label="Abrir «{piece.title}»" onclick={() => shell.open(piece.id)}><Cover cover={piece.cover} /></button>{/if}
				<div class="rest">
					{#if piece && !inside}<strong class="clamp2">{piece.title}</strong>{/if}
					<ul class="nets">
						{#each proposal.posts as post, at (post.net)}
							<li>
								<NetMark net={post.net} size={22} /><span class="net">{post.net}</span>
								<input class="settings-input figures" type="datetime-local" aria-label="Cuándo sale en {post.net}" value={local(post.at)} onchange={(event) => { const to = parsed(event.currentTarget.value); if (to) post.at = to; }} />
								{#if proposal.posts.length > 1}<button type="button" class="lead-to quiet" aria-label="Quitar {post.net}" onclick={() => proposal.does === 'publicar' && proposal.posts.splice(at, 1)}>Quitar</button>{/if}
							</li>
						{/each}
					</ul>
				</div>
			</div>
		{:else if proposal.does === 'responder'}
			{#if comment && !inside}
				<a class="comment" href={at(`/comentarios?con=${comment.id}`)}><span><NetMark net={comment.net} size={16} /><strong class="cut">{comment.who}</strong></span><span class="clamp2">{comment.text}</span></a>
			{/if}
			<label class="draft">
				<textarea class="settings-input" rows="2" aria-label="Respuesta" bind:value={proposal.draft}></textarea>
			</label>
		{:else if proposal.does === 'guion'}
			{#if piece && !inside}<p class="change"><button type="button" class="lead-to" onclick={() => shell.open(piece.id)}>{piece.title}</button><span class="quiet figures">{clock(proposal.script.reduce((sum, one) => sum + secondsOf(one), 0))}</span></p>{/if}
			<ol class="script">{#each proposal.script as beat (beat.id)}<li>{beat.say}</li>{/each}</ol>
		{:else if proposal.does === 'textos'}
			{#if piece && !inside}<p class="change"><button type="button" class="lead-to" onclick={() => shell.open(piece.id)}>{piece.title}</button></p>{/if}
			<ul class="nets">{#each proposal.versions as one (one.net)}<li><NetMark net={one.net} size={18} /><span class="clamp2">{one.title ? `${one.title}. ` : ''}{one.text}</span></li>{/each}</ul>
		{:else if proposal.does === 'portada'}
			{#if piece && !inside}<p class="change"><button type="button" class="lead-to" onclick={() => shell.open(piece.id)}>{piece.title}</button></p>{/if}
			<div class="covers"><CoverPick covers={proposal.covers} bind:pick={proposal.pick} name="miniatura-{proposal.id}" /></div>
		{:else if proposal.does === 'plan'}
			<p class="change"><strong>{count(proposal.follows)} seguidores nuevos</strong><span class="quiet">hasta el {date(proposal.until)}</span></p>
			<ol class="script">{#each proposal.steps as step (step.text)}<li>{step.text}</li>{/each}</ol>
		{:else if proposal.does === 'idea'}
			<div class={['idea', { seen: proposal.idea.cover }]}>{#if proposal.idea.cover}<span class="cover"><Cover cover={proposal.idea.cover} /></span>{/if}<div><strong>{proposal.idea.title}</strong>{#if proposal.idea.hook}<p>«{proposal.idea.hook}»</p>{/if}<p class="quiet">{proposal.idea.why}</p></div></div>
		{:else if proposal.does === 'red'}
			<div class="red"><NetMark net={proposal.net} size={22} /><p>{proposal.ask}</p></div>
		{:else if proposal.does === 'mover'}
			<p class="change">{#if piece}<span>{piece.title}</span><span class="quiet">{stageName(piece.stage)}</span>{/if}<ArrowRight size={14} strokeWidth={1.75} aria-label="pasa a" /><strong>{stageName(proposal.to)}</strong></p>
		{:else if proposal.does === 'tarea'}
			<p class="change"><strong>{proposal.task}</strong><span class="quiet">{due(proposal.due)}</span></p>
		{:else if proposal.does === 'marca'}
			<p class="change"><strong>{proposal.rule}</strong></p>
		{/if}
		</div>

		<div class="ends">
			<Button size="small" label="Descartar" onclick={() => desk.dismiss(proposal.id)} />
			{#if comment && proposal.does === 'responder' && nets.inside(comment.net)}<Button size="small" label="Contestar en {comment.net}" disabled={stuck} onclick={() => send({ net: comment.net, comment: comment.id, ask: answering(comment, proposal.does === 'responder' ? proposal.draft.trim() : '') })} />{/if}
			<Button size="small" look="primary" label={proposal.does === 'red' && !nets.inside(proposal.net) ? `Entrar en ${proposal.net}` : approves[proposal.does]} disabled={stuck} onclick={yes} />
		</div>
	</div>
</article>

<style>
	.idea.seen {
		display: grid;
		grid-template-columns: 6.5rem minmax(0, 1fr);
		gap: 0.875rem;
		align-items: start;

		& .cover {
			display: block;
			width: auto;
			overflow: hidden;
			border-radius: var(--round-sm);
		}
	}
	.red {
		display: flex;
		gap: 0.625rem;

		& p {
			white-space: pre-line;
		}
	}
	/* Entera, llena el alto: lo que propone arriba, que se desliza si no cabe, y lo que se decide, siempre en el mismo sitio. */
	article.whole {
		height: 100%;

		& .said {
			display: flex;
			flex-direction: column;
			height: 100%;
		}
		& .body {
			flex: 1;
			min-height: 0;
			overflow-y: auto;
			overscroll-behavior: contain;
		}
	}
	.said {
		--pad: 1.125rem;
		padding: 0.875rem var(--pad) 0.875rem;
		font-size: 0.9375rem;
		line-height: 1.5rem;
	}
	.inside .said {
		--pad: 0.75rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		padding: 0.625rem var(--pad);
		font-size: 0.875rem;
		line-height: 1.375rem;
	}
	:global([data-look='afiche']) .inside .said {
		background-color: light-dark(#ffd3dc, #33262a);
	}
	.body > p:first-child {
		text-wrap: pretty;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
		font-size: 0.875rem;
	}
	time {
		flex: none;
		margin-left: auto;
		font-size: 0.75rem;
	}
	strong {
		font-weight: 600;
	}
	.post {
		display: flex;
		gap: 1rem;
		margin-top: 0.75rem;
	}
	.cover {
		flex: none;
		align-self: start;
		width: 6.5rem;
		overflow: hidden;
		border-radius: var(--round-sm);
		cursor: pointer;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.rest {
		flex: 1;
		min-width: 0;
	}
	.nets {
		display: grid;
		gap: 0.375rem;
		margin-top: 0.375rem;

		& li {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			font-size: 0.8125rem;
		}
		& input {
			flex: 0 1 13rem;
			min-width: 0;
			min-height: 1.875rem;
			margin-left: auto;
			padding-block: 0.125rem;
			font-size: 0.8125rem;
		}
	}
	.covers {
		margin-top: 0.625rem;
	}
	.net {
		flex: none;
	}
	.comment {
		display: grid;
		gap: 0.125rem;
		margin-top: 0.625rem;
		padding: 0.5rem 0.75rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& > span:first-child {
			display: flex;
			align-items: center;
			gap: 0.375rem;
		}
		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 11%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
	.draft {
		display: grid;
		gap: 0.375rem;
		margin-top: 0.625rem;

		& textarea {
			field-sizing: content;
			resize: none;
		}
	}
	.script {
		display: grid;
		gap: 0.375rem;
		margin-top: 0.5rem;
		padding-left: 1.375rem;
		font-size: 0.875rem;
		line-height: 1.3125rem;
		list-style: decimal;

		& ::marker {
			color: var(--color-muted);
			font-variant-numeric: tabular-nums;
		}
	}
	.idea {
		display: grid;
		gap: 0.25rem;
		margin-top: 0.625rem;
	}
	.change {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
	}
	.ends {
		display: flex;
		flex: none;
		justify-content: flex-end;
		gap: 0.25rem;
		margin-top: 0.875rem;
	}

	@media (width < 48rem) {
		.said,
		.inside .said {
			--pad: 0.9375rem;
			padding: 0.75rem var(--pad) 0.875rem;
			font-size: 1rem;
			line-height: 1.5rem;
		}
		.ends {
			display: grid;
			grid-template-columns: 1fr 1.5fr;
			gap: 0.5rem;
		}
		.cover {
			width: 5.5rem;
		}
		.post {
			gap: 0.75rem;
		}
		.nets li {
			flex-wrap: wrap;
			gap: 0.125rem 0.5rem;
		}
		.nets input {
			flex: 1 1 100%;
			order: 3;
			margin: 0;
		}
		.nets .lead-to {
			margin-left: auto;
		}
	}
</style>
