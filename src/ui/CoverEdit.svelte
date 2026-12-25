<script lang="ts">
	import { Button, TextField } from '@botzcore/ui';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import X from '@lucide/svelte/icons/x';
	import { keep } from '../desk/files';
	import { inkNames, inks, motifs, type Ink, type Piece, type Pose } from '../desk/types';
	import Cover from './Cover.svelte';
	import { shell } from './shell.svelte';

	// La portada: lo que dice, en cuatro palabras, su tinta y su dibujo, o una foto. Al lado se ve cómo queda.
	let { piece }: { piece: Piece } = $props();
	const poses: { value: Pose | undefined; label: string }[] = [{ value: undefined, label: 'Letra arriba' }, { value: 'abajo', label: 'Letra abajo' }, { value: 'cerca', label: 'Dibujo grande' }];
	let picker = $state<HTMLInputElement>();
	async function photo(file?: File) {
		if (!file) return;
		try {
			piece.cover.photo = await keep(file);
		} catch (error) {
			shell.tell((error as Error).message);
		}
	}
</script>

<div class="cover-edit">
	<div class="art"><Cover cover={piece.cover} /></div>
	<div class="form">
		<TextField label="Lo que dice" hint="Cada renglón llena el ancho. Tres o cuatro palabras se leen mejor.">
			<textarea class="settings-input" rows="3" maxlength="60" bind:value={piece.cover.words}></textarea>
		</TextField>
		<fieldset>
			<legend>Tinta</legend>
			<div class="inks">
				{#each Object.keys(inks) as Ink[] as ink (ink)}
					<label title={inkNames[ink]}><input type="radio" name="tinta" value={ink} bind:group={piece.cover.ink} /><span style:background-color={inks[ink][0]}><i style:background-color={inks[ink][1]}></i><i style:background-color={inks[ink][2]}></i></span><span class="hidden-words">{inkNames[ink]}</span></label>
				{/each}
			</div>
		</fieldset>
		{#if !piece.cover.photo}
			<fieldset>
				<legend>Dibujo</legend>
				<div class="motifs">
					{#each motifs as motif (motif)}
						<label title={motif === 'nada' ? 'Solo letra' : motif}><input type="radio" name="dibujo" value={motif} bind:group={piece.cover.motif} /><span class="small"><Cover cover={{ words: '', ink: piece.cover.ink, motif }} /></span><span class="hidden-words">{motif === 'nada' ? 'Solo letra' : motif}</span></label>
					{/each}
				</div>
			</fieldset>
			{#if !['nada', 'bandas', 'puntos'].includes(piece.cover.motif)}
				<fieldset>
					<legend>Composición</legend>
					<div class="motifs">
						{#each poses as { value, label } (label)}
							<label title={label}><input type="radio" name="composicion" {value} bind:group={piece.cover.pose} /><span class="small"><Cover cover={{ ...piece.cover, pose: value }} /></span><span class="hidden-words">{label}</span></label>
						{/each}
					</div>
				</fieldset>
			{/if}
		{/if}
		<div>
			<input bind:this={picker} type="file" accept="image/*" hidden onchange={(event) => { void photo(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
			{#if piece.cover.photo}<Button look="bordered" icon={X} label="Quitar la foto" onclick={() => (piece.cover.photo = undefined)} />{:else}<Button look="bordered" icon={ImagePlus} label="Usar una foto" onclick={() => picker?.click()} />{/if}
		</div>
	</div>
</div>

<style>
	.cover-edit {
		display: grid;
		grid-template-columns: minmax(0, 17rem) minmax(0, 1fr);
		gap: 1.75rem;
	}
	.art {
		align-self: start;
		overflow: hidden;
		border-radius: var(--round-md);
	}
	textarea {
		resize: none;
	}
	legend {
		margin-bottom: 0.5rem;
		font-size: 0.8125rem;
		font-weight: 500;
	}
	.inks,
	.motifs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.625rem;
	}
	label:has(input[type='radio']) {
		position: relative;
		cursor: pointer;

		& input {
			position: absolute;
			opacity: 0;
		}
		& input + span {
			transition: box-shadow 180ms var(--ease-fluid);
		}
		& input:checked + span {
			box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--color-ink);
		}
		& input:focus-visible + span {
			outline: 2px solid var(--color-ink);
			outline-offset: 5px;
		}
	}
	.inks label > span:not(.hidden-words) {
		display: flex;
		align-items: flex-end;
		gap: 0.1875rem;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0.375rem;
		border-radius: var(--round-sm);
		box-shadow: inset 0 0 0 1px var(--color-line);

		& i {
			width: 0.75rem;
			height: 0.75rem;
			border-radius: 50%;
		}
	}
	.small {
		display: block;
		width: 2.875rem;
		overflow: hidden;
		border-radius: var(--round-sm);
	}
	@container estudio (width < 34rem) {
		.cover-edit {
			grid-template-columns: minmax(0, 1fr);
		}
		.art {
			width: 13rem;
			margin-inline: auto;
		}
	}
</style>
