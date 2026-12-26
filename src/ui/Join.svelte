<script lang="ts">
	import { Button, Modal } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { nets } from '../desk/nets.svelte';
	import type { Net } from '../desk/types';
	import { motor } from '../shell/motor.svelte';
	import NetMark from './NetMark.svelte';
	import { Sight as Seeing } from './seeing.svelte';
	import { shell } from './shell.svelte';
	import Sight from './Sight.svelte';

	// Entrar en una red. Lo hace la persona en la página de la red: en una ventana, si está en la máquina que guarda los datos, o viéndola
	// desde aquí. Autoviral solo mira después si hay una sesión abierta.
	const sight = new Seeing();
	let step = $state<'abriendo' | 'ventana' | 'aqui' | 'mirando' | 'fuera'>('abriendo');
	let trouble = $state('');
	let turn = 0;
	/** La que se ve mientras se cierra. */
	let net = $state<Net>('TikTok');
	const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

	async function open(to: Net) {
		const now = ++turn;
		[net, step, trouble] = [to, 'abriendo', ''];
		try {
			const door = await nets.enter(to);
			if (now !== turn) return;
			step = door;
			if (door === 'aqui') return sight.take(true);
			// Cerrar la ventana es decir que ya está.
			while (now === turn && step === 'ventana') {
				await pause(1500);
				if (now === turn && step === 'ventana' && !(await nets.entering().catch(() => true))) return void look();
			}
		} catch (wrong) {
			if (now === turn) [step, trouble] = ['fuera', (wrong as Error).message];
		}
	}
	async function look() {
		const now = ++turn;
		const here = step === 'aqui';
		step = 'mirando';
		try {
			if (here) sight.take(false);
			else await nets.close();
			const inside = await nets.check(net);
			if (now !== turn) return;
			if (!inside) return void ([step, trouble] = ['fuera', `${net} no muestra ninguna sesión abierta. Puede que falte un paso, como un código.`]);
			shell.joining = undefined;
			shell.tell(`Ya estás dentro de ${net}`);
		} catch (wrong) {
			if (now === turn) [step, trouble] = ['fuera', (wrong as Error).message];
		}
	}
	function shut() {
		turn++;
		if (step === 'aqui') sight.take(false);
		if (step === 'ventana') void nets.close().catch(() => undefined);
		shell.joining = undefined;
	}
	$effect(() => {
		const to = shell.joining;
		if (to) untrack(() => void open(to));
	});
</script>

<Modal open={!!shell.joining} title="Entrar en {net}" width={step === 'aqui' ? '64rem' : '26rem'} onclose={shut}>
	{#if step === 'aqui'}
		<div class="here">
			<p class="quiet">Escribe tus datos en la página de {net}. Autoviral no los guarda.{net === 'YouTube' ? ' Google a veces no deja entrar así: si pasa, hazlo desde esa máquina.' : ''}</p>
			<div class="fit"><Sight {sight} label="{net}, para entrar" waiting="Abriendo {net}…" /></div>
		</div>
	{:else}
		<div class="alone" role="status">
			<NetMark {net} size={52} />
			{#if step === 'abriendo'}<p>Abriendo {net}…</p>
			{:else if step === 'ventana'}<p>Se abrió una ventana con {net}. Entra allí como siempre y ciérrala, o vuelve aquí.</p><p class="quiet">Autoviral no ve ni guarda tu contraseña.</p>
			{:else if step === 'mirando'}<p>Mirando si ya estás dentro…</p>
			{:else}<p>{trouble}</p>{/if}
		</div>
	{/if}
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		{#if step === 'fuera'}<Button look="primary" label="Volver a abrir" disabled={!motor.machine} onclick={() => void open(net)} />
		{:else}<Button look="primary" label="Ya entré" disabled={step === 'abriendo' || step === 'mirando'} onclick={() => void look()} />{/if}
	{/snippet}
</Modal>

<style>
	.alone {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
		padding-block: 1rem;
		text-align: center;
		text-wrap: pretty;
	}
	/* Entera a la vista, con los botones debajo. */
	.fit {
		width: min(100%, (100dvh - 17rem) * 1.6);
		margin-inline: auto;
	}
	.here {
		display: grid;
		gap: 0.75rem;
	}
	@media (width < 48rem) {
		.fit {
			width: 100%;
		}
	}
</style>
