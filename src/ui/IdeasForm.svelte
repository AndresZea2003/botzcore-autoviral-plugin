<script lang="ts">
	import { Button, Modal, Segments, Select, Switch, TextField, TextInput } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { goto, page } from '../shell/route.svelte';
	import { shell } from './shell.svelte';

	// Pedirle ideas a un bot: cuántas, sobre qué y, si se quiere, con una imagen que las cuente de un vistazo.
	let bot = $state('');
	let many = $state('5');
	let topic = $state('');
	let pictured = $state(false);
	const bots = $derived(desk.bots.filter((one) => one.here));
	$effect(() => {
		if (!shell.wishing) return;
		untrack(() => {
			topic = '';
			if (!bots.some((one) => one.id === bot)) bot = (bots.find((one) => one.area === 'ideas') ?? bots[0])?.id ?? '';
		});
	});
	const shut = () => (shell.wishing = false);
	function done(event: SubmitEvent) {
		event.preventDefault();
		if (!bot) return;
		shell.wished.add(bot);
		void desk.ask(bot, `Proponme ${many} ideas${topic.trim() ? ` sobre ${topic.trim()}` : ''}, cada una como idea.`, undefined, { ...(pictured && { pictured: true }) }).then((did) => {
			if (did) return;
			shell.wished.delete(bot);
			shell.tell(desk.troubleOf(bot) ?? 'No se pudo enviar', { href: `/equipo?con=${bot}`, label: 'Ver chat' });
		});
		shut();
		if (page.url.pathname !== '/ideas') void goto('/ideas');
	}
</script>

<Modal open={shell.wishing} title="Pedir ideas" width="26rem" onclose={shut}>
	<form id="pedir" class="form" onsubmit={done}>
		<TextInput label="Sobre qué" maxlength={140} autocomplete="off" bind:value={topic} placeholder="Lo que quieras, o déjalo en blanco" />
		<TextField label="Cuántas" group><Segments bind:value={many} options={['3', '5', '10'].map((one) => ({ value: one, label: one }))} label="Cuántas" /></TextField>
		<TextField label="A quién" group><Select bind:value={bot} options={bots.map((one) => ({ value: one.id, label: one.name }))} label="A quién" /></TextField>
		<label class="with"><span><strong>Con imagen</strong><span class="quiet">Una portada para entender cada idea de un vistazo.</span></span><Switch bind:checked={pictured} label="Con imagen" /></label>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="pedir" look="primary" disabled={!bot} label="Pedir" />
	{/snippet}
</Modal>

<style>
	.with {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		cursor: pointer;

		& > span {
			display: grid;
		}
		& strong {
			font-weight: 600;
		}
	}
</style>
