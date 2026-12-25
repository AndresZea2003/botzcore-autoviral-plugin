<script lang="ts">
	import { Button, Modal, Segments, Select, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { kinds, nets, type Kind, type Net } from '../desk/types';
	import NetMark from './NetMark.svelte';
	import { shell } from './shell.svelte';
	import { goto } from '../shell/route.svelte';

	// Traer un comentario o un mensaje de una red, pegándolo, para contestarlo con ayuda.
	const none = '-';
	let net = $state<Net>('TikTok');
	let who = $state('');
	let text = $state('');
	let kind = $state<Kind>('pregunta');
	let how = $state<'comentario' | 'mensaje'>('comentario');
	let piece = $state(none);
	let tried = $state(false);
	let field = $state<HTMLTextAreaElement>();
	const pieces = $derived([{ value: none, label: 'No lo sé' }, ...[...desk.out.map((one) => one.piece), ...desk.making].map((one) => ({ value: one.id, label: one.title }))]);
	$effect(() => {
		if (shell.pasting) untrack(() => ([who, text, piece, tried] = ['', '', none, false]));
	});
	const shut = () => (shell.pasting = false);
	function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (!text.trim()) return;
		const id = desk.receive({ net, who: who.trim() || 'Alguien', text: text.trim(), kind, ...(how === 'mensaje' && { private: true }), ...(piece !== none && { piece }) });
		shut();
		void goto(`/comentarios?con=${id}`);
	}
</script>

<Modal open={shell.pasting} title="Traer un comentario" width="30rem" onclose={shut} initialFocusEl={() => field ?? null}>
	<form id="comentario" onsubmit={done} novalidate>
		<TextField label="Qué escribió" problem={tried && !text.trim() ? 'Pega aquí lo que escribió.' : undefined}>
			<textarea class="settings-input" rows="3" maxlength="4000" bind:this={field} bind:value={text} placeholder="Pégalo tal cual"></textarea>
		</TextField>
		<div class="nets" role="group" aria-label="En qué red">
			{#each nets as { value } (value)}<button type="button" class="toggle" aria-pressed={net === value} aria-label={value} title={value} onclick={() => (net = value)}><NetMark net={value} size={22} /></button>{/each}
		</div>
		<div class="two">
			<TextField label="Quién"><input class="settings-input" bind:value={who} maxlength="80" autocomplete="off" placeholder="Su nombre o su @" /></TextField>
			<TextField label="De qué va" group><Select bind:value={kind} options={kinds.map(({ value, label }) => ({ value, label }))} label="De qué va" /></TextField>
		</div>
		<div class="two">
			<TextField label="Dónde lo escribió" group><Segments bind:value={how} options={[{ value: 'comentario', label: 'Comentario' }, { value: 'mensaje', label: 'Mensaje' }]} label="Dónde lo escribió" /></TextField>
			{#if pieces.length > 1}<TextField label="En qué pieza" group><Select bind:value={piece} options={pieces} label="En qué pieza" /></TextField>{/if}
		</div>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="comentario" look="primary" label="Traerlo" />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	.nets {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}
	@media (width < 30rem) {
		.two {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
