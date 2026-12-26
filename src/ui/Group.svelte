<script lang="ts">
	import { goto } from '../shell/route.svelte';
	import { Button, Checkbox, Modal, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { areaName, areaOf, type Room } from '../desk/types';
	import Face from './Face.svelte';

	// Un grupo de bots: cómo se llama y quiénes están. Nuevo, o el que se cambia.
	let { open = $bindable(false), room }: { open?: boolean; room?: Room } = $props();
	let name = $state('');
	let bots = $state<string[]>([]);
	let field = $state<HTMLInputElement>();
	$effect(() => {
		if (!open) return;
		untrack(() => {
			name = room?.name ?? '';
			bots = [...(room?.bots ?? [])];
		});
	});
	const ready = $derived(!!name.trim() && bots.length > 1);

	function done(event: SubmitEvent) {
		event.preventDefault();
		if (!ready) return;
		const id = desk.gather(name.trim(), bots, room?.id);
		open = false;
		if (!room) void goto(`/equipo?con=${id}`);
	}
</script>

<Modal {open} title={room ? 'Editar grupo' : 'Nuevo grupo'} said={room ? undefined : 'Para que varios bots resuelvan algo juntos, contigo delante.'} width="24rem" onclose={() => (open = false)} initialFocusEl={() => field ?? null}>
	<form id="grupo" onsubmit={done}>
		<TextField label="De qué va"><input class="settings-input" bind:this={field} bind:value={name} maxlength="48" autocomplete="off" placeholder="Por ejemplo, El video del viernes" /></TextField>
		<fieldset>
			<legend>Quiénes están</legend>
			{#if desk.bots.length < 2}<p class="quiet">Hacen falta al menos dos bots en el equipo.</p>{/if}
			{#each desk.bots as bot (bot.id)}
				<div class="who-is"><Checkbox checked={bots.includes(bot.id)} onchange={(on) => (bots = on ? [...bots, bot.id] : bots.filter((one) => one !== bot.id))}><Face who={bot.id} size={32} /><span class="who"><strong>{bot.name}</strong><span class="quiet cut">{[areaName(areaOf(bot)), bot.does].filter(Boolean).join('. ')}</span></span></Checkbox></div>
			{/each}
		</fieldset>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={() => (open = false)} />
		<Button type="submit" form="grupo" look="primary" label={room ? 'Guardar' : 'Crear grupo'} disabled={!ready} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1.25rem;
	}
	legend {
		padding-bottom: 0.375rem;
		font-size: 0.875rem;
		font-weight: 500;
	}
	.who-is {
		display: grid;
		min-height: 3rem;

		& :global(.checkbox) {
			align-items: center;
			min-width: 0;
		}
		& :global(.checkbox-label) {
			display: flex;
			flex: 1;
			align-items: center;
			gap: 0.75rem;
			min-width: 0;
		}
	}
	.who {
		display: grid;
		flex: 1;
		min-width: 0;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 500;
	}
</style>
