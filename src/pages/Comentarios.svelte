<script lang="ts">
	import { ago, Blank, Button, SearchField } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { given } from '../shell/given.svelte';
	import { desk } from '../desk/desk.svelte';
	import { type Comment } from '../desk/types';
	import CommentView from '../ui/CommentView.svelte';
	import Face from '../ui/Face.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import { plain } from '../ui/plain';
	import { asks, send } from '../ui/sending';
	import Download from '@lucide/svelte/icons/download';
	import { Few } from '../ui/few.svelte';
	import More from '../ui/More.svelte';
	import { shell } from '../ui/shell.svelte';
	import { slide } from '../ui/slide';
	import { groups } from '../ui/ways';
	import { at, page } from '../shell/route.svelte';

	// Lo que escribe la gente, que la persona trae de sus redes, en una sola lista: primero lo que espera. Al lado, lo que se está atendiendo.
	const cuts = [
		{ value: 'pendientes', label: 'Sin atender', has: (one: Comment) => !one.done, none: 'Todo atendido' },
		{ value: 'preguntas', label: 'Preguntas', has: (one: Comment) => one.kind === 'pregunta', none: 'Sin preguntas' },
		{ value: 'colaboraciones', label: 'Colaboraciones', has: (one: Comment) => one.kind === 'colaboracion', none: 'Sin colaboraciones' },
		{ value: 'privados', label: 'Privados', has: (one: Comment) => !!one.private, none: 'Sin mensajes privados' },
		{ value: 'todo', label: 'Todo', has: () => true, none: 'Nadie ha escrito' }
	];
	let which = $state('pendientes');
	const cut = $derived(cuts.find((one) => one.value === which)!);
	let asked = $state('');
	const con = $derived(page.url.searchParams.get('con'));
	const chosen = $derived(desk.comment(con));
	let width = $state(0);
	const both = $derived(width >= 704);
	const listed = $derived.by(() => {
		const words = plain(asked).split(/\s+/).filter(Boolean);
		// El que está abierto sigue en la lista aunque ya se haya contestado: que no se vaya de debajo de la mano.
		return desk.comments.filter((one) => (cut.has(one) || (one.id === con && which === 'pendientes')) && words.every((word) => plain(`${one.who} ${one.text} ${one.net} ${desk.piece(one.piece)?.title ?? ''}`).includes(word)));
	});
	const some = new Few(() => listed, 30);
	const open = $derived(chosen ? chosen : both ? listed[0] : undefined);
	/** Mientras se va, lo de antes: a lo que se desliza hacia fuera aún le preguntan por ello. */
	let was: typeof open;
	const kept = $derived((was = open ?? was));
	const ways = $derived(groups(desk).find((one) => one.name === 'Publicar')!.ways);
	const bring = () => send({ ask: asks[0].ask });
</script>

<div class="inbox" bind:clientWidth={width}>
	{#if !desk.comments.length}
		<div class="nothing"><Blank title="Aún no hay comentarios">Que un bot traiga los nuevos de tus redes, o pega aquí uno que quieras contestar.{#snippet actions()}<Button look="primary" icon={Download} label="Traer de tus redes" onclick={bring} /><Button look="bordered" icon={Plus} label="Pegar uno" onclick={() => (shell.pasting = true)} />{/snippet}</Blank></div>
	{:else}
		<div class="sheet window">
			<div class={['list', { away: !both && open && !shell.phone.current }]} inert={!both && !!open}>
				<header>
					{#if shell.phone.current}<nav class="kinds" aria-label="Publicar">{#each ways as way (way.href)}<a class="chip" href={at(way.href)} aria-current={way.href === '/comentarios' ? 'page' : undefined}>{way.name}{#if way.badge && way.many}<span class="figures">{way.many}</span>{/if}</a>{/each}</nav>{/if}
					<div class="titled"><h1 class="page-title">Comentarios</h1><span class="by-top"><Button size="small" icon={Download} aria-label="Traer de tus redes" title="Traer de tus redes" onclick={bring} /><Button size="small" icon={Plus} aria-label="Pegar uno" title="Pegar uno" onclick={() => (shell.pasting = true)} /></span></div>
					<SearchField bind:value={asked} label="Buscar comentarios" placeholder="Buscar a alguien o algo dicho" />
					<div class="kinds" role="group" aria-label="Cuáles se ven">
						{#each cuts as one (one.value)}
							{@const many = one.value === 'todo' ? 0 : desk.comments.filter((it) => !it.done && one.has(it)).length}
							<button type="button" class="chip" aria-pressed={which === one.value} onclick={() => (which = one.value)}>{one.label}{#if many}<span class="figures">{many}</span>{/if}</button>
						{/each}
					</div>
				</header>
				<ul>
					{#each some.list as one (one.id)}
						<li>
							<a href={at(`/comentarios?con=${one.id}`)} class={{ current: open === one, unread: !one.done }} aria-current={open === one ? 'true' : undefined}>
								<span class="who"><Face who="alguien" name={one.who} size={44} /><span class="from"><NetMark net={one.net} size={18} /></span></span>
								<span class="what">
									<span class="top"><span class="name cut">{one.who}</span><time datetime={new Date(one.at).toISOString()}>{ago(one.at, Date.now()).replace('hace ', '')}</time></span>
									<span class="said clamp2">{one.text}</span>
									{#if one.done || desk.draftFor(one.id)}<span class="under"><span class="quiet cut">{one.done ? (one.answers.length ? `Contestó ${desk.nameOf(one.answers.at(-1)!.by).replace('Tú', 'tú')}`.replace('Contestó tú', 'Contestaste tú') : 'Atendido') : ''}</span>{#if desk.draftFor(one.id)}<span class="waits">Por aprobar</span>{/if}</span>{/if}
								</span>
							</a>
						</li>
					{:else}
						<li><Blank small title={asked.trim() ? `Nada con «${asked.trim()}»` : cut.none}>{asked.trim() ? 'Busca por nombre, red o algo que se haya dicho.' : 'Lo que traigas aparecerá aquí.'}</Blank></li>
					{/each}
					<More of={some} />
				</ul>
			</div>
			{#if open}
				<div class="open" transition:slide={shell.phone.current}>{#key kept!.id}<CommentView comment={kept!} />{/key}</div>
			{:else if both}
				<div class="open nothing"><Blank title="Nada por contestar">Trae un comentario y lo verás aquí.</Blank></div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.titled {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.said {
		font-size: 0.875rem;
		line-height: 1.1875rem;
	}
	.under .quiet {
		flex: 1;
		font-size: 0.75rem;
	}
	.unread .said {
		font-weight: 550;
	}
	li a {
		align-items: flex-start !important;
	}
	@media (width < 48rem) {
		li a .what {
			padding-block: 0.75rem;
		}
		li a .who {
			margin-top: 0.75rem;
		}
	}
</style>
