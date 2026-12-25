<script lang="ts">
	import Bookmark from '@lucide/svelte/icons/bookmark';
	import Heart from '@lucide/svelte/icons/heart';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Send from '@lucide/svelte/icons/send';
	import { desk } from '../desk/desk.svelte';
	import { type Net, type Piece } from '../desk/types';
	import Cover from './Cover.svelte';
	import Face from './Face.svelte';

	// Cómo se verá en una red, más o menos: el video a pantalla completa con su texto encima, o la publicación en una lista. No imita
	// la pantalla de ninguna: solo enseña cuánto texto se alcanza a leer.
	let { piece, net }: { piece: Piece; net: Net } = $props();
	const version = $derived(piece.versions.find((one) => one.net === net));
	const account = $derived(desk.accountOf(net) ?? desk.name);
	const feed = $derived(net === 'X' || net === 'Threads' || net === 'Facebook');
	const text = $derived(version?.text.trim() || (feed ? piece.hook || piece.title : ''));
</script>

<figure class={['phone', { feed }]} aria-label="Cómo se verá en {net}">
	{#if feed}
		<div class="post">
			<Face who="canal" name={account.replace('@', '')} size={34} />
			<div class="col">
				<strong class="cut">{account}</strong>
				<p>{text}</p>
				{#if version?.tags.length}<p class="tags">{version.tags.map((one) => `#${one}`).join(' ')}</p>{/if}
				<div class="art"><Cover cover={piece.cover} /></div>
				<div class="under" aria-hidden="true"><Heart size={17} strokeWidth={1.75} /><MessageCircle size={17} strokeWidth={1.75} /><Send size={17} strokeWidth={1.75} /></div>
			</div>
		</div>
	{:else}
		<div class="video"><Cover cover={piece.cover} tall /></div>
		<div class="acts" aria-hidden="true"><Heart size={24} fill="currentColor" strokeWidth={0} /><MessageCircle size={24} fill="currentColor" strokeWidth={0} /><Bookmark size={24} fill="currentColor" strokeWidth={0} /><Send size={23} fill="currentColor" strokeWidth={0} /></div>
		<div class="text">
			<strong class="cut">{account}</strong>
			{#if version?.title}<p class="titled">{version.title}</p>{/if}
			{#if text}<p class="clamp2">{text}</p>{:else}<p class="none">Aún sin texto para {net}</p>{/if}
			{#if version?.tags.length}<p class="cut">{version.tags.map((one) => `#${one}`).join(' ')}</p>{/if}
		</div>
	{/if}
</figure>

<style>
	.phone {
		position: relative;
		aspect-ratio: 9 / 16;
		width: 100%;
		overflow: hidden;
		border-radius: 1.5rem;
		background-color: #141414;
		box-shadow: 0 0 0 0.3125rem light-dark(#1b1b1b, #000), 0 0 0 0.375rem light-dark(#1b1b1b, #3a3a3a);
		color: #fff;
		font-size: 0.75rem;
		line-height: 1rem;
	}
	.video {
		position: absolute;
		inset: 0;
	}
	.text {
		position: absolute;
		inset: auto 0 0;
		display: grid;
		gap: 0.125rem;
		padding: 3.5rem 3.25rem 1rem 0.875rem;
		background: linear-gradient(transparent, rgb(0 0 0 / 0.62) 40%, rgb(0 0 0 / 0.78));

		& strong {
			font-size: 0.8125rem;
		}
	}
	.titled {
		font-weight: 600;
	}
	.none {
		opacity: 0.85;
	}
	.acts {
		position: absolute;
		right: 0.625rem;
		bottom: 1.125rem;
		z-index: 1;
		display: grid;
		gap: 0.875rem;
		filter: drop-shadow(0 0 3px rgb(0 0 0 / 0.6));
	}
	.feed {
		background-color: light-dark(#fff, #161616);
		color: light-dark(#111, #f2f2f2);
		overflow-y: auto;
		scrollbar-width: none;
	}
	.post {
		display: flex;
		gap: 0.625rem;
		padding: 2rem 0.875rem 1rem;
	}
	.col {
		flex: 1;
		min-width: 0;

		& p {
			margin-top: 0.125rem;
			font-size: 0.8125rem;
			line-height: 1.125rem;
			overflow-wrap: anywhere;
			white-space: pre-line;
		}
	}
	.tags {
		color: var(--color-link);
	}
	.art {
		margin-top: 0.625rem;
		overflow: hidden;
		border-radius: 0.75rem;
	}
	.under {
		display: flex;
		gap: 1.25rem;
		margin-top: 0.625rem;
	}
</style>
