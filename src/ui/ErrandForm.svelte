<script lang="ts">
	import { Button, Modal, Select, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { errands } from '../desk/errands.svelte';
	import { nets } from '../desk/nets.svelte';
	import { shelf } from '../desk/shelf.svelte';
	import { ways, type Net } from '../desk/types';
	import { asks } from './sending';
	import { shell } from './shell.svelte';
	import { goto, page } from '../shell/route.svelte';

	// Lo que se le encarga a un bot dentro de una red. Se ve hasta dónde va a llegar antes de mandarlo.
	let net = $state<Net>('TikTok');
	let bot = $state('');
	let ask = $state('');
	/** De dónde sale el archivo que va a subir: uno de Recursos, o uno del aparato. */
	let from = $state('');
	let file = $state.raw<File>();
	let picker = $state<HTMLInputElement>();
	let trouble = $state('');
	let busy = $state(false);
	const what = $derived(shell.sending);
	const bots = $derived(desk.bots.filter((one) => one.here));
	const way = $derived(ways.find((one) => one.value === nets.of(net)?.way) ?? ways[1]);
	const media = $derived(shelf.all.filter((one) => /^(video|image)\//.test(one.kind)));
	const files = $derived([{ value: '', label: 'Ninguno' }, ...(file ? [{ value: 'este', label: file.name }] : []), ...media.map((one) => ({ value: one.id, label: one.name })), { value: 'otro', label: 'Elegir de este aparato…' }]);
	$effect(() => {
		if (!what) return;
		untrack(() => {
			net = what.net ?? nets.open[0]?.id ?? 'TikTok';
			ask = what.ask ?? '';
			const area = what.post ? 'publicacion' : what.comment || ask === asks[0].ask ? 'comunidad' : undefined;
			const may = what.comment ? bots.filter((one) => desk.can(one.id, 'responder') !== 'no') : what.post ? bots.filter((one) => desk.can(one.id, 'publicar') !== 'no') : bots;
			bot = (may.find((one) => one.area === area) ?? may[0] ?? bots[0])?.id ?? '';
			[from, file, trouble, busy] = ['', undefined, '', false];
		});
	});
	const shut = () => (shell.sending = undefined);
	function pick(to: string) {
		trouble = '';
		if (to === 'otro') picker?.click();
		else from = to;
	}
	async function done(event: SubmitEvent) {
		event.preventDefault();
		if (!ask.trim() || !bot || !what || busy) return;
		if (what.post && !from) return void (trouble = 'Elige el archivo que se va a publicar.');
		[busy, trouble] = [true, ''];
		try {
			const one = shelf.get(from);
			errands.start({ net, bot, ask: ask.trim(), file: from === 'este' ? file : one && (await shelf.file(one)), post: what.post, comment: what.comment });
			shut();
			if (page.url.pathname !== '/redes') void goto('/redes');
		} catch (wrong) {
			trouble = (wrong as Error).message;
		} finally {
			busy = false;
		}
	}
</script>

<Modal open={!!what} title="Pídele algo en tus redes" width="32rem" onclose={shut}>
	<form id="encargo" class="form" onsubmit={done}>
		<div class="two">
			<TextField label="Red" group><Select bind:value={() => net, (to) => (net = to as Net)} options={nets.open.map((one) => ({ value: one.id, label: one.id }))} label="Red" /></TextField>
			<TextField label="Quién" group><Select bind:value={bot} options={bots.map((one) => ({ value: one.id, label: one.name }))} label="Quién lo hace" /></TextField>
		</div>
		<TextField label="Qué quieres que haga" problem={trouble} hint={way.said}>
			<textarea class="settings-input" rows="5" bind:value={ask} placeholder="Mira qué preguntan en mi último video…"></textarea>
		</TextField>
		{#if !what?.post && !what?.comment}
			<div class="kinds">{#each asks as one (one.label)}<button type="button" class="chip" aria-pressed={ask === one.ask} onclick={() => (ask = one.ask)}>{one.label}</button>{/each}</div>
		{/if}
		{#if !what?.comment}
			<TextField label={what?.post ? 'Qué se publica' : 'Con un archivo'} group><Select value={from} options={files} label="Archivo" onchange={pick} /></TextField>
			<input bind:this={picker} type="file" accept="video/*,image/*" hidden onchange={(event) => { file = event.currentTarget.files?.[0]; if (file) from = 'este'; event.currentTarget.value = ''; }} />
		{/if}
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="encargo" look="primary" disabled={!ask.trim() || !bot || busy || errands.busy || !!errands.elsewhere} label={errands.busy || errands.elsewhere ? 'Hay otro en marcha' : 'Encargárselo'} />
	{/snippet}
</Modal>

<style>
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	textarea {
		resize: vertical;
	}
</style>
