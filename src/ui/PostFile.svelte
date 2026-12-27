<script lang="ts">
	import { Button, ToolButton } from '@botzcore/ui';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Repeat from '@lucide/svelte/icons/repeat-2';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import X from '@lucide/svelte/icons/x';
	import { desk } from '../desk/desk.svelte';
	import { green, playerOf, pulseOf } from '../desk/figures';
	import { brief, count, moment, plural, share, stop, times } from '../desk/said';
	import type { Net, Piece } from '../desk/types';
	import Cover from './Cover.svelte';
	import NetMark from './NetMark.svelte';
	import Player from './Player.svelte';
	import { shell } from './shell.svelte';
	import { at, goto } from '../shell/route.svelte';

	// Cómo le fue a algo publicado: frente a lo normal del canal, en cada red, y hasta dónde se ve. Y lo que se hace con ello.
	let { piece, net, onshut }: { piece: Piece; /** En qué red se estaba mirando. */ net?: Net; onshut: () => void } = $props();
	const one = $derived(desk.outcomeOf(piece.id));
	// svelte-ignore state_referenced_locally
	let picked = $state(net);
	/** Donde se reproduce: en la red elegida o, si esa no puede, en la primera que sí. */
	const played = $derived.by(() => {
		const all = desk.postsOf(piece.id).filter((it) => it.done && playerOf(it));
		return all.find((it) => it.net === (picked ?? post?.net)) ?? all[0];
	});
	const post = $derived(one?.posts.find((it) => it.net === picked) ?? one?.posts[0]);
	const pulse = $derived(post && pulseOf(post));
	const figures = $derived.by(() => {
		const it = post?.stats;
		if (!it) return [];
		const some = [['Vistas', it.views], ['Me gusta', it.likes], ['Comentarios', it.comments], ['Compartidos', it.shares], ['Guardados', it.saves], ['Seguidores nuevos', it.follows]] as const;
		return [...some.flatMap(([name, much]) => (much === undefined ? [] : [[name, count(much)]])), ...(it.kept === undefined ? [] : [['Se ve de media', share(it.kept)]]), ...(it.seconds === undefined ? [] : [['Tiempo visto', `${it.seconds.toLocaleString('es-CO')} s`]])];
	});
	const said = $derived(desk.comments.filter((it) => it.piece === piece.id));
	const verdict = $derived(!one ? '' : one.times >= 1.6 ? 'Despegó. Vale la pena hacer otra.' : one.times >= 0.85 ? 'Fue como suele ir tu canal.' : green(one.at) ? 'Acaba de salir: aún es pronto.' : 'Se quedó por debajo de lo tuyo.');
</script>

<div class="file-head">
	{#if !played}<span class="art"><Cover cover={piece.cover} /></span>{/if}
	<div class="file-name"><h2>{piece.title}</h2><p class="quiet">{piece.series ?? 'Suelta'}{one ? `. ${stop(`Salió ${moment(one.at).toLowerCase()}`)}` : ''}</p></div>
	<ToolButton label="Cerrar la ficha" icon={X} title="Cerrar" onclick={onshut} />
</div>
<div class="file-body">
	{#if played}<Player {piece} post={played} />{/if}
	{#if one && post?.stats}
		<p class="much"><strong class="figures">{times(one.times)}</strong><span>lo normal. {verdict}</span></p>
		<div class="acts">
			<Button look="primary" icon={Repeat} label="Hacer segunda parte" onclick={() => { const id = desk.repeat(piece.id); if (id) void goto(`/estudio?pieza=${id}`); }} />
			<Button look="bordered" icon={Team} label="Comentar" onclick={() => (shell.consult = desk.aboutOf('salida', piece.id))} />
			<Button icon={PencilLine} label="Cambiar cifras" onclick={() => (shell.noting = piece.id)} />
		</div>
		<section class="file-part">
			<h3>En cada red</h3>
			<div class="nets" role="group" aria-label="Red">
				{#each one.posts as it (it.id)}<button type="button" class="toggle" aria-pressed={it === post} onclick={() => (picked = it.net)}><NetMark net={it.net} size={22} /><span class="figures">{brief(it.stats?.views ?? 0)}</span></button>{/each}
			</div>
			<dl>
				{#each figures as [name, much] (name)}<div><dt>{name}</dt><dd class="figures">{much}</dd></div>{/each}
			</dl>
			{#if pulse}<p class="quiet note">{pulse.past ? 'Ya pasó su mejor momento.' : pulse.hourly >= 1 ? `Gana ${plural(Math.round(pulse.hourly), 'vista', 'vistas')} por hora.` : 'Ya casi no gana vistas.'}</p>{/if}
			{#if post.stats.at || post.link}<p class="quiet note">{#if post.stats.at}{stop(`Cifras de ${moment(post.stats.at).toLowerCase()}`)}{/if}{#if post.link}{' '}<a href={post.link} target="_blank" rel="noopener noreferrer">Ver en {post.net}</a>{/if}</p>{/if}
		</section>
	{:else}
		<p class="quiet">Aún no sé cómo le fue: anota sus cifras y te lo digo.</p>
		<div class="acts"><Button look="primary" icon={PencilLine} label="Anotar cifras" onclick={() => (shell.noting = piece.id)} /></div>
	{/if}
	<section class="file-part">
		<h3>Lo que comentaron</h3>
		{#each said.slice(0, 3) as it (it.id)}<a class="told" href={at(`/comentarios?con=${it.id}`)}><strong>{it.who}</strong><span class="clamp2">{it.text}</span></a>{:else}<p class="quiet">No has traído ningún comentario de esta pieza.</p>{/each}
	</section>
</div>

<style>
	.art {
		flex: none;
		width: 3.75rem;
		margin-right: 0.75rem;
		overflow: hidden;
		border-radius: var(--round-sm);
	}
	.much {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& strong {
			flex: none;
			font-size: 2.5rem;
			font-stretch: 80%;
			font-weight: 750;
			letter-spacing: -0.02em;
			line-height: 1;
		}
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 1rem;
	}
	.nets {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	dl {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.75rem;
		margin-top: 0.875rem;
	}
	dt {
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1rem;
	}
	dd {
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.note {
		margin-top: 0.75rem;
		font-size: 0.8125rem;
		line-height: 1.25rem;

		& + & {
			margin-top: 0.125rem;
		}
		& a {
			color: var(--color-ink);
			text-decoration: underline;
			text-underline-offset: 0.2em;
		}
	}
	.told {
		display: grid;
		padding-block: 0.5rem;
		border-radius: var(--round-xs);
		font-size: 0.875rem;
		line-height: 1.3125rem;

		& + & {
			border-top: 1px solid var(--color-line);
		}
		& strong {
			font-weight: 600;
		}
		&:hover strong {
			text-decoration: underline;
			text-underline-offset: 0.2em;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
</style>
