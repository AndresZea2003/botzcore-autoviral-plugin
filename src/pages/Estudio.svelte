<script lang="ts">
	import { Blank, Button } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { desk } from '../desk/desk.svelte';
	import { stageName } from '../desk/types';
	import Thumb from '../ui/Thumb.svelte';
	import Head from '../ui/Head.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import { Few } from '../ui/few.svelte';
	import More from '../ui/More.svelte';
	import { shell } from '../ui/shell.svelte';
	import Studio from '../ui/Studio.svelte';
	import { at, page } from '../shell/route.svelte';

	// El estudio: una pieza abierta, o todas las que están en marcha, en fila como videos cortos, para elegir en cuál trabajar.
	const piece = $derived(desk.piece(page.url.searchParams.get('pieza')));
	const order = ['edicion', 'grabacion', 'guion', 'lista', 'idea'];
	const all = $derived([...desk.making].sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage)));
	const some = new Few(() => all, 30);
</script>

{#if piece}{#key piece.id}<Studio {piece} />{/key}
{:else}
	<div class="scroll">
		<div class="page">
			<Head title="Estudio" group="Crear">
				<span class="by-top"><Button size="small" look="primary" icon={Plus} label="Nueva pieza" onclick={() => (shell.piece = {})} /></span>
			</Head>
			{#if all.length}
				<ul>
					{#each some.list as one (one.id)}
						<li><a href={at(`/estudio?pieza=${one.id}`)}>
							<span class="cover"><Thumb piece={one} tall /></span>
							<strong class="clamp2">{one.title}</strong>
							<span class="under"><span class="quiet">{stageName(one.stage)}</span><span class="marks">{#each one.versions as it (it.net)}<NetMark net={it.net} size={16} />{/each}</span></span>
						</a></li>
					{/each}
					{#if !some.more}<li><button type="button" class="blank" onclick={() => (shell.piece = {})}><Plus size={26} strokeWidth={1.5} />Nueva pieza</button></li>{/if}
				</ul>
				<More of={some} />
			{:else}<Blank title="Nada en el estudio">Empieza una pieza, o conviértela desde una idea.{#snippet actions()}<Button look="primary" icon={Plus} label="Nueva pieza" onclick={() => (shell.piece = {})} />{/snippet}</Blank>{/if}
		</div>
	</div>
{/if}

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(46%, 11.5rem), 1fr));
		gap: 1.5rem 1.25rem;
	}
	a {
		display: grid;
		gap: 0.25rem;
		border-radius: var(--radius);

		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 4px;
		}
		&:hover .cover {
			translate: 0 -4px;
		}
	}
	.cover {
		display: block;
		margin-bottom: 0.375rem;
		overflow: hidden;
		border-radius: var(--radius);
		transition: translate 220ms var(--ease-fluid);
	}
	.blank {
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 0.5rem;
		width: 100%;
		aspect-ratio: 9 / 16;
		border: 1.5px dashed var(--color-line-strong);
		border-radius: var(--radius);
		color: var(--color-muted);
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 4px;
		}
	}
	strong {
		font-size: 0.9375rem;
		font-weight: 600;
		line-height: 1.25rem;
	}
	.under {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
</style>
