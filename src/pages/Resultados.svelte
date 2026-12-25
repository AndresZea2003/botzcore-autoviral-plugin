<script lang="ts">
	import { Blank, Button, Select } from '@botzcore/ui';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import PencilLine from '@lucide/svelte/icons/pencil-line';
	import Repeat from '@lucide/svelte/icons/repeat-2';
	import Clapperboard from '@lucide/svelte/icons/clapperboard';
	import { desk } from '../desk/desk.svelte';
	import { bestOpening, bestSeries, hoursOf, strongest } from '../desk/lessons';
	import { brief, count, date, hour, oclock, plural, share, times } from '../desk/said';
	import { nets, type Net } from '../desk/types';
	import Cover from '../ui/Cover.svelte';
	import Growth from '../ui/Growth.svelte';
	import Head from '../ui/Head.svelte';
	import Month from '../ui/Month.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import { shell } from '../ui/shell.svelte';
	import { given } from '../shell/given.svelte';
	import { at as to, goto } from '../shell/route.svelte';

	// Los números, empezando por lo que dicen que se haga: qué repetir, a qué hora y cómo empezar. Debajo, de dónde sale: cada publicación
	// frente a lo normal del canal, las horas, y las redes.
	const all = $derived(desk.outcomes);
	/** Lo que ya salió y aún no dice cómo le fue. */
	const blanks = $derived(desk.out.filter((one) => !desk.outcomeOf(one.piece.id)));
	const series = $derived(bestSeries(all, desk.data.kit.series));
	const opening = $derived(bestOpening(all));
	const strong = $derived(strongest(desk.data.posts));
	const at = (one: number) => hour(new Date().setHours(one, 0, 0, 0));

	let order = $state<'fecha' | 'vistas' | 'guardados'>('fecha');
	const ranked = $derived([...all].sort((a, b) => (order === 'vistas' ? b.views - a.views : order === 'guardados' ? b.saves / Math.max(1, b.views) - a.saves / Math.max(1, a.views) : b.at - a.at)));
	const most = $derived(Math.max(1, ...all.map((one) => one.views)));

	let net = $state<Net | 'todas'>('todas');
	const hours = $derived(hoursOf(desk.data.posts, net === 'todas' ? undefined : net));
	const top = $derived([...hours].sort((a, b) => b.views - a.views)[0]);
	const mean = (all: number[]) => (all.length ? all.reduce((a, b) => a + b, 0) / all.length : undefined);
	const used = $derived(nets.filter((one) => desk.data.posts.some((it) => it.net === one.value && it.stats)));
	const table = $derived(used.map(({ value }) => {
		const posts = desk.data.posts.filter((one) => one.net === value && one.stats);
		const sum = (key: 'views' | 'saves' | 'follows') => posts.reduce((all, one) => all + one.stats![key], 0);
		return { net: value, many: posts.length, views: sum('views'), saves: sum('saves'), follows: sum('follows'), kept: mean(posts.flatMap((one) => one.stats!.kept ?? [])) };
	}).sort((a, b) => b.views - a.views));
	function again(piece: string) {
		const id = desk.repeat(piece);
		if (id) void goto(`/estudio?pieza=${id}`);
	}
	function more(name: string) {
		const ink = desk.data.kit.series.find((one) => one.name === name)?.ink ?? 'papel';
		const id = desk.start({ title: `${name}: siguiente`, series: name, cover: { words: name, ink, motif: 'nada' } });
		void goto(`/estudio?pieza=${id}`);
	}
</script>

{#snippet missing()}
	{#if blanks.length}
		<section class="sheet part" aria-labelledby="sin-cifras">
			<header><div><h2 class="part-title" id="sin-cifras">Sin cifras</h2></div></header>
			<ul class="posts">
				{#each blanks as one (one.piece.id)}
					<li class="blank"><span class="art"><Cover cover={one.piece.cover} /></span><span class="lines-of"><strong class="cut">{one.piece.title}</strong><span class="quiet cut">{date(one.at)}</span></span><Button size="small" look="bordered" icon={PencilLine} label="Anotar" onclick={() => (shell.noting = one.piece.id)} /></li>
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

<div class="scroll">
	<div class="page">
		<Head title="Resultados" group="Publicar" />
		{#if !all.length}
			<div class="sheet none"><Blank title="Todavía no hay cifras">{given.name} aún no se conecta con tus redes: las cifras las anotas tú, copiadas de cada una, y aquí verás qué vale la pena repetir.{#snippet actions()}{#if !desk.out.length}<Button look="primary" label="Ir al calendario" href={to('/calendario')} />{/if}{/snippet}</Blank></div>
			{#if desk.out.length}{@render missing()}{/if}
			<Growth />
		{:else}
			<Month />
			<Growth />
			{@render missing()}
			{#if series || strong || opening}<section aria-label="Qué repetir">
				<ul class="thirds">
					{#if series}
						<li class="sheet lesson">
							<p class="quiet">Repite esta serie</p>
							<h2>{series.name}</h2>
							<p class="why">Va a <strong class="figures">{times(series.times)}</strong> lo normal.</p>
							<Button look="primary" icon={Clapperboard} label="Hacer otro" onclick={() => more(series.name)} />
						</li>
					{/if}
					{#if strong}
						<li class="sheet lesson">
							<p class="quiet">Sal a esta hora</p>
							<h2 class="figures">{at(strong.hour)}</h2>
							<p class="why">Cuando más te ven en {strong.net}.</p>
							<Button look="bordered" icon={CalendarPlus} label="Programar algo" onclick={() => (shell.plan = {})} />
						</li>
					{/if}
					{#if opening}
						<li class="sheet lesson">
							<p class="quiet">Empieza así</p>
							<h2 class="clamp2">«{opening.piece.hook}»</h2>
							<p class="why">Se vio el <strong class="figures">{share(opening.kept!)}</strong> del video.</p>
							<Button look="bordered" icon={Repeat} label="Segunda parte" onclick={() => again(opening.piece.id)} />
						</li>
					{/if}
				</ul>
			</section>{/if}

			<section class="sheet part" aria-labelledby="publicado">
				<header>
					<div><h2 class="part-title" id="publicado">Lo publicado</h2><p class="quiet">La línea es lo normal: {brief(desk.normal)}</p></div>
					<div class="pick"><Select bind:value={order} options={[{ value: 'fecha', label: 'Lo último' }, { value: 'vistas', label: 'Lo más visto' }, { value: 'guardados', label: 'Lo más guardado' }]} label="En qué orden" /></div>
				</header>
				<ul class="posts">
					{#each ranked as one (one.piece.id)}
						<li><button type="button" class={{ current: shell.out === one.piece.id }} onclick={() => shell.show(one.piece.id)}>
							<span class="art"><Cover cover={one.piece.cover} /></span>
							<span class="lines-of"><strong class="cut">{one.piece.title}</strong><span class="quiet cut">{date(one.at)}{one.piece.series ? `, ${one.piece.series}` : ''}</span></span>
							<span class="plot" title="{count(one.views)} vistas, {times(one.times)} lo normal"><span class={['fill', { up: one.times >= 1.6 }]} style:width="{(one.views / most) * 100}%"></span><span class="normal" style:left="{(desk.normal / most) * 100}%"></span></span>
							<span class="figures much"><strong>{brief(one.views)}</strong><span class="quiet">{order === 'guardados' ? `${((one.saves / Math.max(1, one.views)) * 100).toFixed(1).replace('.', ',')} % guarda` : times(one.times)}</span></span>
						</button></li>
					{/each}
				</ul>
			</section>

			<div class="halves">
				<section class="sheet part" aria-labelledby="horas">
					<header>
						<div><h2 class="part-title" id="horas">A qué hora te ven más</h2>{#if top?.many === 1}<p class="quiet">Lo de las {at(top.hour)} fue una sola vez</p>{/if}</div>
						<div class="pick"><Select bind:value={net} options={[{ value: 'todas', label: 'Todas' }, ...used.map((one) => ({ value: one.value, label: one.value }))]} label="Red" /></div>
					</header>
					<ol class="hours">
						{#each hours as one (one.hour)}
							<li title="{at(one.hour)}: {count(Math.round(one.views))} vistas, en {plural(one.many, 'publicación', 'publicaciones')}">
								<span class="figures">{brief(one.views)}</span>
								<span class={['column', { up: one === top }]} style:height="{Math.max(2, (one.views / (top?.views || 1)) * 100)}%"></span>
								<span class="quiet figures">{oclock(one.hour)}</span>
							</li>
						{/each}
					</ol>
				</section>
				<section class="sheet part" aria-labelledby="redes">
					<header><div><h2 class="part-title" id="redes">En cada red</h2></div></header>
					<div class="wide"><table>
						<thead><tr><th scope="col">Red</th><th scope="col">Vistas</th><th scope="col">Guardados</th><th scope="col">Nuevos</th><th scope="col">Se ve</th></tr></thead>
						<tbody class="figures">{#each table as one (one.net)}<tr><th scope="row"><span><NetMark net={one.net} size={20} />{one.net}</span></th><td>{brief(one.views)}</td><td>{brief(one.saves)}</td><td>{brief(one.follows)}</td><td>{one.kept === undefined ? '–' : share(one.kept)}</td></tr>{/each}</tbody>
					</table></div>
				</section>
			</div>
		{/if}
	</div>
</div>

<style>
	.none,
	.none + .part {
		margin-bottom: 1rem;
	}
	section + section,
	.halves {
		margin-top: 1rem;
	}
	.halves section {
		margin-top: 0;
	}
	.lesson {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.375rem;
		padding: 1.125rem 1.25rem 1.25rem;

		& h2 {
			font-size: 1.75rem;
			font-stretch: 80%;
			font-weight: 750;
			letter-spacing: -0.015em;
			line-height: 1.9375rem;
			text-wrap: balance;
		}
		& > :global(.settings-button) {
			margin-top: auto;
		}
	}
	.why {
		margin-bottom: 0.75rem;
		font-size: 0.875rem;
		line-height: 1.3125rem;
		text-wrap: pretty;
	}
	.part {
		padding: 1rem 0.5rem 0.625rem;

		& > header {
			display: flex;
			align-items: flex-start;
			justify-content: space-between;
			gap: 1rem;
			min-height: 2.75rem;
			margin-bottom: 0.75rem;
			padding-inline: 0.75rem;
		}
	}
	.pick {
		flex: none;
	}
	.posts button {
		display: grid;
		grid-template-columns: 2.25rem minmax(0, 15rem) minmax(4rem, 1fr) 6rem;
		gap: 0.875rem;
		align-items: center;
		width: 100%;
		min-height: 3.5rem;
		padding: 0.375rem 0.75rem;
		border-radius: var(--round-md);
		text-align: left;
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&.current {
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	.blank {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.5rem 0.75rem;

		& .lines-of {
			flex: 1;
		}
		& .art {
			width: 2.25rem;
		}
	}
	.art {
		overflow: hidden;
		border-radius: var(--round-xs);
	}
	.plot {
		position: relative;
		height: 1.5rem;
	}
	.fill {
		position: absolute;
		inset-block: 0.375rem;
		left: 0;
		border-radius: 0 4px 4px 0;
		background-color: color-mix(in oklab, var(--color-ink) 45%, var(--color-card));

		&.up {
			background-color: var(--accent);
		}
	}
	.normal {
		position: absolute;
		inset-block: 0;
		width: 2px;
		margin-left: -1px;
		background-color: var(--color-ink);
		box-shadow: 0 0 0 2px var(--color-card);
	}
	.much {
		display: grid;
		justify-items: end;
		line-height: 1.1875rem;

		& strong {
			font-size: 0.9375rem;
			font-weight: 650;
		}
		& .quiet {
			font-size: 0.75rem;
		}
	}
	.hours {
		display: flex;
		align-items: stretch;
		justify-content: center;
		gap: 0.75rem;
		height: 12.5rem;
		padding: 0 0.75rem 0.5rem;

		& li {
			display: flex;
			flex: 0 1 3.5rem;
			flex-direction: column;
			align-items: center;
			justify-content: flex-end;
			gap: 0.375rem;
			min-width: 0;
			font-size: 0.75rem;
			white-space: nowrap;
		}
		& li > span:not(.column) {
			flex: none;
		}
	}
	.column {
		width: min(100%, 1.5rem);
		min-height: 2px;
		flex-shrink: 1;
		border-radius: 4px 4px 0 0;
		background-color: color-mix(in oklab, var(--color-ink) 45%, var(--color-card));
		transition: height 280ms var(--ease-fluid);

		&.up {
			background-color: var(--accent);
		}
	}
	.wide {
		overflow-x: auto;
	}
	table {
		width: 100%;
		font-size: 0.875rem;
	}
	th,
	td {
		padding: 0.625rem 0.75rem;
		font-weight: 450;
		text-align: right;

		&:first-child {
			text-align: left;
		}
	}
	thead th {
		padding-top: 0;
		color: var(--color-muted);
		font-size: 0.75rem;
	}
	tbody tr {
		border-top: 1px solid var(--color-line);
	}
	tbody th span {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 550;
	}
	@media (width < 48rem) {
		.posts button {
			grid-template-columns: 3rem minmax(0, 1fr) auto;
			row-gap: 0;
			column-gap: 0.75rem;
			padding-block: 0.625rem;
		}
		.posts button .art {
			grid-row: span 2;
		}
		.plot {
			grid-row: 2;
			grid-column: 2 / -1;
		}
		.part {
			padding-inline: 0.25rem;
		}
		.why {
			font-size: 1rem;
			line-height: 1.4375rem;
		}
		.part > header {
			flex-wrap: wrap;
			gap: 0.625rem;
		}
		.hours {
			gap: 0.5rem;
		}
		th,
		td {
			padding-inline: 0.5rem;
		}
	}
</style>
