<script lang="ts">
	import { Button, TextField } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Copy from '@lucide/svelte/icons/copy';
	import { slide } from 'svelte/transition';
	import { adapt, roomOf, written } from '../desk/craft';
	import { desk } from '../desk/desk.svelte';
	import { count } from '../desk/said';
	import { netOf, nets, type Net, type Piece, type Version } from '../desk/types';
	import NetMark from './NetMark.svelte';
	import { copy } from './talking';

	// Lo que se lee en cada red. Se elige en cuáles sale, se escribe una vez y se pasa a las demás con el largo y las etiquetas de cada una.
	let { piece, net = $bindable() }: { piece: Piece; /** La que se está mirando al lado. */ net: Net } = $props();
	const has = (value: Net) => piece.versions.some((one) => one.net === value);
	const tagsOf = (text: string) => [...new Set(text.split(/[\s,#]+/).filter(Boolean))];
	function spread(from: Version) {
		piece.versions = piece.versions.map((one) => (one.net === from.net ? one : adapt(from, one.net, piece)));
	}
	function group(one: Version, tags: string[]) {
		one.tags = tags.every((tag) => one.tags.includes(tag)) ? one.tags.filter((tag) => !tags.includes(tag)) : [...new Set([...one.tags, ...tags])];
	}
	function toggle(value: Net) {
		desk.outlet(piece.id, value, !has(value));
		if (has(value)) net = value;
	}
</script>

<div class="nets" role="group" aria-label="Dónde sale">
	{#each nets as { value } (value)}<button type="button" class="toggle" aria-pressed={has(value)} onclick={() => toggle(value)}><NetMark net={value} size={22} />{value}</button>{/each}
</div>

{#each piece.versions as one (one.net)}
	{@const left = roomOf(one)}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<section transition:slide={eased(240)} onfocusin={() => (net = one.net)}>
		<header>
			<NetMark net={one.net} size={24} />
			<h2 class="part-title">{one.net}</h2>
			<span class={['quiet figures', { late: left < 0 }]}>{left < 0 ? `Sobran ${count(-left)} letras` : `Quedan ${count(left)}`}</span>
			<button type="button" class="tool" aria-label="Copiar el texto de {one.net}" title="Copiar" onclick={() => copy(written(one))}><Copy size={15} strokeWidth={1.75} /></button>
		</header>
		{#if netOf(one.net).titled}
			<TextField label="Título" problem={(one.title?.length ?? 0) > netOf(one.net).titled! ? 'Es muy largo: se cortará.' : undefined}><input class="settings-input" bind:value={one.title} autocomplete="off" /></TextField>
		{/if}
		<textarea class="settings-input" rows="3" aria-label="Texto para {one.net}" placeholder="Lo que se lee debajo del video" bind:value={one.text}></textarea>
		{#if one.net !== 'X' && one.net !== 'Threads'}
			<input class="settings-input" aria-label="Etiquetas de {one.net}" placeholder="Etiquetas, separadas por espacios" value={one.tags.map((tag) => `#${tag}`).join(' ')} onchange={(event) => (one.tags = tagsOf(event.currentTarget.value))} autocomplete="off" />
		{/if}
		<footer>
			{#if one.net !== 'X' && one.net !== 'Threads'}{#each desk.data.kit.tags as set (set.name)}<button type="button" class="chip" aria-pressed={set.tags.every((tag) => one.tags.includes(tag))} title={set.tags.map((tag) => `#${tag}`).join(' ')} onclick={() => group(one, set.tags)}>{set.name}</button>{/each}{/if}
			{#if piece.versions.length > 1 && one.text.trim()}<span class="spread"><Button size="small" label="Pasarlo a las demás" onclick={() => spread(one)} /></span>{/if}
		</footer>
	</section>
{:else}
	<p class="quiet none">Elige en qué redes sale y aquí escribes el texto de cada una.</p>
{/each}

<style>
	.nets {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	section {
		display: grid;
		gap: 0.625rem;
		padding-top: 1.5rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;

		& .quiet {
			margin-left: auto;
		}
	}
	textarea {
		field-sizing: content;
		min-height: 5rem;
		resize: none;
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem;
	}
	.spread {
		margin-left: auto;
	}
	.none {
		padding-block: 2rem;
	}
</style>
