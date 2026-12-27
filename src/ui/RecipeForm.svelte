<script lang="ts">
	import { Button, Modal, Select, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { agenda } from '../desk/agenda.svelte';
	import { desk } from '../desk/desk.svelte';
	import { upper } from '../desk/said';
	import { actions, deeds, permits, triggers, type Action, type Permit, type Trigger } from '../desk/types';
	import { shell } from './shell.svelte';

	// Una automatización, que se lee como una frase: cuando pasa algo, un bot hace lo suyo. Con qué permiso va se cambia aquí mismo.
	let when = $state<Trigger>('lista');
	let does = $state<Action>('programar');
	let bot = $state('');
	const editing = $derived(desk.recipe(shell.recipe?.id));
	/** Que mañana no salga nada se mira a una hora: es una tarea de la agenda, salvo donde no la hay. */
	const whens = $derived(triggers.filter((one) => one.value !== 'hueco' || agenda.works === false || editing?.when === 'hueco'));
	const can = $derived(actions.filter((one) => (one.for as readonly Trigger[]).includes(when)));
	const deed = $derived(actions.find((one) => one.value === does)!.deed);
	$effect(() => {
		if (!shell.recipe) return;
		untrack(() => {
			when = editing?.when ?? 'pregunta';
			does = editing?.does ?? 'responder';
			bot = editing?.bot ?? '';
			if (!bot) suit();
		});
	});
	/** De entrada, un bot que pueda hacerlo. */
	const suit = () => (bot = ((deed === 'portada' ? desk.who('miniaturas') : undefined) ?? desk.bots.find((one) => one.here && one.area === (deed === 'publicar' ? 'publicacion' : deed === 'responder' ? 'comunidad' : 'ideas')) ?? desk.bots.find((one) => one.here))?.id ?? '');
	function change(to: Trigger) {
		when = to;
		if (!can.some((one) => one.value === does)) does = can[0].value;
		if (!editing) suit();
	}
	const shut = () => (shell.recipe = undefined);
	function done(event: SubmitEvent) {
		event.preventDefault();
		if (!bot) return;
		desk.automate({ bot, when, does }, editing?.id);
		shut();
	}
	const what = $derived(deeds.find((one) => one.value === deed)!);
</script>

<Modal open={!!shell.recipe} title={editing ? 'Editar la automatización' : 'Nueva automatización'} width="30rem" onclose={shut}>
	<form id="receta" class="form" onsubmit={done}>
		<TextField label="Cuando…" group><Select value={when} options={whens.map((one) => ({ value: one.value, label: upper(one.label) }))} label="Cuando" onchange={(to) => change(to as Trigger)} /></TextField>
		<TextField label="Quién" group><Select bind:value={bot} options={desk.bots.map((one) => ({ value: one.id, label: one.name }))} label="Quién lo hace" /></TextField>
		<TextField label="Hace esto" group><Select value={does} options={can.map((one) => ({ value: one.value, label: upper(one.label) }))} label="Qué hace" onchange={(to) => (does = to as Action)} /></TextField>
		{#if bot}
			<TextField label="¿Te pregunta antes?" group hint="Vale para todo lo de «{what.label}» de {desk.nameOf(bot)}, no solo para esto.">
				<Select value={desk.can(bot, deed)} options={permits.filter((one) => deed !== 'responder' || one.value !== 'solo').map((one) => ({ value: one.value, label: one.label }))} label="Permiso" onchange={(to) => desk.permit(bot, deed, to as Permit)} />
			</TextField>
		{/if}
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="receta" look="primary" disabled={!bot} label={editing ? 'Guardar' : 'Crear'} />
	{/snippet}
</Modal>
