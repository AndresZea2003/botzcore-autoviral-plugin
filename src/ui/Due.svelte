<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { written } from '../desk/craft';
	import { desk } from '../desk/desk.svelte';
	import { moment } from '../desk/said';
	import { netOf } from '../desk/types';
	import Cover from './Cover.svelte';
	import NetMark from './NetMark.svelte';
	import { shell } from './shell.svelte';
	import { publishing, send } from './sending';
	import { copy } from './talking';
	import { nets } from '../desk/nets.svelte';
	import Bot from '@lucide/svelte/icons/bot';

	// Lo que ya toca publicar. Lo hace la persona en su red, o un bot si se entró en ella: aquí se copia
	// el texto, se abre la red y se dice que ya salió.
	function text(piece: string, net: string) {
		const version = desk.piece(piece)?.versions.find((one) => one.net === net);
		void copy([version?.title, version && written(version)].filter(Boolean).join('\n\n') || (desk.piece(piece)?.title ?? ''));
	}
</script>

{#if desk.overdue.length}
	<section class="sheet" aria-labelledby="toca">
		<h2 class="part-title" id="toca">Toca publicar</h2>
		<ul>
			{#each desk.overdue as one (one.id)}
				{@const piece = desk.piece(one.piece)}
				{#if piece}
					<li>
						<button type="button" class="art" aria-label="Abrir «{piece.title}»" onclick={() => shell.open(piece.id)}><Cover cover={piece.cover} /></button>
						<span class="lines-of"><strong class="cut">{piece.title}</strong><span class="quiet net"><NetMark net={one.net} size={16} />{moment(one.at)}</span></span>
						<span class="does">
							{#if nets.inside(one.net)}<Button size="small" icon={Bot} label="Que lo publique un bot" onclick={() => send({ net: one.net, post: one.id, ask: publishing(one) })} />{/if}
							<Button size="small" icon={Copy} label="Copiar texto" onclick={() => text(piece.id, one.net)} />
							<Button size="small" icon={ExternalLink} label="Abrir {one.net}" href={netOf(one.net).url} target="_blank" rel="noreferrer" />
							<Button size="small" look="primary" icon={Check} label="Ya salió" onclick={() => desk.published(one.id)} />
						</span>
					</li>
				{/if}
			{/each}
		</ul>
	</section>
{/if}

<style>
	section {
		padding: 1rem 1.125rem;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		padding-block: 0.625rem;

		& + li {
			border-top: 1px solid var(--color-line);
		}
	}
	.art {
		flex: none;
		width: 2.25rem;
		overflow: hidden;
		border-radius: var(--round-xs);
		cursor: pointer;
	}
	.lines-of {
		flex: 1 1 12rem;
	}
	.net {
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
	.does {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	@media (width < 48rem) {
		.does {
			flex: 1 1 100%;
			justify-content: space-between;

			/* Lo que cierra el recado, a lo ancho y a mano. */
			& > :global(:last-child) {
				flex: 1 1 100%;
				justify-content: center;
			}
		}
	}
</style>
