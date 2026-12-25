<script lang="ts">
	import type { Cover as Art } from '../desk/types';
	import Cover from './Cover.svelte';

	// Unas miniaturas entre las que se elige una, tocándola.
	let { covers, pick = $bindable(), name }: { covers: Art[]; pick: number; name: string } = $props();
</script>

<fieldset>
	<legend class="hidden-words">Miniaturas para elegir</legend>
	{#each covers as cover, at (at)}
		<label><input type="radio" {name} value={at} bind:group={pick} /><span class="art"><Cover {cover} /></span><span class="hidden-words">Opción {at + 1}</span></label>
	{/each}
</fieldset>

<style>
	fieldset {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 9rem));
		gap: 0.75rem;
		padding: 0.25rem;
	}
	label {
		position: relative;
		cursor: pointer;
	}
	input {
		position: absolute;
		opacity: 0;
	}
	.art {
		display: block;
		overflow: hidden;
		border-radius: var(--round-md);
		transition: box-shadow 180ms var(--ease-fluid), scale 220ms var(--ease-fluid);
	}
	label:hover .art {
		scale: 1.02;
	}
	input:checked + .art {
		box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--color-ink);
	}
	input:focus-visible + .art {
		outline: 2px solid var(--color-ink);
		outline-offset: 5px;
	}
	@media (prefers-reduced-motion: reduce) {
		label:hover .art {
			scale: none;
		}
	}
</style>
