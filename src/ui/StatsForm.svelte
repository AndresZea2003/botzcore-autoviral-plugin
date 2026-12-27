<script lang="ts">
	import { Button, Modal } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { linkOf } from '../desk/figures';
	import type { Stats } from '../desk/types';
	import NetMark from './NetMark.svelte';
	import { shell } from './shell.svelte';

	// Las cifras de algo publicado, como las dice cada red: las copia la persona, o las corrige si las leyó un bot. Las vistas bastan.
	const columns = [['views', 'Vistas'], ['likes', 'Me gusta'], ['comments', 'Comentarios'], ['shares', 'Compartidos'], ['saves', 'Guardados'], ['follows', 'Seguidores'], ['kept', '% que se ve'], ['seconds', 'Segundos vistos']] as const;
	type Key = (typeof columns)[number][0];
	type Row = { id: string; link: string } & { [key in Key]?: number | null };
	let rows = $state<Row[]>([]);
	const piece = $derived(desk.piece(shell.noting));
	const posts = $derived(piece ? desk.postsOf(piece.id).filter((one) => one.done) : []);
	const shown = (stats?: Stats) => Object.fromEntries(columns.map(([key]) => [key, key === 'kept' && stats?.kept !== undefined ? Math.round(stats.kept * 1000) / 10 : stats?.[key]])) as Omit<Row, 'id' | 'link'>;
	$effect(() => {
		if (!shell.noting) return;
		untrack(() => (rows = posts.map(({ id, stats, link }) => ({ id, link: link ?? '', ...shown(stats) }))));
	});
	const shut = () => (shell.noting = undefined);
	function done(event: SubmitEvent) {
		event.preventDefault();
		for (const { id, link, ...row } of rows) {
			const post = desk.post(id);
			// Uno que no es de esa red no se guarda; vacío, se quita.
			if (post) desk.linkTo(id, link.trim() ? (linkOf(post.net, link) ?? post.link) : undefined);
			const had = shown(post?.stats);
			if (columns.every(([key]) => (row[key] ?? undefined) === had[key])) continue;
			const said = columns.flatMap(([key]) => (row[key] == null ? [] : [[key, key === 'kept' ? Math.min(100, Math.max(0, row[key])) / 100 : key === 'seconds' ? Math.max(0, row[key]) : Math.max(0, Math.round(row[key]))]]));
			desk.note(id, row.views == null ? undefined : (Object.fromEntries(said) as Stats));
		}
		shut();
	}
</script>

<Modal open={!!shell.noting} title="Anotar cifras" width="34rem" onclose={shut}>
	<form id="cifras" onsubmit={done}>
		<p class="quiet">Cópialas de cada red. Con las vistas basta.</p>
		{#each rows as row (row.id)}
			{@const net = posts.find((one) => one.id === row.id)?.net}
			{#if net}
				<fieldset>
					<legend><NetMark {net} size={20} />{net}</legend>
					{#each columns as [key, label] (key)}<label><span class="quiet">{label}</span><input class="settings-input figures" type="number" inputmode={key === 'kept' || key === 'seconds' ? 'decimal' : 'numeric'} step={key === 'kept' || key === 'seconds' ? '0.1' : '1'} min="0" max={key === 'kept' ? 100 : undefined} bind:value={row[key]} /></label>{/each}
					<label class="link"><span class="quiet">Enlace, para verlo aquí</span><input class="settings-input" type="url" inputmode="url" autocomplete="off" placeholder="https://" bind:value={row.link} /></label>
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
	.link {
		grid-column: 1 / -1;
	}
	@media (width < 30rem) {
		fieldset {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
