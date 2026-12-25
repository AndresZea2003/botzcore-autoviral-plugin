<script lang="ts">
	import { Button, Modal, Select, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { nets, stages, type Net, type Stage } from '../desk/types';
	import NetMark from './NetMark.svelte';
	import { shell } from './shell.svelte';
	import { goto } from '../shell/route.svelte';

	// Empezar una pieza: de qué va y dónde saldrá. Lo demás se hace en el estudio, a donde lleva.
	const none = '-';
	let title = $state('');
	let stage = $state<Stage>('guion');
	let series = $state(none);
	let where = $state<Net[]>(['TikTok', 'Instagram']);
	let tried = $state(false);
	let field = $state<HTMLInputElement>();
	$effect(() => {
		const asked = shell.piece;
		if (!asked) return;
		untrack(() => {
			title = asked.title ?? '';
			stage = asked.stage ?? 'guion';
			series = none;
			tried = false;
		});
	});
	const shut = () => (shell.piece = undefined);
	const allSeries = $derived([{ value: none, label: 'Suelta' }, ...desk.data.kit.series.map((one) => ({ value: one.name, label: one.name }))]);
	const toggle = (net: Net) => (where = where.includes(net) ? where.filter((one) => one !== net) : [...where, net]);
	function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (!title.trim()) return;
		const tags = desk.data.kit.tags[0]?.tags ?? [];
		const ink = desk.data.kit.series.find((one) => one.name === series)?.ink;
		const id = desk.start({ title: title.trim(), stage, ...(series !== none && { series }), versions: nets.filter((one) => where.includes(one.value)).map((one) => ({ net: one.value, text: '', tags: one.value === 'X' || one.value === 'Threads' ? [] : [...tags] })) });
		const made = desk.piece(id);
		if (made && ink) made.cover.ink = ink;
		shut();
		void goto(`/estudio?pieza=${id}`);
	}
</script>

<Modal open={!!shell.piece} title="Nueva pieza" width="28rem" onclose={shut} initialFocusEl={() => field ?? null}>
	<form id="pieza" class="form" onsubmit={done} novalidate>
		<TextField label="De qué va" problem={tried && !title.trim() ? 'Dilo en una frase.' : undefined}>
			<input class="settings-input" bind:this={field} bind:value={title} maxlength="120" autocomplete="off" placeholder="Pan de ayer, tostada de hoy" />
		</TextField>
		<TextField label="Dónde saldrá" group>
			<div class="nets">
				{#each nets as { value } (value)}<button type="button" class="toggle" aria-pressed={where.includes(value)} onclick={() => toggle(value)}><NetMark net={value} size={22} />{value}</button>{/each}
			</div>
		</TextField>
		<div class="two">
			<TextField label="Serie" group><Select bind:value={series} options={allSeries} label="Serie" /></TextField>
			<TextField label="Empieza en" group><Select bind:value={stage} options={stages.slice(0, 4).map(({ value, label }) => ({ value, label }))} label="Empieza en" /></TextField>
		</div>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="pieza" look="primary" label="Abrir en el estudio" />
	{/snippet}
</Modal>

<style>
	.nets {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
</style>
