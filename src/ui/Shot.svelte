<script lang="ts">
	import { onDestroy } from 'svelte';
	import FileIcon from '@lucide/svelte/icons/file';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import { desk } from '../desk/desk.svelte';
	import { keep } from '../desk/files';
	import { heart, type Pointed } from '../shell/heart.svelte';
	import { near } from './near';
	import Options from './Options.svelte';
	import { shell } from './shell.svelte';

	// Un archivo que el bot señala en lo que dice. Si es una imagen, se ve aquí, traída de la máquina en que está, y puede ser la portada
	// de una pieza.
	let { bot, spoken, nth, file }: { bot: string; spoken: string; nth: number; file: Pointed } = $props();
	const picture = $derived(file.kind.startsWith('image/') && file.size < 12_000_000);
	let blob: Blob | undefined;
	let url = $state<string>();
	let gone = $state(false);
	async function bring() {
		const session = desk.talkOf(bot)?.session;
		if (!picture || blob || !session) return;
		try {
			blob = await heart.fetch(bot, session, spoken, nth, file);
			url = URL.createObjectURL(blob);
		} catch {
			gone = true;
		}
	}
	onDestroy(() => url && URL.revokeObjectURL(url));
	const pieces = $derived([desk.making.slice(0, 10).map((one) => ({ value: one.id, label: one.title, icon: ImagePlus }))]);
	async function use(id: string) {
		const piece = desk.piece(id);
		if (!piece || !blob) return;
		try {
			piece.cover = { ...piece.cover, photo: await keep(blob) };
			shell.tell(`Es la portada de «${piece.title}»`, { href: `/estudio?pieza=${id}`, label: 'Ver' });
		} catch (error) {
			shell.tell((error as Error).message);
		}
	}
</script>

{#if picture && !gone}
	<figure {@attach near(() => void bring())}>
		{#if url}<img src={url} alt={file.name} />{#if pieces[0].length}<Options label="Usar de portada" groups={pieces} onact={(id) => void use(id)}>{#snippet trigger()}<ImagePlus size={16} strokeWidth={1.75} />{/snippet}</Options>{/if}{/if}
	</figure>
{:else}<p class="quiet"><FileIcon size={14} strokeWidth={1.75} /><span class="cut">{file.name}{gone ? ', ya no está' : ''}</span></p>{/if}

<style>
	figure {
		position: relative;
		width: min(20rem, 100%);
		min-height: 8rem;
		margin-block: 0.375rem;
		overflow: hidden;
		border-radius: calc(var(--bubble) * 0.7);
		background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);

		& :global(button) {
			position: absolute;
			right: 0.5rem;
			bottom: 0.5rem;
			background-color: var(--color-card);
			color: var(--color-ink);
		}
	}
	img {
		display: block;
		width: 100%;
	}
	p {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
</style>
