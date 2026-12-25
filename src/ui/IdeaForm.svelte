<script lang="ts">
	import { Button, Modal, TextField } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { shell } from './shell.svelte';

	// Apuntar una idea antes de que se vaya: con el título basta.
	let title = $state('');
	let why = $state('');
	let hook = $state('');
	let tried = $state(false);
	let field = $state<HTMLInputElement>();
	const editing = $derived(desk.idea(shell.idea?.id));
	$effect(() => {
		if (!shell.idea) return;
		untrack(() => {
			title = editing?.title ?? '';
			why = editing?.why ?? '';
			hook = editing?.hook ?? '';
			tried = false;
		});
	});
	const shut = () => (shell.idea = undefined);
	function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (!title.trim()) return;
		desk.jot({ title: title.trim(), why: why.trim(), hook: hook.trim() || undefined }, editing?.id);
		if (!editing) shell.tell('Guardada en Ideas');
		shut();
	}
</script>

<Modal open={!!shell.idea} title={editing ? 'Editar la idea' : 'Nueva idea'} width="28rem" onclose={shut} initialFocusEl={() => field ?? null}>
	<form id="idea" class="form" onsubmit={done} novalidate>
		<TextField label="La idea" problem={tried && !title.trim() ? 'Escríbela en una frase.' : undefined}>
			<input class="settings-input" bind:this={field} bind:value={title} maxlength="140" autocomplete="off" />
		</TextField>
		<TextField label="Por qué funcionaría (opcional)"><textarea class="settings-input" bind:value={why} rows="2" maxlength="400"></textarea></TextField>
		<TextField label="Cómo empezaría (opcional)"><input class="settings-input" bind:value={hook} maxlength="160" autocomplete="off" placeholder="La primera frase del video" /></TextField>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="idea" look="primary" label="Guardar" />
	{/snippet}
</Modal>
