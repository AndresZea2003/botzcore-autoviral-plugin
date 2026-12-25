<script lang="ts">
	import { Button, Modal, TextField } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import type { About as Ref } from '../desk/types';
	import About from './About.svelte';
	import Face from './Face.svelte';
	import { titleOf } from './rooms';
	import { shell } from './shell.svelte';

	// Comentar algo con el equipo sin salir de donde se está: a qué bot, con lo que se le señala delante. La respuesta queda en
	// Equipo.
	let to = $state('');
	let text = $state('');
	let about = $state.raw<Ref>();
	let field = $state<HTMLTextAreaElement>();
	const room = $derived(desk.rooms.find((one) => one.id === to));
	/** De entrada, quien lleva eso. */
	const areas = { pieza: 'ideas', idea: 'ideas', comentario: 'comunidad', salida: 'resultados' } as const;

	$effect.pre(() => {
		const asked = shell.consult;
		if (!asked) return;
		untrack(() => {
			about = asked;
			text = '';
			to = desk.bots.find((one) => one.area === areas[asked.kind])?.id ?? desk.rooms[0]?.id ?? '';
		});
	});
	const shut = () => (shell.consult = undefined);
	function done(event?: SubmitEvent) {
		event?.preventDefault();
		if (!room || !about) return;
		const [id, name] = [room.id, titleOf(room)];
		void desk.ask(id, text.trim(), about).then((did) => shell.tell(did ? `Enviado a ${name}` : (desk.troubleOf(id) ?? 'No se pudo enviar'), { href: `/equipo?con=${id}`, label: 'Ver chat' }));
		shut();
	}
</script>

<Modal open={!!shell.consult} title="Comentar con un bot" width="30rem" onclose={shut} initialFocusEl={() => field ?? null}>
	<form id="comentar" onsubmit={done}>
		{#if about}<About {about} still />{/if}
		<TextField label="Qué quieres decirle (opcional)">
			<textarea class="settings-input" bind:this={field} bind:value={text} rows="2" maxlength="2000" placeholder="¿Cómo lo mejoramos?" onkeydown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); done(); } }}></textarea>
		</TextField>
		<fieldset>
			<legend>A quién</legend>
			<div class="rooms">
				{#each desk.rooms as one (one.id)}
					<label class={{ on: one.id === to }}>
						<input type="radio" name="equipo" value={one.id} bind:group={to} />
						<Face who={one.id} size={34} />
						<span class="what"><strong class="cut">{titleOf(one)}</strong><span class="quiet cut">{desk.bot(one.id)?.does}</span></span>
						<span class="dot"></span>
					</label>
				{:else}<Button look="bordered" icon={Plus} label="Crear un bot" onclick={() => (shut(), (shell.making = 'bot'))} />{/each}
			</div>
		</fieldset>
		<p class="quiet">Esto no sale a ninguna red. La respuesta queda en Equipo.</p>
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="comentar" look="primary" disabled={!room} label={room ? `Enviar a ${titleOf(room)}` : 'Enviar'} />
	{/snippet}
</Modal>

<style>
	form {
		display: grid;
		gap: 1rem;
	}
	legend {
		margin-bottom: 0.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
	}
	.rooms {
		display: grid;
		margin-inline: -0.5rem;
	}
	label {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.25rem;
		padding: 0.375rem 0.5rem;
		border-radius: var(--round-md);
		cursor: pointer;

		&:hover {
			background-color: color-mix(in oklab, var(--color-ink) 4%, transparent);
		}
		&.on {
			background-color: color-mix(in oklab, var(--color-ink) 8%, transparent);
		}
		&:focus-within:has(:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
		& input {
			position: absolute;
			opacity: 0;
		}
	}
	.what {
		display: grid;
		flex: 1;
		min-width: 0;
		line-height: 1.25rem;
	}
	strong {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.dot {
		flex: none;
		width: 1.125rem;
		height: 1.125rem;
		border: 1.5px solid var(--color-line-strong);
		border-radius: 50%;

		.on & {
			border: 0.3125rem solid var(--color-ink);
		}
	}
</style>
