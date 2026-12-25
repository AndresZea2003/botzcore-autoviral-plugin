<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import { lengthOf } from '../desk/craft';
	import { brief, clock } from '../desk/said';
	import type { Piece } from '../desk/types';
	import Cover from './Cover.svelte';

	// La portada como miniatura de un video: lo que dura en la esquina, lo que se ha visto si ya salió, y abajo la tira con lo que va grabado.
	let { piece, tall = false, views, small = false }: { piece: Piece; tall?: boolean; views?: number; /** Sin sitio para letra: solo la tira. */ small?: boolean } = $props();
	const seconds = $derived(lengthOf(piece));
	const shots = $derived(piece.script.filter((one) => one.shot).length);
	/** Lo que lleva hecho: las tomas mientras se graba, y entera cuando ya solo falta editarla o sacarla. */
	const done = $derived(views !== undefined || piece.stage === 'idea' ? 0 : ['edicion', 'lista'].includes(piece.stage) ? 1 : shots / Math.max(1, piece.script.length));
</script>

<span class="thumb">
	<Cover cover={piece.cover} {tall} />
	{#if views !== undefined}<span class="seen figures"><Play size={13} fill="currentColor" strokeWidth={0} />{brief(views)}<span class="hidden-words"> vistas</span></span>
	{:else if seconds && !small}<span class="long figures"><span class="hidden-words">Dura </span>{clock(seconds)}</span>{/if}
	{#if done}<span class="done" role="img" aria-label="{Math.round(done * 100)} % grabado"><span style:width="{done * 100}%"></span></span>{/if}
</span>

<style>
	.thumb {
		position: relative;
		display: block;
		overflow: hidden;
		border-radius: inherit;
	}
	.long {
		position: absolute;
		right: 0.375rem;
		bottom: 0.5625rem;
		padding: 0.0625rem 0.3125rem;
		border-radius: 0.3125rem;
		background-color: rgb(0 0 0 / 0.78);
		color: #ffffff;
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.0625rem;
	}
	.seen {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		align-items: center;
		gap: 0.25rem;
		padding: 1.75rem 0.5rem 0.4375rem;
		background: linear-gradient(transparent, rgb(0 0 0 / 0.72));
		color: #ffffff;
		font-size: 0.8125rem;
		font-weight: 650;
		line-height: 1rem;
	}
	.done {
		position: absolute;
		inset: auto 0 0;
		height: 0.25rem;
		background-color: rgb(255 255 255 / 0.55);

		& > span {
			display: block;
			height: 100%;
			background-color: #e8103a;
			transition: width 280ms var(--ease-fluid);
		}
	}
</style>
