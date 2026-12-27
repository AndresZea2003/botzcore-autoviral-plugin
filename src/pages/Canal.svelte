<script lang="ts">
	import { Blank, Button } from '@botzcore/ui';
	import Bot from '@lucide/svelte/icons/bot';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import Clapperboard from '@lucide/svelte/icons/clapperboard';
	import Fingerprint from '@lucide/svelte/icons/fingerprint';
	import CircleUser from '@lucide/svelte/icons/circle-user';
	import Palette from '@lucide/svelte/icons/palette';
	import Download from '@lucide/svelte/icons/download';
	import Database from '@lucide/svelte/icons/database';
	import Plug from '@lucide/svelte/icons/plug';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import Plus from '@lucide/svelte/icons/plus';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import Workflow from '@lucide/svelte/icons/workflow';
	import { desk } from '../desk/desk.svelte';
	import { crowdOf } from '../desk/figures';
	import { brief, count, date, moment, times } from '../desk/said';
	import { nets, stageName, type Net } from '../desk/types';
	import Face from '../ui/Face.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import { Few } from '../ui/few.svelte';
	import More from '../ui/More.svelte';
	import { shell } from '../ui/shell.svelte';
	import Thumb from '../ui/Thumb.svelte';
	import { at } from '../shell/route.svelte';

	// El canal como lo vería quien lo sigue: quién es, sus cifras y sus videos en cuadrícula. En el teléfono, además, los accesos a lo
	// que no cabe en la barra de abajo.
	/** Las redes del canal: donde tiene cuenta puesta o algo publicado, con lo que se le ha visto en cada una. La más vista, primero. */
	const used = $derived(
		nets.flatMap(({ value: net }) => {
			const posts = desk.data.posts.filter((one) => one.done && one.net === net);
			if (!posts.length && !desk.accountOf(net)) return [];
			const read = posts.filter((one) => one.stats);
			return [{ net, many: posts.length, views: read.length ? read.reduce((all, one) => all + one.stats!.views, 0) : undefined }];
		}).sort((a, b) => (b.views ?? -1) - (a.views ?? -1))
	);
	const handle = $derived(used.map((one) => desk.accountOf(one.net)).find(Boolean));
	/** Solo lo de una red, si se elige. */
	let picked = $state<Net>();
	const only = $derived(used.find((one) => one.net === picked));
	const views = $derived(only ? only.views : desk.outcomes.length ? desk.outcomes.reduce((all, one) => all + one.views, 0) : undefined);
	/** Cuántos siguen al canal en todas sus redes. Si ningún bot lo leyó, los que trajo lo publicado, si se sabe. */
	const crowd = $derived(crowdOf(desk.data, desk.now).filter((one) => !only || one.net === only.net));
	const won = $derived(desk.data.posts.flatMap((one) => ((!only || one.net === only.net) && one.stats?.follows) || []));
	let lost = $state<string>();

	type Tab = 'publicados' | 'vistos' | 'programados' | 'marcha';
	let tab = $state<Tab>('publicados');
	const planned = $derived([...new Set(desk.coming.map((one) => one.piece))].flatMap((id) => desk.piece(id) ?? []));
	const making = $derived(desk.making.filter((one) => !planned.includes(one)));
	const tabs = $derived([
		{ value: 'publicados' as Tab, label: 'Lo último', many: 0 },
		{ value: 'vistos' as Tab, label: 'Lo más visto', many: 0 },
		{ value: 'programados' as Tab, label: 'Programados', many: planned.length },
		{ value: 'marcha' as Tab, label: 'En marcha', many: making.length }
	]);
	const out = $derived(
		desk.out.flatMap((one) => {
			const post = only && desk.postsOf(one.piece.id).find((it) => it.done && it.net === only.net);
			if (only && !post) return [];
			const fate = desk.outcomeOf(one.piece.id);
			return [{ piece: one.piece, at: post ? post.at : one.at, views: post ? post.stats?.views : fate?.views, times: post ? undefined : fate?.times }];
		}).sort((a, b) => (tab === 'vistos' ? (b.views ?? 0) - (a.views ?? 0) : b.at - a.at))
	);
	const doing = $derived(tab === 'programados' ? planned : making);
	const [videos, ongoing] = [new Few(() => out, 30), new Few(() => doing, 30)];
	const firstOf = (piece: string) => Math.min(...desk.comingOf(piece).map((one) => one.at));
</script>

{#snippet way(name: string, Icon: typeof Bot, to: string | (() => void))}
	<li>
		{#if typeof to === 'string'}<a href={at(to)}><span class="sign"><Icon size={22} strokeWidth={1.75} /></span>{name}</a>
		{:else}<button type="button" onclick={to}><span class="sign"><Icon size={22} strokeWidth={1.75} /></span>{name}</button>{/if}
	</li>
{/snippet}

<div class="scroll">
	<div class="page">
		<div class="wall" aria-hidden="true">{#if desk.data.face?.wall && lost !== desk.data.face.wall}<img src={desk.data.face.wall} alt="" referrerpolicy="no-referrer" onerror={() => (lost = desk.data.face?.wall)} />{/if}</div>
		<header>
			<span class="face"><Face who="canal" name={desk.name} size={shell.phone.current ? 96 : 128} /></span>
			<div class="who">
				<h1 class:page-title={!shell.phone.current} aria-label={desk.name}><input aria-label="Cómo se llama tu canal" placeholder="Ponle nombre a tu canal" maxlength={60} autocomplete="off" spellcheck="false" bind:value={desk.data.name} /></h1>
				{#if handle}<p class="quiet">{handle}</p>{/if}
				{#if desk.data.kit.promise}<p class="promise clamp2">{desk.data.kit.promise}</p>{/if}
				{#if used.length}<div class="used" role="group" aria-label="De qué red">{#each used as one (one.net)}<button type="button" class="toggle" aria-pressed={only?.net === one.net} title={only?.net === one.net ? 'Ver todas las redes' : `Ver solo ${one.net}`} onclick={() => (picked = only?.net === one.net ? undefined : one.net)}><NetMark net={one.net} size={shell.phone.current ? 26 : 22} /><span class="figures">{one.views === undefined ? '–' : brief(one.views)}</span></button>{/each}</div>{/if}
			</div>
			<dl class="figures">
				<div><dt>Publicadas</dt><dd>{count(only ? only.many : desk.out.length)}</dd></div>
				<div><dt>Vistas</dt><dd>{views === undefined ? '–' : brief(views)}</dd></div>
				{#if crowd.length}<div><dt>Te siguen</dt><dd>{brief(crowd.reduce((all, one) => all + one.many, 0))}</dd></div>
				{:else}<div><dt>Nuevos</dt><dd>{won.length ? brief(won.reduce((all, one) => all + one, 0)) : '–'}</dd></div>{/if}
			</dl>
		</header>

		{#if shell.phone.current}
			<ul class="ways">
				{@render way('Resultados', TrendingUp, '/resultados')}
				{@render way('Tu marca', Fingerprint, '/marca')}
				{@render way('Tus redes', Plug, '/redes')}
				{@render way('Recursos', FolderOpen, '/recursos')}
				{@render way('Bots', Bot, '/bots')}
				{@render way('Automático', Workflow, '/automatizaciones')}
				{@render way('Cuenta', CircleUser, () => (shell.settings = 'cuenta'))}
				{@render way('Aspecto', Palette, () => (shell.settings = 'aspecto'))}
				{@render way('Datos', Database, () => (shell.settings = 'datos'))}
				{@render way('Aplicación', Download, () => (shell.settings = 'app'))}
			</ul>
		{/if}

		<div class="kinds" role="group" aria-label="Qué videos se ven">
			{#each tabs as one (one.value)}<button type="button" class="chip" aria-pressed={tab === one.value} onclick={() => (tab = one.value)}>{one.label}{#if one.many}<span class="figures">{one.many}</span>{/if}</button>{/each}
		</div>

		{#if tab === 'publicados' || tab === 'vistos'}
			{#if out.length}
				<ul class="videos">
					{#each videos.list as one (one.piece.id)}
						<li><button type="button" class="video" onclick={() => shell.show(one.piece.id, only?.net)}><span class="cover"><Thumb piece={one.piece} tall views={one.views} /></span><strong class="clamp2">{one.piece.title}</strong><span class="quiet figures">{date(one.at)}{one.times === undefined ? '' : `, ${times(one.times)} lo normal`}</span></button></li>
					{/each}
				</ul>
				<More of={videos} />
			{:else}<div class="sheet"><Blank title="Aún no hay nada publicado">Cuando digas que algo ya salió, lo verás aquí.{#snippet actions()}<Button look="primary" icon={Plus} label="Nueva pieza" onclick={() => (shell.piece = {})} />{/snippet}</Blank></div>{/if}
		{:else}
			{#if doing.length}
				<ul class="videos">
					{#each ongoing.list as one (one.id)}
						<li><a class="video" href={at(`/estudio?pieza=${one.id}`)}><span class="cover"><Thumb piece={one} tall /></span><strong class="clamp2">{one.title}</strong><span class="quiet figures">{tab === 'programados' ? moment(firstOf(one.id)) : stageName(one.stage)}</span></a></li>
					{/each}
				</ul>
				<More of={ongoing} />
			{:else}<div class="sheet"><Blank title={tab === 'programados' ? 'Nada programado' : 'Nada en marcha'}>{tab === 'programados' ? 'Lo que tenga fecha de salida se verá aquí.' : 'Empieza una pieza y la verás aquí mientras la haces.'}{#snippet actions()}{#if tab === 'programados'}<Button look="primary" icon={CalendarClock} label="Programar" onclick={() => (shell.plan = {})} />{:else}<Button look="primary" icon={Clapperboard} label="Nueva pieza" onclick={() => (shell.piece = {})} />{/if}{/snippet}</Blank></div>{/if}
		{/if}
	</div>
</div>

<style>
	.wall {
		--wall: color-mix(in oklab, var(--color-ink) 9%, var(--color-page));
		height: 9rem;
		border-radius: var(--radius);
		overflow: hidden;

		& img {
			display: block;
			width: 100%;
			height: 100%;
			object-fit: cover;
		}
	}
	header {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: 1.25rem;
		align-items: end;
		margin-bottom: 1.5rem;
		padding-inline: 1.25rem;
	}
	.face {
		position: relative;
		align-self: start;
		margin-top: -3rem;
		border: 5px solid var(--color-page);
		border-radius: 50%;
	}
	.who {
		display: grid;
		gap: 0.1875rem;
		padding-top: 0.875rem;
	}
	.promise {
		max-width: 44ch;
		font-size: 0.875rem;
		line-height: 1.25rem;
	}
	.used {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin-top: 0.5rem;

		/* Aquí dicen dónde está el canal: van siempre con su color. */
		& > button {
			color: var(--color-ink);

			& > :global(*) {
				opacity: 1 !important;
				filter: none !important;
			}
		}
	}
	dl {
		display: flex;
		gap: 2rem;

		& div {
			display: flex;
			flex-direction: column-reverse;
			align-items: center;
		}
		& dd {
			font-size: 1.375rem;
			font-weight: 750;
			letter-spacing: -0.015em;
			line-height: 1.625rem;
		}
		& dt {
			color: var(--color-muted);
			font-size: 0.8125rem;
		}
	}
	.kinds {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 1rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.videos {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(30%, 11.5rem), 1fr));
		gap: 1.5rem 1rem;
	}
	.video {
		display: grid;
		gap: 0.125rem;
		width: 100%;
		border-radius: var(--radius);
		text-align: left;
		cursor: pointer;

		&:hover .cover {
			translate: 0 -4px;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 4px;
		}
		& strong {
			font-size: 0.875rem;
			font-weight: 600;
			line-height: 1.1875rem;
		}
	}
	.cover {
		display: block;
		margin-bottom: 0.375rem;
		overflow: hidden;
		border-radius: var(--radius);
		transition: translate 220ms var(--ease-fluid);
	}
	@media (width < 48rem) {
		.page {
			padding-top: 0 !important;
		}
		.wall {
			height: calc(var(--under) + 8rem);
			margin-inline: -1rem;
			border-radius: 0;
		}
		header {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.75rem;
			justify-items: center;
			padding: 0;
			text-align: center;
		}
		.face {
			justify-self: center;
		}
		.who {
			justify-items: center;
			padding: 0;
		}
		/* Todas en una fila, con su cifra debajo. */
		.used {
			display: grid;
			grid-auto-columns: minmax(0, 5.5rem);
			grid-auto-flow: column;
			justify-content: center;
			gap: 0.25rem;
			width: 100%;

			& > button {
				flex-direction: column;
				gap: 0.25rem;
				padding: 0.5rem 0.25rem;
				border-radius: var(--round-md, 0.75rem);
				box-shadow: none;
				font-size: 0.8125rem;

				&[aria-pressed='true'] {
					background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
				}
			}
		}
		dl {
			gap: 0;
			width: 100%;

			& div {
				flex: 1;
			}
			& div + div {
				box-shadow: -1px 0 0 var(--color-line);
			}
		}
		.ways {
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
			gap: 0.875rem 0.25rem;
			margin-bottom: 1.5rem;

			& :is(a, button) {
				display: grid;
				justify-items: center;
				gap: 0.375rem;
				width: 100%;
				border-radius: var(--radius);
				font-size: 0.8125rem;
				font-weight: 500;
				cursor: pointer;

				&:focus-visible {
					outline: 2px solid var(--color-ink);
				}
				&:active .sign {
					scale: 0.94;
				}
			}
		}
		.sign {
			position: relative;
			display: grid;
			place-items: center;
			width: 3.25rem;
			height: 3.25rem;
			border-radius: 50%;
			background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
			transition: scale 180ms var(--ease-fluid);
		}
		.kinds {
			margin-inline: -1rem;
			padding-inline: 1rem;
		}
		/* Tres por fila y pegadas, como el perfil de quien hace videos cortos: el título está al abrirlo. */
		.videos {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.125rem;
			margin-inline: -1rem;
		}
		.video {
			border-radius: 0;

			& > :is(strong, .quiet) {
				position: absolute;
				width: 1px;
				height: 1px;
				overflow: hidden;
				clip-path: inset(50%);
			}
		}
		.cover {
			margin: 0;
			border-radius: 0;
		}
	}
	h1 input {
		width: 100%;
		padding: 0;
		border-radius: var(--round-xs);
		background: none;
		font: inherit;
		letter-spacing: inherit;
		text-align: inherit;
		text-overflow: ellipsis;
		outline-offset: 4px;

		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
	}
</style>
