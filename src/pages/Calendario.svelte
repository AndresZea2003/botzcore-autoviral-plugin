<script lang="ts">
	import { Button, Segments } from '@botzcore/ui';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import Lone from '../ui/Lone.svelte';
	import { desk } from '../desk/desk.svelte';
	import { bestOn, ownHour } from '../desk/craft';
	import { date, dayNamed, daysTo, hour, plural, upper } from '../desk/said';
	import type { Post } from '../desk/types';
	import Cover from '../ui/Cover.svelte';
	import Head from '../ui/Head.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import { shell } from '../ui/shell.svelte';
	import { addDays, midnight, monday } from '../ui/when';

	// Qué sale cada día, por semanas o por meses. Se arrastra de un día a otro, y lo que está listo sin fecha, desde abajo. En el teléfono se
	// elige el día arriba y se ve lo suyo.
	let view = $state<'semana' | 'mes'>('semana');
	let from = $state(midnight(Date.now()));
	const short = new Intl.DateTimeFormat('es-CO', { weekday: 'short' });
	const month = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' });
	const first = $derived.by(() => {
		if (view === 'semana') return monday(from);
		return monday(new Date(from).setDate(1));
	});
	const byDay = $derived.by(() => {
		const all = new Map<number, Post[]>();
		for (const one of [...desk.data.posts].sort((a, b) => a.at - b.at)) {
			const day = midnight(one.at);
			all.set(day, [...(all.get(day) ?? []), one]);
		}
		return all;
	});
	const days = $derived.by(() => {
		const here = new Date(from).getMonth();
		const end = view === 'semana' ? 7 : Math.ceil((Math.round((new Date(new Date(from).getFullYear(), here + 1, 1).getTime() - first) / 86_400_000)) / 7) * 7;
		return Array.from({ length: end }, (_, index) => {
			const at = addDays(first, index);
			return { at, away: daysTo(at), name: short.format(at).replace('.', ''), number: new Date(at).getDate(), out: view === 'mes' && new Date(at).getMonth() !== here, posts: byDay.get(at) ?? [] };
		});
	});
	const title = $derived(view === 'mes' ? upper(month.format(from).replace(' de ', ' ')) : `${date(days[0].at)} a ${date(days[6].at)}`);
	function go(by: number) {
		if (view === 'semana') from = addDays(from, by * 7);
		else {
			const day = new Date(from);
			from = midnight(new Date(day.getFullYear(), day.getMonth() + by, 1).getTime());
		}
	}
	const now = $derived(days.some((one) => !one.away && !one.out));
	/** Lo de un día, por piezas: una que sale en tres redes es una sola cosa, con sus tres horas. */
	const grouped = (posts: Post[]) => [...new Set(posts.map((one) => `${one.piece} ${!!one.done}`))].map((key) => posts.filter((one) => `${one.piece} ${!!one.done}` === key));
	/** El día que se ve en el teléfono. */
	const chosen = $derived(days.find((one) => one.at === midnight(from)) ?? days[0]);

	/** Lo que se lleva: algo ya programado, o una pieza sin fecha. */
	let carried = $state<{ posts?: string[]; piece?: string }>();
	let over = $state<number>();
	function drop(event: DragEvent, day: number) {
		event.preventDefault();
		const what = carried;
		carried = over = undefined;
		if (!what || daysTo(day) < 0) return;
		if (what.piece) shell.plan = { piece: what.piece, day };
		if (what.posts) desk.shiftAll(what.posts, day);
	}
	const idle = $derived(desk.idle);
	const slot = (day: number) => bestOn('TikTok', desk.data.posts, day);
	const openPost = (one: Post) => (one.done ? shell.open(one.piece) : (shell.plan = { piece: one.piece }));
</script>

{#snippet card(posts: Post[])}
	{@const one = posts[0]}
	{@const piece = desk.piece(one.piece)}
	{#if piece}
		<button type="button" class={['post', { gone: one.done, lifted: carried?.posts?.includes(one.id) }]} title={one.done ? 'Ver cómo le fue' : 'Cambiar cuándo sale'} draggable={!one.done && !shell.phone.current} ondragstart={(event) => { event.dataTransfer?.setData('text/plain', one.id); carried = { posts: posts.map((it) => it.id) }; }} ondragend={() => (carried = over = undefined)} onclick={() => openPost(one)}>
			<span class="art"><Cover cover={piece.cover} /></span>
			<span class="told">
				<strong class="clamp2">{piece.title}</strong>
				{#each posts as it (it.id)}<span class="at"><NetMark net={it.net} size={16} /><span class="figures">{hour(it.at)}</span></span>{/each}
			</span>
		</button>
	{/if}
{/snippet}

{#snippet free(day: number)}
	<button type="button" class="slot" onclick={() => (shell.plan = { day })}><Plus size={15} strokeWidth={2} /><span>{ownHour('TikTok', desk.data.posts) !== undefined ? 'Tu mejor hora' : 'Buena hora'}:{' '}<br /><strong class="figures">{hour(slot(day))}</strong></span></button>
{/snippet}

<div class="scroll">
	<div class="page">
		<Head title="Calendario" group="Publicar">
			<span class="by-top"><Button look="primary" size="small" icon={CalendarPlus} label="Programar" onclick={() => (shell.plan = {})} /></span>
		</Head>
		<div class="bar">
			<button type="button" class="tool" aria-label="Anterior" title="Anterior" onclick={() => go(-1)}><ChevronLeft size={18} strokeWidth={1.75} /></button>
			<button type="button" class="tool" aria-label="Siguiente" title="Siguiente" onclick={() => go(1)}><ChevronRight size={18} strokeWidth={1.75} /></button>
			<h2 class="part-title">{title}</h2>
			{#if !now || (shell.phone.current && chosen.away)}<Button size="small" label="Hoy" onclick={() => (from = midnight(Date.now()))} />{/if}
			<span class="which"><Lone><Segments bind:value={view} options={[{ value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mes' }]} label="Cuánto se ve" size="small" /></Lone></span>
		</div>

		{#if shell.phone.current}
			<div class={['strip', view]} role="group" aria-label="Día">
				{#each days as day, at (day.at)}
					<button type="button" class={{ out: day.out, today: !day.away }} aria-pressed={day.at === chosen.at} aria-label="{dayNamed(day.at)}: {plural(day.posts.length, 'publicación', 'publicaciones')}" onclick={() => (from = day.at)}>
						{#if at < 7}<span class="quiet">{day.name[0].toUpperCase()}</span>{/if}<span class="number figures">{day.number}</span><span class="pips">{#each day.posts.slice(0, 3) as one (one.id)}<i class={{ done: one.done }}></i>{/each}</span>
					</button>
				{/each}
			</div>
			<h2 class="part-title named">{chosen.away === 0 ? 'Hoy' : upper(dayNamed(chosen.at))}</h2>
			<div class="column">
				{#each grouped(chosen.posts) as posts (posts[0].id)}{@render card(posts)}{/each}
				{#if chosen.away >= 0 && !chosen.posts.some((one) => !one.done)}{@render free(chosen.at)}{:else if !chosen.posts.length}<p class="quiet">Nada ese día.</p>{/if}
			</div>
		{:else}
			<ol class={['sheet grid', view]}>
				{#each days as day (day.at)}
					<li
						class={{ today: !day.away, past: day.away < 0, out: day.out, over: over === day.at }}
						ondragover={(event) => carried && day.away >= 0 && (event.preventDefault(), (over = day.at))}
						ondragleave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && over === day.at && (over = undefined)}
						ondrop={(event) => drop(event, day.at)}
					>
						<div class="day"><span class="quiet">{day.name}</span><span class="number figures">{day.number}</span></div>
						{#if view === 'semana'}
							{#each grouped(day.posts) as posts (posts[0].id)}{@render card(posts)}{/each}
							{#if day.away >= 0 && !day.posts.some((one) => !one.done)}{@render free(day.at)}{/if}
						{:else}
							{#each grouped(day.posts).slice(0, 3) as posts (posts[0].id)}
								{@const one = posts[0]}
								{@const piece = desk.piece(one.piece)}
								{#if piece}<button type="button" class={['small', { gone: one.done }]} title="{hour(one.at)}. {piece.title}" draggable={!one.done} ondragstart={(event) => { event.dataTransfer?.setData('text/plain', one.id); carried = { posts: posts.map((it) => it.id) }; }} ondragend={() => (carried = over = undefined)} onclick={() => openPost(one)}><span class="mini"><Cover cover={piece.cover} /></span><span class="lines-of"><span class="cut">{piece.title}</span><span class="marks">{#each posts as it (it.id)}<NetMark net={it.net} size={14} />{/each}</span></span></button>{/if}
							{/each}
							{#if grouped(day.posts).length > 3}<button type="button" class="lead-to quiet more" onclick={() => ((view = 'semana'), (from = day.at))}>{grouped(day.posts).length - 3} más</button>{/if}
							{#if day.away >= 0}<button type="button" class="tool put" aria-label="Programar algo el {dayNamed(day.at)}" title="Programar algo" onclick={() => (shell.plan = { day: day.at })}><Plus size={15} strokeWidth={2} /></button>{/if}
						{/if}
					</li>
				{/each}
			</ol>
		{/if}

		{#if idle.length}
			<section aria-labelledby="sin-fecha">
				<h2 class="part-title" id="sin-fecha">Listas sin fecha <span class="quiet figures">{idle.length}</span></h2>
				<ul class="idle">
					{#each idle as one (one.id)}
						<li><button type="button" class="sheet" draggable={!shell.phone.current} ondragstart={(event) => { event.dataTransfer?.setData('text/plain', one.id); carried = { piece: one.id }; }} ondragend={() => (carried = over = undefined)} onclick={() => (shell.plan = { piece: one.id })}>
							<span class="art"><Cover cover={one.cover} /></span>
							<span class="lines-of"><strong class="clamp2">{one.title}</strong><span class="marks">{#each one.versions as it (it.net)}<NetMark net={it.net} size={16} />{/each}</span></span>
							<CalendarPlus size={18} strokeWidth={1.75} />
						</button></li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>

<style>
	.bar {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		margin-bottom: 0.75rem;

		& h2 {
			margin-inline: 0.375rem 0.5rem;
		}
	}
	.which {
		margin-left: auto;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		overflow: hidden;

		& > li {
			position: relative;
			display: flex;
			flex-direction: column;
			gap: 0.375rem;
			min-width: 0;
			padding: 0.5rem;
			border-top: 1px solid var(--color-line);
			border-left: 1px solid var(--color-line);
			transition: background-color 180ms var(--ease-fluid);

			&:nth-child(7n + 1) {
				border-left: 0;
			}
			&:nth-child(-n + 7) {
				border-top: 0;
			}
			&.past {
				background-color: color-mix(in oklab, var(--color-ink) 3%, transparent);
			}
			&.over {
				background-color: color-mix(in oklab, var(--color-ink) 10%, transparent);
			}
		}
		&.semana > li {
			min-height: 25rem;
		}
		&.mes > li {
			gap: 0.125rem;
			min-height: 7.5rem;
			padding: 0.375rem;
		}
		&.mes > li:nth-child(n + 8) .day > .quiet {
			display: none;
		}
	}
	.out .number,
	.out .small {
		opacity: 0.55;
	}
	.day {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 1.75rem;
		padding-inline: 0.25rem 0;
		text-transform: capitalize;
	}
	.mes .day {
		justify-content: space-between;

		& .number {
			margin-left: auto;
		}
	}
	.number {
		display: grid;
		place-items: center;
		min-width: 1.75rem;
		height: 1.75rem;
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.today .number {
		border-radius: 999px;
		background-color: var(--accent);
		color: var(--on-accent);
	}
	.post {
		container-type: inline-size;
		display: grid;
		gap: 0.5rem;
		width: 100%;
		padding: 0.375rem 0.375rem 0.5rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 5%, var(--color-card));
		text-align: left;
		cursor: pointer;
		transition:
			background-color 180ms var(--ease-fluid),
			opacity 180ms var(--ease-fluid);

		&[draggable='true'] {
			cursor: grab;
		}
		&.lifted {
			opacity: 0.4;
		}
		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 9%, var(--color-card));
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -1px;
		}
		& .art {
			overflow: hidden;
			border-radius: var(--round-sm);
		}
		& strong {
			margin-bottom: 0.125rem;
			font-size: 0.8125rem;
			font-weight: 600;
			line-height: 1.0625rem;
		}
	}
	.told {
		display: grid;
		gap: 0.1875rem;
		min-width: 0;
	}
	.at {
		display: flex;
		align-items: center;
		gap: 0.3125rem;
		font-size: 0.75rem;
		font-weight: 550;
		white-space: nowrap;

		& .quiet {
			margin-left: auto;
			font-weight: 450;
		}
	}
	/* Con la ficha abierta al lado, el día se queda en su hora: las vistas están en la ficha. */
	@container (width < 7rem) {
		.at .quiet {
			display: none;
		}
	}
	.mini {
		flex: none;
		width: 1.625rem;
		overflow: hidden;
		border-radius: var(--round-xs);
	}
	.slot {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		padding: 0.75rem 0.25rem;
		border: 1px dashed var(--color-line-strong);
		border-radius: var(--round-md);
		color: var(--color-muted);
		font-size: 0.75rem;
		line-height: 1.125rem;
		text-align: center;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		& strong {
			font-weight: 600;
		}
		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	.small {
		display: flex;
		align-items: center;
		gap: 0.3125rem;
		min-width: 0;
		min-height: 2.5rem;
		padding: 0.125rem 0.25rem;
		border-radius: var(--round-xs);
		font-size: 0.75rem;
		text-align: left;
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
		&.gone {
			color: var(--color-muted);
		}
	}
	.more {
		justify-self: start;
		align-self: start;
		padding-left: 0.25rem;
		font-size: 0.75rem;
	}
	.put {
		position: absolute;
		right: 0.25rem;
		bottom: 0.25rem;
		opacity: 0;

		li:hover > &,
		&:focus-visible {
			opacity: 1;
		}
	}
	section {
		margin-top: 1.75rem;

		& h2 {
			margin-bottom: 0.625rem;
		}
	}
	.idle {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: 0.75rem;

		& button {
			display: flex;
			align-items: center;
			gap: 0.75rem;
			width: 100%;
			padding: 0.5rem 1rem 0.5rem 0.5rem;
			text-align: left;
			cursor: pointer;

			&[draggable='true'] {
				cursor: grab;
			}
			&:hover {
				background-color: color-mix(in oklab, var(--color-ink) 4%, var(--color-card));
			}
			&:focus-visible {
				outline: 2px solid var(--color-ink);
			}
		}
		& .art {
			flex: none;
			width: 3.25rem;
			overflow: hidden;
			border-radius: var(--round-sm);
		}
		& .marks {
			margin-top: 0.25rem;
		}
	}
	.hint {
		margin-top: 0.625rem;
	}
	@media (width < 48rem) {
		.strip {
			display: grid;
			grid-template-columns: repeat(7, 1fr);
			margin-bottom: 1.125rem;

			& button {
				display: grid;
				justify-items: center;
				gap: 0.125rem;
				padding-block: 0.25rem;
				border-radius: var(--round-md);
				cursor: pointer;
			}
			& .out {
				opacity: 0.45;
			}
			& .number {
				width: 2.5rem;
				height: 2.5rem;
				border-radius: 50%;
				font-size: 1.0625rem;
				transition: background-color 200ms var(--ease-fluid);
			}
			& .today .number {
				background: none;
				box-shadow: inset 0 0 0 1.5px var(--color-ink);
				color: inherit;
			}
			& [aria-pressed='true'] .number {
				background-color: var(--accent);
				box-shadow: none;
				color: var(--on-accent);
			}
		}
		.pips {
			display: flex;
			gap: 0.1875rem;
			height: 0.3125rem;

			& i {
				width: 0.3125rem;
				height: 0.3125rem;
				border-radius: 50%;
				background-color: var(--color-ink);

				&.done {
					background-color: var(--color-line-strong);
				}
			}
		}
		.named {
			margin-bottom: 0.625rem;
		}
		.column {
			display: grid;
			gap: 0.625rem;
		}
		.post {
			background-color: var(--color-card);

			grid-template-columns: 5.5rem minmax(0, 1fr);
			gap: 0.875rem;
			padding: 0.625rem;

			& strong {
				font-size: 1.0625rem;
				line-height: 1.375rem;
			}
			& .at,
			& .quiet {
				font-size: 0.875rem;
			}
		}
		.told {
			align-content: center;
		}
		.slot {
			flex-direction: row;
			min-height: 4rem;
			font-size: 0.9375rem;

			& br {
				display: none;
			}
		}
	}
</style>
