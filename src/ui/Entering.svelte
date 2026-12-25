<script lang="ts">
	import { Button, Modal } from '@botzcore/ui';
	import { fade } from 'svelte/transition';
	import { given } from '../shell/given.svelte';
	import { places } from '../shell/places.svelte';
	import { shell } from './shell.svelte';

	// Mientras se pasa a otro proyecto no se toca nada de este. Y si allí no está puesto, se pregunta antes de ponerlo.
	const asked = $derived(shell.absent);
</script>

{#if places.entering}
	<div class="veil" role="status" transition:fade={{ duration: 160 }}><p>Entrando en «{places.entering}»…</p></div>
{/if}

<Modal open={!!asked} title="«{asked?.name ?? ''}» no tiene {given.name}" said="Cada proyecto tiene sus plugins. ¿Lo pones ahí para entrar?" width="24rem" onclose={() => (shell.absent = undefined)}>
	{#snippet ends()}
		<Button label="Quedarme aquí" onclick={() => (shell.absent = undefined)} />
		<Button look="primary" label="Ponerlo y entrar" onclick={() => asked && void shell.enter(asked.id, true)} />
	{/snippet}
</Modal>

<style>
	.veil {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: grid;
		place-items: center;
		padding: 2rem;
		background-color: color-mix(in oklab, var(--color-page) 88%, transparent);
		font-weight: 600;
		text-align: center;
		text-wrap: balance;
	}
</style>
