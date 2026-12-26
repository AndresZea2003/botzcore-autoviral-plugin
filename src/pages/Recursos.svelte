<script lang="ts">
	import { Blank, Button } from '@botzcore/ui';
	import FileText from '@lucide/svelte/icons/file-text';
	import LinkIcon from '@lucide/svelte/icons/link';
	import Music from '@lucide/svelte/icons/music';
	import Play from '@lucide/svelte/icons/play';
	import Plus from '@lucide/svelte/icons/plus';
	import { desk } from '../desk/desk.svelte';
	import { kindOf, shelf } from '../desk/shelf.svelte';
	import Face from '../ui/Face.svelte';
	import Head from '../ui/Head.svelte';
	import { shell } from '../ui/shell.svelte';
	import { at, page } from '../shell/route.svelte';

	// La carpeta de recursos: referencias, estilos y lo que hacen los bots. Lo de todos lo ve cualquiera; lo de un bot, solo él.
	const from = $derived(desk.bot(page.url.searchParams.get('de') ?? '')?.id);
	const listed = $derived(shelf.all.filter((one) => !from || one.for === from));
	const owners = $derived(desk.bots.filter((one) => one.id === from || desk.data.assets.some((it) => it.for === one.id)));
	let over = $state(false);
	function dropped(event: DragEvent) {
		event.preventDefault();
		over = false;
		const files = [...(event.dataTransfer?.files ?? [])];
		if (files.length) shell.asset = { files, for: from };
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class={['scroll', { over }]} ondragover={(event) => (event.preventDefault(), (over = true))} ondragleave={() => (over = false)} ondrop={dropped}>
	<div class="page">
		<Head title="Recursos" group="Canal"><Button look="primary" icon={Plus} label="Añadir" onclick={() => (shell.asset = { for: from })} /></Head>
		{#if owners.length}
			<nav class="kinds" aria-label="De quién">
				<a class="chip" href={at('/recursos')} aria-current={from ? undefined : 'page'}>Todo</a>
				{#each owners as one (one.id)}<a class="chip" href={at(`/recursos?de=${one.id}`)} aria-current={from === one.id ? 'page' : undefined}><Face who={one.id} size={20} still />{one.name}</a>{/each}
			</nav>
		{/if}
		{#if listed.length}
			<ul>
				{#each listed as one (one.id)}
					{@const [mini, kind] = [shelf.mini(one.id), kindOf(one)]}
					<li><button type="button" onclick={() => (shell.asset = { id: one.id })}>
						<span class="art sheet">
							{#if mini}<img src={mini} alt="" />{:else if kind === 'enlace'}<LinkIcon size={26} strokeWidth={1.5} />{:else if kind === 'audio'}<Music size={26} strokeWidth={1.5} />{:else if kind === 'video'}<Play size={26} strokeWidth={1.5} />{:else}<FileText size={26} strokeWidth={1.5} />{/if}
							{#if mini && kind === 'video'}<span class="start"><Play size={16} fill="currentColor" strokeWidth={0} /></span>{/if}
							{#if one.for}<span class="whose"><Face who={one.for} size={24} still /></span>{/if}
						</span>
						<strong class="cut">{one.name}</strong>
						{#if one.about}<span class="quiet clamp2">{one.about}</span>{/if}
					</button></li>
				{/each}
			</ul>
		{:else}
			<div class="sheet"><Blank title={from ? `La carpeta de ${desk.nameOf(from)} está vacía` : 'Aún no hay recursos'}>Deja aquí referencias y estilos. Tus bots los buscan cuando les pides algo parecido.{#snippet actions()}<Button look="primary" icon={Plus} label="Añadir" onclick={() => (shell.asset = { for: from })} />{/snippet}</Blank></div>
		{/if}
	</div>
</div>

<style>
	.over {
		box-shadow: inset 0 0 0 2px var(--color-ink);
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin-bottom: 1.25rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
		gap: 1.25rem 1rem;
	}
	li button {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		width: 100%;
		border-radius: var(--round-md);
		text-align: left;
		cursor: pointer;
		outline-offset: 3px;

		& strong {
			margin-top: 0.5rem;
			font-size: 0.875rem;
			font-weight: 600;
		}
		& .clamp2 {
			font-size: 0.8125rem;
		}
	}
	.art {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 4 / 5;
		overflow: hidden;
		color: var(--color-muted);

		& img {
			width: 100%;
			height: 100%;
			min-height: 0;
			object-fit: cover;
			transition: scale 320ms var(--ease-fluid);
		}
	}
	li button:hover img {
		scale: 1.03;
	}
	.start {
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background-color: rgb(0 0 0 / 55%);
		color: #fff;
	}
	.whose {
		position: absolute;
		bottom: 0.5rem;
		left: 0.5rem;
	}
	@media (width < 48rem) {
		ul {
			grid-template-columns: 1fr 1fr;
			gap: 1rem 0.75rem;
		}
		.kinds {
			flex-wrap: nowrap;
			overflow-x: auto;
		}
	}
</style>
