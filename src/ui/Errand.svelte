<script lang="ts">
	import { Button } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Hand from '@lucide/svelte/icons/hand';
	import { slide } from 'svelte/transition';
	import { desk } from '../desk/desk.svelte';
	import { errands } from '../desk/errands.svelte';
	import Face from './Face.svelte';
	import NetMark from './NetMark.svelte';
	import { Sight as Seeing } from './seeing.svelte';
	import Sight from './Sight.svelte';

	// El bot que está dentro de una red: qué hace, verlo en directo, tomarle el control o pararlo. Cuando va a mandar algo, se ve cómo quedó y
	// con qué texto, y no sale hasta que la persona diga que sí.
	const sight = new Seeing();
	let seeing = $state(false);
	const on = $derived(errands.now);
	/** Al acabar se sigue viendo cuál era, hasta que se va del todo. */
	let was: typeof on;
	const now = $derived((was = on ?? was));
	const asked = $derived(errands.asked);
	const words = $derived(
		!now ? '' : asked ? 'Espera tu visto bueno' : now.phase === 'tuyo' || sight.mine ? 'Lo llevas tú' : now.phase === 'entrando' ? `Abriendo ${now.net}…` : now.phase === 'pensando' ? 'Leyendo la página…' : 'Moviéndose por la página…'
	);
</script>

{#if on && now}
	<section class="sheet" aria-label="Encargo en {now.net}" transition:slide={eased(240)}>
		<header>
			<span class="who"><Face who={now.bot} size={40} live={!asked} /><span class="from"><NetMark net={now.net} size={18} /></span></span>
			<div class="lines-of"><strong class="cut">{desk.nameOf(now.bot)} en {now.net}</strong><span class="quiet cut" role="status">{words}</span></div>
			<Button size="small" icon={seeing ? EyeOff : Eye} label={seeing ? 'Ocultar' : 'Ver'} aria-expanded={seeing} onclick={() => (seeing = !seeing)} />
			<Button size="small" label="Parar" onclick={() => errands.stop()} />
		</header>
		{#if seeing}
			<div class="live" transition:slide={eased(240)}>
				<Sight {sight} label="{now.net}, como lo ve {desk.nameOf(now.bot)}" waiting="Abriendo {now.net}…" />
				{#if !asked}<Button size="small" look={sight.mine ? 'primary' : 'bordered'} icon={Hand} label={sight.mine ? 'Devolver el control' : 'Tomar el control'} onclick={() => sight.take(!sight.mine)} />{/if}
			</div>
		{/if}
		{#if asked}
			<div class="ask" in:slide={eased(240)}>
				{#if asked.shot && !seeing}<img src="data:image/jpeg;base64,{asked.shot}" alt="Así está la página" />{/if}
				<div class="what">
					<p>Va a pulsar <strong>«{asked.label || 'Enviar'}»</strong>{asked.file ? ` con ${asked.file}` : ''}.</p>
					{#each asked.drafts as draft, at (at)}<blockquote>{draft}</blockquote>{/each}
					<div class="ends"><Button label="No" onclick={() => errands.decide(false)} /><Button look="primary" label="Sí, adelante" onclick={() => errands.decide(true)} /></div>
				</div>
			</div>
		{/if}
	</section>
{/if}

<style>
	section {
		margin-bottom: 1rem;
		padding: 0.875rem 1rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.who {
		position: relative;
		flex: none;
		margin-right: 0.375rem;
	}
	.from {
		position: absolute;
		right: -0.25rem;
		bottom: -0.25rem;
	}
	.live {
		display: grid;
		justify-items: start;
		gap: 0.625rem;
		padding-top: 0.875rem;

		& > :global(:first-child) {
			width: 100%;
		}
	}
	.ask {
		display: grid;
		gap: 1rem;
		padding-top: 0.875rem;

		& img {
			width: 100%;
			border-radius: var(--round-md);
			box-shadow: 0 0 0 1px var(--color-line);
		}
	}
	.what {
		display: grid;
		align-content: start;
		gap: 0.75rem;
	}
	blockquote {
		max-height: 12rem;
		overflow-y: auto;
		padding: 0.625rem 0.875rem;
		border-radius: var(--round-md);
		background-color: color-mix(in oklab, var(--color-ink) 5%, transparent);
		white-space: pre-line;
	}
	.ends {
		display: flex;
		justify-content: flex-end;
		gap: 0.375rem;
	}
	@media (width >= 64rem) {
		.ask:has(img) {
			grid-template-columns: 3fr 2fr;
		}
	}
</style>
