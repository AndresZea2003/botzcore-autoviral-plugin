<script lang="ts">
	import { Button } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import { fly } from 'svelte/transition';
	import { shell } from './shell.svelte';
	import { desk } from '../desk/desk.svelte';
	import { at, page } from '../shell/route.svelte';

	// Lo último que se hizo, un momento, con cómo deshacerlo. No se va mientras se apunta o se llega a ello.
	let held = $state(false);
	$effect(() => {
		if (!desk.last || held) return;
		const gone = setTimeout(() => (desk.last = undefined), 7000);
		return () => clearTimeout(gone);
	});
	/** Lo que sigue sin guardarse se dice hasta que se guarde; si solo es un corte de unos segundos, no. */
	let late = $state(false);
	$effect(() => {
		late = false;
		if (!desk.unsaved) return;
		const said = setTimeout(() => (late = true), desk.unsaved === 'full' ? 0 : 6000);
		return () => clearTimeout(said);
	});
</script>

<div class={['place', { above: ['/comentarios', '/equipo'].includes(page.url.pathname) }]} role="status">
	{#if shell.told && !desk.last}
		<div class={['floating undo', { only: !shell.telling }]} transition:fly={{ y: 12, ...eased(220) }}><span>{shell.told}</span>{#if shell.telling}{@const lead = shell.telling}<Button size="small" label={lead.label} href={'href' in lead ? at(lead.href) : undefined} onclick={() => ((shell.told = ''), 'act' in lead && lead.act())} />{/if}</div>
	{/if}
	{#if late && !desk.last && !shell.told}
		<div class="floating undo only late" transition:fly={{ y: 12, ...eased(220) }}>{desk.unsaved === 'full' ? 'Tu canal está lleno: lo nuevo no se guarda. Elimina piezas o ideas viejas.' : 'Hay cambios sin guardar: botzcore no contesta. Se sigue intentando.'}</div>
	{/if}
	{#if desk.last}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="floating undo" transition:fly={{ y: 12, ...eased(220) }} onpointerenter={() => (held = true)} onpointerleave={() => (held = false)} onfocusin={() => (held = true)} onfocusout={() => (held = false)}>
			<span>{desk.last.said}</span>
			<Button size="small" label="Deshacer" onclick={() => ((held = false), desk.undo())} />
		</div>
	{/if}
</div>

<style>
	.place {
		position: fixed;
		inset: auto 0 max(1rem, env(safe-area-inset-bottom));
		z-index: 45;
		display: grid;
		place-items: center;
		padding-inline: 1rem;
		pointer-events: none;
	}
	/* En un chat, arriba, bajo su cabecera: abajo están lo último que se dijo y donde se escribe. */
	.above {
		inset: calc(var(--under) + 7rem) 0 auto;
	}
	@media (width < 48rem) {
		.place {
			bottom: var(--foot-room);
			/* Detrás de los menús, que ahí salen desde abajo: si no, tapa lo que se va a elegir. */
			z-index: 39;
		}
		.above {
			inset: var(--head-room) 0 auto;
		}
	}
	.undo {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		max-width: 100%;
		padding: 0.25rem 0.25rem 0.25rem 0.875rem;
		border-radius: var(--radius);
		font-size: 0.875rem;
		pointer-events: auto;

		&.only {
			padding: 0.5rem 0.875rem;
		}
	}
</style>
