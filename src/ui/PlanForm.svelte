<script lang="ts">
	import { Button, Modal, Select, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { bestHour, bestOn, ownHour } from '../desk/craft';
	import { daysTo, hour, moment, stop } from '../desk/said';
	import { nets, type Net } from '../desk/types';
	import Cover from './Cover.svelte';
	import NetMark from './NetMark.svelte';
	import { shell } from './shell.svelte';
	import { local, parsed } from './when';

	// Cuándo sale una pieza, en cada red a su hora. Se abre con la mejor hora ya puesta; al programarla, se sella su portada.
	let chosen = $state('');
	let when = $state<Partial<Record<Net, number>>>({});
	let sealed = $state(false);
	const piece = $derived(desk.piece(chosen));
	const choices = $derived(desk.making.map((one) => ({ value: one.id, label: one.title })));
	const best = (net: Net, day: number) => bestOn(net, desk.data.posts, day);

	function fill(id: string, day?: number) {
		chosen = id;
		const one = desk.piece(id);
		const had = desk.comingOf(id);
		const from = day ?? Math.max(Date.now(), one?.due ?? 0);
		when = had.length && !day ? Object.fromEntries(had.map((it) => [it.net, it.at])) : Object.fromEntries((one?.versions.length ? one.versions.map((it) => it.net) : (['TikTok', 'Instagram'] as Net[])).map((net) => [net, best(net, from)]));
	}
	$effect(() => {
		const asked = shell.plan;
		if (!asked) return;
		untrack(() => {
			sealed = false;
			fill(asked.piece ?? desk.idle[0]?.id ?? desk.making[0]?.id ?? '', asked.day);
		});
	});
	const shut = () => (shell.plan = undefined);
	const picked = $derived(nets.flatMap((one) => (when[one.value] ? [{ net: one.value, at: when[one.value]! }] : [])));
	const firstAt = $derived(Math.min(...picked.map((one) => one.at)));
	const past = $derived(picked.some((one) => one.at <= Date.now()));
	/** Otra pieza que sale en la misma red a menos de dos horas. */
	const clash = $derived(picked.flatMap(({ net, at }) => desk.coming.filter((one) => one.net === net && one.piece !== chosen && Math.abs(one.at - at) < 7_200_000).map((one) => ({ net, title: desk.piece(one.piece)?.title })))[0]);

	function done(event: SubmitEvent) {
		event.preventDefault();
		if (!piece || !picked.length || past || sealed) return;
		sealed = true;
		const [id, those] = [piece.id, $state.snapshot(picked)];
		setTimeout(() => (shut(), desk.schedule(id, those)), matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 950);
	}
</script>

<Modal open={!!shell.plan} title="Programar" width={choices.length ? '40rem' : '26rem'} onclose={shut}>
	{#if !choices.length}<p class="quiet">Primero hace falta una pieza: lo que vas a publicar.</p>{:else}
	<form id="cuando" class="plan" onsubmit={done}>
		<div class="art">{#if piece}<Cover cover={piece.cover} stamp={sealed ? 'Programado' : undefined} />{/if}</div>
		<div class="form">
			<TextField label="Pieza" group>
				<Select value={chosen} options={choices} label="Qué pieza sale" onchange={(id) => fill(id, shell.plan?.day)} />
			</TextField>
			<ul>
				{#each nets as { value: net } (net)}
					<li>
						<button type="button" class="toggle" aria-pressed={!!when[net]} onclick={() => (when = { ...when, [net]: when[net] ? undefined : best(net, picked[0]?.at ?? shell.plan?.day ?? Date.now()) })}><NetMark {net} size={22} />{net}</button>
						{#if when[net]}
							{@const at = when[net]}
							{@const good = new Date(at).getHours() === bestHour(net, desk.data.posts)}
							<span class="at">
								<input class="settings-input figures" type="datetime-local" aria-label="Cuándo sale en {net}" value={local(at)} onchange={(event) => { const to = parsed(event.currentTarget.value); if (to) when = { ...when, [net]: to }; }} />
								{#if good}<span class="quiet">{ownHour(net, desk.data.posts) !== undefined ? 'Tu mejor hora' : 'Buena hora'}</span>{:else}<button type="button" class="lead-to quiet" onclick={() => (when = { ...when, [net]: best(net, at) })}>{ownHour(net, desk.data.posts) !== undefined ? 'Mejor a las' : 'Buena hora:'} {hour(best(net, at))}</button>{/if}
							</span>
						{:else}<span class="quiet at">No sale aquí</span>{/if}
					</li>
				{/each}
			</ul>
			<p class="quiet note" role="status">
				{#if past}<span class="late">Una de las horas ya pasó.</span>
				{:else if clash}En {clash.net} ya sale «{clash.title}» casi a la misma hora. Sepáralas para que no se quiten vistas.
				{:else if piece && piece.stage !== 'lista'}Aún no está lista. Al programarla pasará a «Lista».
				{:else if picked.length}{stop(`La primera sale ${daysTo(firstAt) < 2 ? '' : 'el '}${moment(firstAt).toLowerCase()}`)} Te avisaré en «Hoy» para que la publiques tú.
				{:else}Elige al menos una red.{/if}
			</p>
		</div>
	</form>
	{/if}
	{#snippet ends()}
		{#if desk.comingOf(chosen).length}<span class="quit"><Button label="Quitar las fechas" onclick={() => { const id = chosen; shut(); desk.schedule(id, []); }} /></span>{/if}
		<Button label="Cancelar" onclick={shut} />
		{#if choices.length}<Button type="submit" form="cuando" look="primary" label="Programar" disabled={!piece || !picked.length || past || sealed} />
		{:else}<Button look="primary" label="Nueva pieza" onclick={() => (shut(), (shell.piece = {}))} />{/if}
	{/snippet}
</Modal>

<style>
	.plan {
		display: grid;
		grid-template-columns: 11rem minmax(0, 1fr);
		gap: 1.25rem;
	}
	.art {
		align-self: start;
		border-radius: var(--round-md);
		overflow: hidden;
	}
	ul {
		display: grid;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 3.75rem;
		padding-block: 0.4375rem;

		& + li {
			border-top: 1px solid var(--color-line);
		}
	}
	.at {
		display: grid;
		justify-items: end;
		gap: 0.1875rem;
		font-size: 0.75rem;

		& input {
			width: 13.5rem;
			min-height: 1.875rem;
			padding-block: 0.125rem;
		}
	}
	.quit {
		margin-right: auto;
	}
	.note {
		min-height: 2.5rem;
	}
	@media (width < 48rem) {
		.plan {
			grid-template-columns: minmax(0, 1fr);
		}
		.art {
			width: 6rem;
			margin-inline: auto;
		}
		li {
			min-height: 4rem;
		}
		.at input {
			width: 13.75rem;
			min-height: 2.25rem;
			padding-inline: 0.5rem;
		}
	}
</style>
