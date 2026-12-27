<script lang="ts">
	import { eased } from '@botzcore/ui/look';
	import { MediaQuery } from 'svelte/reactivity';
	import { fade, fly } from 'svelte/transition';
	import { desk } from '../desk/desk.svelte';
	import type { Piece } from '../desk/types';
	import { rootNow } from '../shell/stage';
	import PostFile from './PostFile.svelte';
	import { shell } from './shell.svelte';

	// La ficha de algo publicado: al lado de la pantalla donde cabe, y por encima donde no.
	const beside = new MediaQuery('(width >= 78rem)', true);
	const piece = $derived(desk.piece(shell.out));
	const open = $derived(!!piece);
	/** Mientras se va, sigue enseñando la última. */
	let shown = $state.raw<Piece>();
	$effect.pre(() => {
		if (piece) shown = piece;
	});
	const shut = () => shell.show();

	let panel = $state<HTMLElement>();
	$effect(() => {
		if (panel && !beside.current) panel.focus({ preventScroll: true });
	});

	function onkeydown(event: KeyboardEvent) {
		// Lo que esté abierto por encima (un menú, un diálogo) se cierra antes que ella.
		if (event.key === 'Escape' && open && !event.defaultPrevented && !rootNow().querySelector('[role="dialog"], [role="menu"], [role="listbox"][data-state="open"]')) shut();
	}
</script>

<svelte:window {onkeydown} />

{#if open}
	{#if !beside.current}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="scrim" transition:fade={eased(200)} onclick={shut}></div>
	{/if}
	<aside bind:this={panel} class={['side', beside.current ? 'sheet' : 'floating']} tabindex="-1" aria-label={shown?.title} transition:fly={shell.phone.current ? { x: '100%', opacity: 1, ...eased(340) } : { x: 16, ...eased(240) }}>
		{#if shown}{#key shown.id}<PostFile piece={shown} net={shell.seenIn} onshut={shut} />{/key}{/if}
	</aside>
{/if}

<style>
	.side {
		position: fixed;
		top: calc(var(--under) + 0.375rem);
		right: max(0.375rem, env(safe-area-inset-right));
		bottom: max(0.375rem, env(safe-area-inset-bottom));
		z-index: 24;
		display: flex;
		flex-direction: column;
		width: min(24.75rem, 100vw - 0.75rem);
		border-radius: var(--radius);
		outline: none;
	}
	.scrim {
		position: fixed;
		inset: var(--under) 0 0;
		z-index: 23;
		background-color: var(--scrim);
	}

	/* Las partes de la ficha. */
	.side :global {
		& .file-head {
			display: flex;
			flex: none;
			align-items: flex-start;
			gap: 0.125rem;
			padding: 0.75rem 0.625rem 0.75rem 1rem;
		}
		& .file-name {
			flex: 1;
			min-width: 0;

			& h2 {
				font-size: 1.0625rem;
				font-weight: 600;
				letter-spacing: -0.012em;
				line-height: 1.5rem;
				overflow-wrap: anywhere;
			}
		}
		& .file-body {
			flex: 1;
			min-height: 0;
			padding: 0 1rem 1.25rem;
			overflow-y: auto;
			overscroll-behavior: contain;
		}
		& .file-part {
			margin-top: 1.5rem;

			& > h3 {
				margin-bottom: 0.5rem;
				font-size: 0.8125rem;
				font-weight: 600;
			}
		}
	}
</style>
