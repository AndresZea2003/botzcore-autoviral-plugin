<script lang="ts">
	import { ago, Blank, Button } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import { fade, slide } from 'svelte/transition';
	import { desk } from '../desk/desk.svelte';
	import { daysTo, moment, plural, today } from '../desk/said';
	import { stageName, type Proposal as Asked } from '../desk/types';
	import Agenda from '../ui/Agenda.svelte';
	import { errands } from '../desk/errands.svelte';
	import Errand from '../ui/Errand.svelte';
	import Due from '../ui/Due.svelte';
	import Cover from '../ui/Cover.svelte';
	import Face from '../ui/Face.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import Panel from '../ui/Panel.svelte';
	import Proposal from '../ui/Proposal.svelte';
	import { shell } from '../ui/shell.svelte';
	import { at } from '../shell/route.svelte';

	// Por donde se empieza el día, en pisos que miden lo mismo de ancho. Lo primero son las tareas de la persona. Después, lo que los
	// bots le proponen: a un lado todo lo que espera, y al otro, lo elegido. Al final, qué sale pronto y a quién contestar. En el
	// teléfono, uno debajo de otro.
	let width = $state(0);
	const wide = $derived(width >= 832);
	/** Cuántas caben en un recuadro sin que se haga más largo que los de su lado. */
	const fits = 4;
	const waiting = $derived([...desk.data.proposals].sort((a, b) => b.at - a.at));
	let picked = $state<string>();
	/** La que está abierta: la que se eligió, o la primera. Al decidir una, se abre la siguiente. */
	const shown = $derived((waiting.find((one) => one.id === picked) ?? waiting[0])?.id);

	const soon = $derived(desk.soon);
	/** Lo que sale en la semana: cada pieza una vez, con sus redes, a la hora de la primera. */
	const coming = $derived([...Map.groupBy(desk.coming.filter((one) => one.at > desk.now && daysTo(one.at) <= 7), (one) => one.piece)].map(([piece, posts]) => ({ piece, at: Math.min(...posts.map((one) => one.at)), nets: posts.map((one) => one.net) })));
	/** A quién hay que contestar. Los que tienen una respuesta por aprobar ya están entre lo que se decide. */
	const people = $derived(desk.waiting.filter((one) => !desk.draftFor(one.id)));

	const title = $derived(
		desk.overdue.length ? `Toca publicar ${plural(desk.overdue.length, 'cosa', 'cosas')}`
		: soon.length ? `Tienes ${plural(soon.length, 'tarea pendiente', 'tareas pendientes')}`
		: waiting.length ? `${plural(waiting.length, 'cosa espera', 'cosas esperan')} tu visto bueno`
		: people.length ? `${plural(people.length, 'persona espera', 'personas esperan')} tu respuesta`
		: 'Todo al día'
	);
	const pieceOf = (one: Asked) => ('piece' in one ? desk.piece(one.piece)?.title : undefined);
	const whatOf = (one: Asked) =>
		one.does === 'publicar' ? `Programar «${pieceOf(one) ?? 'una pieza'}»`
		: one.does === 'responder' ? `Responder a ${desk.comment(one.comment)?.who ?? 'un comentario'}`
		: one.does === 'guion' ? `Guion de «${pieceOf(one) ?? 'una pieza'}»`
		: one.does === 'textos' ? `Textos de «${pieceOf(one) ?? 'una pieza'}»`
		: one.does === 'idea' ? `Idea: ${one.idea.title}`
		: one.does === 'mover' ? `Pasar «${pieceOf(one) ?? 'una pieza'}» a ${stageName(one.to)}`
		: one.does === 'portada' ? `Miniatura de «${pieceOf(one) ?? 'una pieza'}»`
		: one.does === 'plan' ? 'Plan para crecer'
		: one.does === 'red' ? `Entrar en ${one.net}`
		: one.does === 'tarea' ? one.task : one.rule;
	const whose = (one: Asked) =>
		one.does === 'publicar' ? new Intl.ListFormat('es').format(one.posts.map((it) => it.net))
		: one.does === 'responder' ? (desk.comment(one.comment)?.net ?? '')
		: one.does === 'guion' || one.does === 'textos' ? 'para usar en el estudio'
		: one.does === 'portada' ? 'para elegir' : one.does === 'plan' ? 'para tus resultados'
		: one.does === 'red' ? 'para un encargo'
		: one.does === 'idea' ? 'para tus ideas' : one.does === 'tarea' ? 'para tus tareas' : one.does === 'marca' ? 'para tu marca' : 'en el tablero';
	const empty = $derived(!desk.data.pieces.length && !desk.data.ideas.length && !desk.bots.length && !desk.data.tasks.length);
</script>

{#if empty}
	<div class="nothing"><Blank title="Tu canal está por estrenar">Empieza por una pieza, o suma un bot de botzcore que te ayude.{#snippet actions()}<Button look="primary" label="Nueva pieza" onclick={() => (shell.piece = {})} /><Button look="bordered" label="Sumar un bot" onclick={() => (shell.making = 'bot')} />{/snippet}</Blank></div>
{:else}
<div class="scroll" bind:clientWidth={width}>
	<div class="column">
		<header class="top">
			<h1 class="page-title">{title}</h1>
			<p class="quiet">{today()}</p>
		</header>

		{#if errands.asked}<Errand />{/if}
		<Due />
		<Agenda />

		{#if waiting.length}
			<h2 class="part-title apart">Esperan tu visto bueno <span class="quiet figures">{waiting.length}</span></h2>
			<section class={['decide', { wide: wide && waiting.length > 1 }]} aria-label="Esperan tu visto bueno">
				<ul class={['waiting', { sheet: wide && waiting.length > 1 }]}>
					{#each waiting as proposal (proposal.id)}
						{@const on = proposal.id === shown}
						<li out:slide={eased(260)}>
							{#if on && !(wide && waiting.length > 1)}
								<div in:slide={eased(260)}><Proposal {proposal} /></div>
							{:else}
								<button type="button" class={['folded', { on, sheet: !wide }]} aria-pressed={wide ? on : undefined} aria-expanded={wide ? undefined : false} onclick={() => (picked = proposal.id)}>
									<Face who={proposal.bot} size={34} />
									<span class="lines-of">
										<strong class="cut">{whatOf(proposal)}</strong>
										<span class="quiet cut">{desk.nameOf(proposal.bot)}, {whose(proposal)}</span>
									</span>
									<time class="quiet" datetime={new Date(proposal.at).toISOString()}>{ago(proposal.at, Date.now()).replace('hace ', '')}</time>
								</button>
							{/if}
						</li>
					{/each}
				</ul>
				{#if wide && waiting.length > 1}
					{@const now = waiting.find((one) => one.id === shown)}
					{#if now}{#key now.id}<div class="chosen" in:fade={{ duration: 180 }}><Proposal proposal={now} whole /></div>{/key}{/if}
				{/if}
			</section>
		{/if}

		<div class="halves">
			<Panel name="Sale pronto" many={coming.length} none="No hay nada programado para esta semana." more={{ href: '/calendario', label: 'Ver calendario' }}>
				<ul class="rows">
					{#each coming.slice(0, fits) as post (post.piece)}
						{@const piece = desk.piece(post.piece)}
						{#if piece}<li><button type="button" onclick={() => shell.open(piece.id)}>
							<span class="mini"><Cover cover={piece.cover} /></span>
							<span class="lines-of"><strong class="cut">{piece.title}</strong><span class="quiet cut">{moment(post.at)}</span></span>
							<span class="nets">{#each post.nets as net (net)}<NetMark {net} size={18} />{/each}</span>
						</button></li>{/if}
					{/each}
				</ul>
			</Panel>
			<Panel name="Contesta tú" many={people.length} none="Nadie espera tu respuesta." more={{ href: '/comentarios', label: 'Ver comentarios' }}>
				<ul class="rows">
					{#each people.slice(0, fits) as one (one.id)}
						<li><a href={at(`/comentarios?con=${one.id}`)}>
							<span class="who"><Face who="alguien" name={one.who} size={36} /><span class="from"><NetMark net={one.net} size={15} /></span></span>
							<span class="lines-of"><strong class="cut">{one.who}</strong><span class="quiet cut">{one.text}</span></span>
							<time class="end" datetime={new Date(one.at).toISOString()}>{ago(one.at, Date.now()).replace('hace ', '')}</time>
						</a></li>
					{/each}
				</ul>
			</Panel>
		</div>

	</div>
</div>
{/if}

<style>
	.column {
		display: grid;
		gap: 1rem;
		max-width: 74rem;
		margin-inline: auto;
		padding: 1.5rem 1.5rem 4rem;
	}
	.top {
		margin-bottom: 0.5rem;

		& p {
			margin-top: 0.25rem;
		}
	}
	.waiting:not(.sheet) {
		display: grid;
		gap: 0.625rem;
	}
	/* Las dos mitades miden lo mismo, haya las que haya y se elija la que se elija. */
	.decide.wide {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		height: 23rem;

		& .waiting {
			min-height: 0;
			padding: 0.375rem;
			overflow-y: auto;
			overscroll-behavior: contain;
			scrollbar-width: none;
		}
		& .chosen {
			min-height: 0;
		}
	}
	.apart {
		margin: 0.75rem 0 -0.375rem;
	}
	.folded {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: 3.5rem;
		padding: 0.5rem 0.75rem;
		border-radius: var(--round-md);
		text-align: left;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&.on {
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
		}
		&.sheet {
			border-radius: var(--radius);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	time {
		flex: none;
		font-size: 0.75rem;
	}
	.mini {
		flex: none;
		width: 2rem;
		overflow: hidden;
		border-radius: var(--round-xs);
	}
	.nets {
		display: flex;
		flex: none;
		gap: 0.25rem;
	}
	.who {
		position: relative;
		flex: none;
	}
	.from {
		position: absolute;
		right: -3px;
		bottom: -3px;
		border: 2px solid var(--color-card);
		border-radius: 50%;
	}
	@media (width < 48rem) {
		.column {
			gap: 0.875rem;
		}
		.folded {
			min-height: 4rem;
		}
		.mini {
			width: 2.5rem;
		}
	}
</style>
