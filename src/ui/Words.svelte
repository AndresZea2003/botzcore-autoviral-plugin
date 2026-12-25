<script lang="ts">
	import { eased } from '@botzcore/ui/look';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { slide } from 'svelte/transition';

	// Una lista corta de cosas escritas, que se cambian en su sitio y a la que se añade al final.
	let { all = $bindable(), label, adds }: { all: string[]; /** Qué es cada una: «Regla de tono». */ label: string; /** Qué se escribe para añadir. */ adds: string } = $props();
	let next = $state('');
	function add(event: SubmitEvent) {
		event.preventDefault();
		if (!next.trim()) return;
		all = [...all, next.trim()];
		next = '';
	}
	const change = (at: number, to: string) => (all = to.trim() ? all.map((one, index) => (index === at ? to.trim() : one)) : all.filter((_, index) => index !== at));
</script>

<ul>
	{#each all as one, at (one)}
		<li transition:slide={eased(200)}><input value={one} aria-label="{label} {at + 1}" autocomplete="off" onchange={(event) => change(at, event.currentTarget.value)} /><button type="button" class="tool" aria-label="Quitar «{one}»" title="Quitar" onclick={() => change(at, '')}><X size={15} strokeWidth={1.75} /></button></li>
	{/each}
</ul>
<form onsubmit={add}><Plus size={16} strokeWidth={1.75} /><input bind:value={next} aria-label={adds} placeholder={adds} maxlength="160" autocomplete="off" onblur={() => next.trim() && ((all = [...all, next.trim()]), (next = ''))} /></form>

<style>
	li,
	form {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.5rem;
		border-radius: var(--round-md);
		font-size: 0.875rem;
	}
	li {
		border-bottom: 1px solid var(--color-line);
	}
	form {
		color: var(--color-muted);
	}
	input {
		flex: 1;
		min-width: 0;
		min-height: 2.25rem;
		padding-inline: 0.25rem;
		border-radius: var(--round-xs);
		background: none;
		color: var(--color-ink);
		outline: none;
		text-overflow: ellipsis;

		&:focus {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		}
	}
	@media (width < 48rem) {
		li,
		form {
			min-height: 3rem;
			font-size: 1rem;
		}
	}
</style>
