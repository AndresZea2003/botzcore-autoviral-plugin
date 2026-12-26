<script lang="ts">
	import { Button, ConfirmButton, Modal, Select, TextField } from '@botzcore/ui';
	import Download from '@lucide/svelte/icons/download';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Upload from '@lucide/svelte/icons/upload';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { kindOf, named, shelf } from '../desk/shelf.svelte';
	import { inview } from './inview';
	import { shell } from './shell.svelte';

	// Un recurso: se ve, se dice para qué sirve y de quién es. O unos nuevos, del aparato o por su enlace.
	const largest = 300 * 1024 * 1024;
	const one = $derived(shelf.get(shell.asset?.id ?? ''));
	let files = $state.raw<File[]>([]);
	let name = $state('');
	let about = $state('');
	let whose = $state('');
	let link = $state('');
	let src = $state<string>();
	let trouble = $state('');
	let busy = $state(false);
	let picker = $state<HTMLInputElement>();
	const kind = $derived(one && kindOf(one));
	$effect(() => {
		const asked = shell.asset;
		if (!asked) return;
		untrack(() => {
			[files, name, about, whose, link] = [asked.files ?? [], one?.name ?? '', one?.about ?? '', one?.for ?? asked.for ?? '', one?.link ?? ''];
			[src, trouble, busy] = [undefined, '', false];
			if (one && !one.link && ['imagen', 'video', 'audio'].includes(kindOf(one))) void shelf.whole(one).then((url) => shell.asset === asked && (src = url), (wrong) => (trouble = (wrong as Error).message));
		});
	});
	const shut = () => (shell.asset = undefined);
	const bare = (file: File) => file.name.replace(/\.\w{2,5}$/, '');
	const site = (href: string) => {
		try {
			const url = new URL(/^https?:/i.test(href) ? href : `https://${href}`);
			return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url : undefined;
		} catch {
			return undefined;
		}
	};
	const ready = $derived(!busy && (one ? !!name.trim() : files.length ? true : !!site(link.trim())));
	async function done(event: SubmitEvent) {
		event.preventDefault();
		if (!ready) return;
		const what = { ...(about.trim() && { about: about.trim() }), ...(whose && { for: whose }) };
		if (one) {
			one.name = name.trim();
			one.about = about.trim() || undefined;
			one.for = whose || undefined;
			return shut();
		}
		if (!files.length) {
			const url = site(link.trim())!;
			shelf.link(url.href, { name: name.trim() || url.hostname.replace(/^www\./, ''), by: 'yo', ...what });
			return shut();
		}
		if (files.some((it) => it.size > largest)) return void (trouble = 'Cada archivo puede pesar hasta 300 MB.');
		[busy, trouble] = [true, ''];
		try {
			while (files.length) {
				await shelf.keep(files[0], { name: (files.length === 1 && name.trim()) || bare(files[0]), by: 'yo', ...what });
				files = files.slice(1);
			}
			shut();
		} catch (wrong) {
			trouble = (wrong as Error).message;
		} finally {
			busy = false;
		}
	}
	async function download() {
		try {
			Object.assign(document.createElement('a'), { href: await shelf.whole(one!), download: named(one!) }).click();
		} catch (wrong) {
			trouble = (wrong as Error).message;
		}
	}
	async function drop() {
		try {
			await shelf.drop(one!.id);
			shut();
		} catch (wrong) {
			trouble = (wrong as Error).message;
		}
	}
</script>

<Modal open={!!shell.asset} title={one ? one.name : 'Añadir a Recursos'} width="30rem" onclose={shut}>
	<form id="recurso" class="form" onsubmit={done}>
		{#if one}
			{#if kind === 'imagen'}<div class="seen">{#if src ?? shelf.mini(one.id)}<img src={src ?? shelf.mini(one.id)} alt={one.name} />{/if}</div>
			<!-- svelte-ignore a11y_media_has_caption -->
			{:else if kind === 'video'}<div class="seen">{#if src}<video {src} controls playsinline poster={shelf.mini(one.id)}></video>{:else if shelf.mini(one.id)}<img src={shelf.mini(one.id)} alt={one.name} />{/if}</div>
			{:else if kind === 'audio' && src}<audio {src} controls></audio>{/if}
			<div class="reach">
				{#if one.link}<Button size="small" look="bordered" icon={ExternalLink} label="Abrir el enlace" href={one.link} target="_blank" rel="noreferrer" />
				{:else}<Button size="small" look="bordered" icon={Download} label="Descargar" onclick={() => void download()} />{/if}
				<ConfirmButton size="small" tone="danger" label="Quitar" asked="¿Quitarlo?" onconfirm={() => void drop()} />
			</div>
		{:else}
			<button type="button" class="pick" onclick={() => picker?.click()}><Upload size={20} strokeWidth={1.75} />{files.length ? (files.length === 1 ? files[0].name : `${files.length} archivos`) : 'Elegir archivos'}</button>
			<input bind:this={picker} type="file" multiple hidden onchange={(event) => { files = [...(event.currentTarget.files ?? [])]; event.currentTarget.value = ''; }} />
			{#if !files.length}<TextField label="O un enlace"><input class="settings-input" inputmode="url" autocomplete="off" bind:value={link} placeholder="Pega aquí la dirección" /></TextField>{/if}
		{/if}
		{#if files.length < 2}<TextField label="Nombre"><input class="settings-input" maxlength="80" autocomplete="off" bind:value={name} placeholder={files.length ? bare(files[0]) : ''} /></TextField>{/if}
		<TextField label="Para qué sirve" hint={one ? undefined : 'Con esto lo encuentran tus bots.'}><input class="settings-input" maxlength="200" autocomplete="off" bind:value={about} placeholder="Estilo de animación con papel recortado" /></TextField>
		<TextField label="De quién" group><Select bind:value={whose} options={[{ value: '', label: 'De todos los bots' }, ...desk.bots.map((it) => ({ value: it.id, label: `Solo de ${it.name}` }))]} label="De quién" /></TextField>
		{#if trouble}<p class="trouble" role="alert" use:inview>{trouble}</p>{/if}
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="recurso" look="primary" disabled={!ready} label={busy ? `Guardando… ${Math.round((shelf.keeping ?? 0) * 100)} %` : 'Guardar'} />
	{/snippet}
</Modal>

<style>
	.seen {
		display: grid;
		place-items: center;
		overflow: hidden;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);

		& :is(img, video) {
			max-width: 100%;
			max-height: 34vh;
		}
	}
	audio {
		width: 100%;
	}
	.reach {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.pick {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.625rem;
		min-height: 5rem;
		padding: 1rem;
		border: 1.5px dashed var(--color-line-strong);
		border-radius: var(--round-md);
		font-weight: 500;
		overflow-wrap: anywhere;
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
	}
	.trouble {
		color: var(--color-danger, var(--color-ink));
	}
</style>
