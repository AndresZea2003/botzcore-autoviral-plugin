<script lang="ts">
	import { ago, Button, Select } from '@botzcore/ui';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import LogOut from '@lucide/svelte/icons/log-out';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Send from '@lucide/svelte/icons/send';
	import { desk } from '../desk/desk.svelte';
	import { errands } from '../desk/errands.svelte';
	import { nets } from '../desk/nets.svelte';
	import { nets as all, ways, type Net, type Way } from '../desk/types';
	import Errand from '../ui/Errand.svelte';
	import Face from '../ui/Face.svelte';
	import Head from '../ui/Head.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import Options from '../ui/Options.svelte';
	import { asks } from '../ui/sending';
	import { shell } from '../ui/shell.svelte';

	// Dónde se entró y hasta dónde llega un bot en cada red. La sesión es una por red y por proyecto, y vale para todos sus bots.
	let looking = $state<Net>();
	const last = $derived([...desk.data.errands].sort((a, b) => b.at - a.at).slice(0, 5));
	const ends = { hecho: '', parado: 'Parado', fallo: 'No se pudo', duda: 'Míralo tú' };
	async function act(value: string, net: Net) {
		looking = net;
		try {
			if (value === 'salir') await nets.leave(net);
			else shell.tell((await nets.check(net)) ? `Sigues dentro de ${net}` : `${net} cerró la sesión`);
		} catch (wrong) {
			shell.tell((wrong as Error).message);
		} finally {
			looking = undefined;
		}
	}
	const options = [[{ value: 'mirar', label: 'Comprobar', icon: RefreshCw }], [{ value: 'salir', label: 'Salir de aquí', icon: LogOut, danger: true }]];
</script>

<div class="scroll">
	<div class="page">
		<Head title="Tus redes" group="Canal">
			{#if nets.open.length && desk.bots.some((one) => one.here)}<Button look="primary" icon={Send} label="Pídele algo a un bot" disabled={errands.busy || !!errands.elsewhere} onclick={() => (shell.sending = { ask: asks[0].ask })} />{/if}
		</Head>

		<Errand />
		{#if errands.elsewhere}
			{@const one = errands.elsewhere}
			<div class="sheet other"><Face who={one.bot} size={34} /><p>{desk.nameOf(one.bot)} está en {one.net}, desde otra ventana.</p><Button size="small" look="bordered" label="Pararlo" onclick={() => void errands.free().catch((wrong) => shell.tell((wrong as Error).message))} /></div>
		{/if}

		<ul class="sheet nets">
			{#each all as { value: net } (net)}
				{@const login = nets.of(net)}
				<li>
					<NetMark {net} size={38} />
					<div class="lines-of">
						<strong>{net}</strong>
						<span class={['quiet cut', { lost: login?.state === 'lost' }]} role="status">{looking === net ? 'Un momento…' : login?.state === 'in' ? (desk.accountOf(net) ?? 'Dentro') : login ? 'Se cerró la sesión' : 'Sin entrar'}</span>
					</div>
					{#if login?.state === 'in'}
						<span class="way"><Select value={login.way} options={ways.map((one) => ({ value: one.value, label: one.label }))} label="Hasta dónde llega un bot en {net}" onchange={(to) => nets.way(net, to as Way)} /></span>
						<Options label="Opciones de {net}" groups={options} onact={(value) => void act(value, net)}>{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}</Options>
					{:else}
						<Button size="small" look={login ? 'primary' : 'bordered'} label={login ? 'Volver a entrar' : 'Entrar'} aria-label="{login ? 'Volver a entrar' : 'Entrar'} en {net}" disabled={errands.busy || !!errands.elsewhere} onclick={() => (shell.joining = net)} />
					{/if}
				</li>
			{/each}
		</ul>
		<p class="quiet foot">Entras tú, en la página de cada red: Autoviral no ve ni guarda contraseñas. Las redes pueden limitar una cuenta que se mueve sola, así que pide poco y con calma.</p>

		{#if last.length}
			<section aria-labelledby="ultimos">
				<h2 class="part-title" id="ultimos">Últimos encargos</h2>
				<ul class="sheet done">
					{#each last as one (one.id)}
						<li>
							<span class="who"><Face who={one.bot} size={34} still /><span class="from"><NetMark net={one.net} size={16} /></span></span>
							<div class="lines-of"><p>{#if ends[one.end]}<strong class={one.end}>{ends[one.end]}.</strong> {/if}{one.said}</p><span class="quiet clamp2">{one.asked}</span></div>
							<time class="quiet" datetime={new Date(one.at).toISOString()}>{ago(one.at, Date.now()).replace('hace ', '')}</time>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>

<style>
	.page {
		max-width: 52rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		min-height: 4.25rem;
		padding: 0.75rem 1rem;

		& + li {
			border-top: 1px solid var(--color-line);
		}
	}
	.other {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 1rem;
		padding: 0.75rem 1rem;

		& p {
			flex: 1;
		}
	}
	.done strong {
		margin-right: 0.3125rem;
	}
	.way {
		display: grid;
		flex: none;
		justify-items: end;
	}
	.lost {
		color: var(--color-ink);
	}
	.foot {
		margin: 0.875rem 0.25rem 2rem;
		font-size: 0.8125rem;
		text-wrap: pretty;
	}
	.done {
		margin-top: 0.75rem;

		& li {
			align-items: flex-start;
		}
		& p {
			white-space: pre-line;
			text-wrap: pretty;
		}
		& time {
			flex: none;
			font-size: 0.8125rem;
		}
		& .clamp2 {
			margin-top: 0.125rem;
			font-size: 0.8125rem;
		}
	}
	.who {
		position: relative;
		flex: none;
	}
	.from {
		position: absolute;
		right: -0.25rem;
		bottom: -0.25rem;
	}
	@media (width < 48rem) {
		.nets li {
			flex-wrap: wrap;
			gap: 0.5rem 0.875rem;
		}
		/* Debajo del nombre, a lo ancho. */
		.way {
			order: 9;
			justify-items: stretch;
			width: 100%;
		}
	}
</style>
