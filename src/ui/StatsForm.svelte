<script lang="ts">
	import { Button, Modal } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import type { Stats } from '../desk/types';
	import NetMark from './NetMark.svelte';
	import { shell } from './shell.svelte';

	// Las cifras de algo publicado, como las dice cada red: las copia la persona. Las vistas bastan.
	type Row = { id: string; views?: number | null; saves?: number | null; follows?: number | null; kept?: number | null };
	let rows = $state<Row[]>([]);
	const piece = $derived(desk.piece(shell.noting));
	const posts = $derived(piece ? desk.postsOf(piece.id).filter((one) => one.done) : []);
	$effect(() => {
		if (!shell.noting) return;
		untrack(() => (rows = posts.map(({ id, stats }) => ({ id, views: stats?.views, saves: stats?.saves, follows: stats?.follows, kept: stats?.kept === undefined ? undefined : Math.round(stats.kept * 100) }))));
	});
	const shut = () => (shell.noting = undefined);
	const whole = (value?: number | null) => Math.max(0, Math.round(value ?? 0));
	function done(event: SubmitEvent) {
		event.preventDefault();
		for (const row of rows) {
			const had = desk.post(row.id)?.stats;
			const next: Stats | undefined = row.views == null ? undefined : { views: whole(row.views), saves: whole(row.saves), follows: whole(row.follows), ...(row.kept != null && { kept: Math.min(100, whole(row.kept)) / 100 }) };
			if (JSON.stringify(had) !== JSON.stringify(next)) desk.note(row.id, next);
		}
		shut();
	}
	const columns = [['views', 'Vistas'], ['saves', 'Guardados'], ['follows', 'Seguidores'], ['kept', '% que se ve']] as const;
</script>

<Modal open={!!shell.noting} title="Anotar cifras" width="34rem" onclose={shut}>
	<form id="cifras" onsubmit={done}>
		<p class="quiet">Cópialas de cada red. Con las vistas basta.</p>
		{#each rows as row (row.id)}
			{@const net = posts.find((one) => one.id === row.id)?.net}
			{#if net}
				<fieldset>
					<legend><NetMark {net} size={20} />{net}</legend>
					{#each columns as [key, label] (key)}<label><span class="quiet">{label}</span><input class="settings-input figures" type="number" inputmode="numeric" min="0" max={key === 'kept' ? 100 : undefined} bind:value={row[key]} /></label>{/each}
				</fieldset>
			{/if}
		{/each}
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="cifras" look="primary" label="Guardar" />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	fieldset {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.5rem;
	}
	legend {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin-bottom: 0.375rem;
		font-size: 0.875rem;
		font-weight: 600;
	}
	label {
		display: grid;
		gap: 0.125rem;
		font-size: 0.75rem;
	}
	@media (width < 30rem) {
		fieldset {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
