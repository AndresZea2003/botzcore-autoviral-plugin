<script lang="ts">
	import { PointedFile, viewOf, Whole } from '@botzcore/ui';
	import { onDestroy } from 'svelte';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import { desk } from '../desk/desk.svelte';
	import { keep } from '../desk/files';
	import { heart, Undone, type Pointed } from '../shell/heart.svelte';
	import { shelf } from '../desk/shelf.svelte';
	import { near } from './near';
	import Options from './Options.svelte';
	import { shell } from './shell.svelte';

	// Un archivo que el bot señala en lo que dice, como lo enseña botzcore: visto u oído aquí, traído de la máquina en que está. Además se
	// guarda en Recursos y, si es una imagen, puede ser la portada de una pieza.
	let { bot, session, spoken, nth, file }: { bot: string; session?: string; spoken: string; nth: number; file: Pointed } = $props();
	const looked = $derived({ type: file.kind, name: file.name });
	const picture = $derived(viewOf(looked) === 'picture');
	const seen = $derived(file.kind.startsWith('audio/') || ['picture', 'film', 'paper'].includes(viewOf(looked) ?? ''));
	let blob: Blob | undefined;
	let url = $state<string>();
	let shape = $state<'looking' | 'there' | 'held' | 'gone' | 'off' | 'changed' | 'failed'>('looking');
	let whole = $state<HTMLElement>();
	/** Lo que pesa mucho espera a que se pida. */
	const heavy = 12_000_000;
	async function bring(asked = false) {
		if (url || !session || !seen) return void (shape = 'there');
		if (!asked && file.size > heavy) return void (shape = 'held');
		shape = 'looking';
		try {
			blob ??= await heart.fetch(bot, session, spoken, nth, file);
			url = URL.createObjectURL(blob);
			shape = 'there';
		} catch (wrong) {
			const why = wrong instanceof Undone ? wrong.why : '';
			shape = why === 'missing' ? 'gone' : why === 'changed' ? 'changed' : why === 'offline' || why === 'away' ? 'off' : 'failed';
		}
	}
	onDestroy(() => url && URL.revokeObjectURL(url));
	const pieces = $derived([[{ value: 'recursos', label: 'Guardar en Recursos', icon: FolderOpen }], desk.making.slice(0, 10).map((one) => ({ value: one.id, label: one.title, icon: ImagePlus }))]);
	async function use(id: string) {
		if (id === 'recursos') return keepIt();
		const piece = desk.piece(id);
		if (!piece || !blob) return;
		try {
			piece.cover = { ...piece.cover, photo: await keep(blob) };
			shell.tell(`Es la portada de «${piece.title}»`, { href: `/estudio?pieza=${id}`, label: 'Ver' });
		} catch (error) {
			shell.tell((error as Error).message);
		}
	}
	async function keepIt() {
		try {
			blob ??= await heart.fetch(bot, session!, spoken, nth, file);
			await shelf.keep(new File([blob], file.name, { type: file.kind }), { name: file.name, by: bot, for: bot });
			shell.tell('Guardado en Recursos', { href: '/recursos', label: 'Ver' });
		} catch (wrong) {
			shell.tell((wrong as Error).message);
		}
	}
</script>

<div class="pointed" {@attach near(() => void bring())}>
	<PointedFile file={{ ...looked, size: file.size, path: file.path?.replace(/^\\\\\?\\/, '') ?? file.name, state: shape, ...(url && { src: url }), onask: () => void bring(true), onfail: () => ((url = undefined), (shape = 'failed')) }} onopen={(origin) => (whole = origin)} />
	{#if session && !['gone', 'changed', 'looking'].includes(shape)}
		{#if picture && url}<span class="use"><Options label="Qué hacer con la imagen" groups={pieces} onact={(id) => void use(id)}>{#snippet trigger()}<ImagePlus size={16} strokeWidth={1.75} />{/snippet}</Options></span>
		{:else}<button type="button" class="lead-to" onclick={keepIt}>Guardar en Recursos</button>{/if}
	{/if}
</div>
{#if whole && url}<Whole src={url} name={file.name} kind={viewOf(looked)} origin={whole} onclose={() => (whole = undefined)} />{/if}

<style>
	.pointed {
		position: relative;
		width: min(20rem, 100%);
		margin-block: 0.375rem;
	}
	.use :global(button) {
		position: absolute;
		right: 0.5rem;
		bottom: 0.5rem;
		background-color: var(--color-card);
		color: var(--color-ink);
	}
	.lead-to {
		margin-top: 0.25rem;
		font-size: 0.8125rem;
	}
</style>
