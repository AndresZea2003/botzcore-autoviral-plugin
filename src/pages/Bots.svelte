<script lang="ts">
	import { Avatar, Blank, Button, Dot, seedOf } from '@botzcore/ui';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Plus from '@lucide/svelte/icons/plus';
	import { desk } from '../desk/desk.svelte';
	import { areaName, areaOf, areas } from '../desk/types';
	import { at, goto, page } from '../shell/route.svelte';
	import BotSettings from '../ui/BotSettings.svelte';
	import Head from '../ui/Head.svelte';
	import { shell } from '../ui/shell.svelte';

	// Los bots del equipo, en el orden en que se hace una pieza: quien la piensa, quien la publica, quien contesta y quien mira cómo fue. Cada
	// uno abre lo suyo, que va en la dirección.
	const order = (bot: Parameters<typeof areaOf>[0]) => areas.findIndex((one) => one.value === areaOf(bot));
	const bots = $derived([...desk.bots].sort((a, b) => order(a) - order(b)).map((bot) => ({ bot, asks: desk.data.proposals.filter((one) => one.bot === bot.id).length })));
	const chosen = $derived(desk.bots.find((one) => one.id === page.url.searchParams.get('bot')));
	/** El que se tiene debajo. Solo se mueve ese, o el que trabaja: animarlos a todos gastaba un tercio del procesador con la pantalla quieta. */
	let near = $state<string>();
</script>

<div class="scroll">
	{#if !bots.length}
		<div class="nothing">
			<Blank title="Aún no hay bots">
				Un bot busca ideas, escribe guiones, hace portadas y prepara respuestas, con el permiso que le des.
				{#snippet actions()}<Button look="primary" icon={Plus} label="Sumar el primero" onclick={() => (shell.making = 'bot')} />{/snippet}
			</Blank>
		</div>
	{:else}
		<div class="page">
			<Head title="Bots">
				<span class="by-top"><Button size="small" look="primary" icon={Plus} label="Sumar un bot" onclick={() => (shell.making = 'bot')} /></span>
			</Head>
			<ul>
				{#each bots as { bot, asks } (bot.id)}
					<li class="sheet" onpointerenter={() => (near = bot.id)} onpointerleave={() => (near = undefined)}>
						<a class="bot" href={at(`/bots?bot=${bot.id}`)}>
							<span class={['face', { away: bot.paused || !bot.here }]}><Avatar avatar={bot.look} seed={seedOf(bot.id)} size={64} mood={desk.showing(bot.id)?.mood ?? 'idle'} quiet still={bot.paused || !bot.here || (near !== bot.id && !desk.showing(bot.id))} /></span>
							<span class="who">
								<strong class="cut">{bot.name}</strong>
								<span class="quiet cut">{bot.does || areaName(areaOf(bot))}</span>
							</span>
							{#if !bot.here}<span class="state quiet"><Dot />Ya no está en botzcore</span>{:else if bot.paused}<span class="state quiet"><Dot />En pausa</span>{/if}
							{#if asks}<span class="carries asks">{asks === 1 ? 'Te propone algo' : `Te propone ${asks} cosas`}</span>{/if}
						</a>
						<a class="talk" href={at(`/equipo?con=${bot.id}`)}><MessageCircle size={15} strokeWidth={1.75} />Hablar</a>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<BotSettings bot={chosen} first={page.url.searchParams.get('en') ?? undefined} onclose={() => void goto('/bots')} />

<style>
	.page > ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 26rem), 1fr));
		gap: 0.75rem;
	}
	.talk {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		padding-inline: 1rem;
		border-top: 1px solid var(--color-line);
		border-radius: 0 0 var(--radius) var(--radius);
		font-size: 0.8125rem;
		font-weight: 500;

		& > :global(svg) {
			color: var(--color-muted);
		}
	}
	.bot {
		min-height: 6.25rem;
		border-radius: var(--radius) var(--radius) 0 0;
		display: grid;
		grid-template-columns: 4rem minmax(0, 1fr) auto;
		column-gap: 1rem;
		align-items: center;
		padding: 1rem;
	}
	a {
		transition: background-color 180ms var(--ease-fluid);

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	.face {
		grid-row: span 2;
		transition: opacity 220ms var(--ease-fluid);

		&.away {
			opacity: 0.45;
		}
	}
	.who {
		display: grid;
	}
	strong {
		font-size: 1rem;
		font-weight: 600;
		line-height: 1.5rem;
	}
	.state {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		align-self: start;
	}
	.carries {
		grid-column: 2 / -1;
		align-self: start;
		margin-top: 0.375rem;
		font-size: 0.75rem;
	}
	.asks {
		color: var(--color-acting);
		font-weight: 600;
	}
</style>
