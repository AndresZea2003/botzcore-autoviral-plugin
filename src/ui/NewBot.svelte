<script lang="ts">
	import { Avatar, Button, defaultLook, lookOf, Modal, seedOf, Select, shapes, TextField, tints, type Look } from '@botzcore/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Dices from '@lucide/svelte/icons/dices';
	import { untrack } from 'svelte';
	import { crafts, type Trade } from '../desk/crafts';
	import { desk } from '../desk/desk.svelte';
	import { describedAs } from '../desk/describe.svelte';
	import { areas, doesLength, nameLength, type Area } from '../desk/types';
	import { heart } from '../shell/heart.svelte';
	import { inview } from './inview';
	import { shell } from './shell.svelte';
	import { goto } from '../shell/route.svelte';

	// Un bot para el equipo, en dos pasos: primero su oficio, y después quién lo hace, uno nuevo o uno que ya se tenga en botzcore. A ese no se
	// le cambia nada allí, salvo a qué se dedica si la persona lo escribe o no lo tenía dicho.
	let { open = $bindable(false) }: { open?: boolean } = $props();

	const pick = <T,>(among: readonly T[], but?: T): T => {
		const left = among.filter((one) => one !== but);
		return left[Math.floor(Math.random() * left.length)];
	};
	const colors = tints.filter((one) => one !== 'mono');
	const bodies = shapes.filter((one) => one !== 'folder');
	const names = ['Lumen', 'Nilo', 'Brisa', 'Kiwi', 'Tinta', 'Pomelo', 'Bruma', 'Mango', 'Duna', 'Menta', 'Chispa', 'Moka'];
	const faceOf = ({ face: [shape, tint] }: Trade): Look => ({ ...defaultLook, shape, tint });

	let step = $state<'oficio' | 'bot'>('oficio');
	/** El que ya existe, si se elige uno; si no, se crea. */
	let had = $state('');
	let busy = $state(false);
	let trouble = $state('');
	let trade = $state.raw<Trade>();
	let look = $state.raw<Look>(defaultLook);
	let seed = $state(0);
	let name = $state('');
	let does = $state('');
	let area = $state<Area>('ideas');
	let field = $state<HTMLInputElement>();
	// Mientras se crea, el nuevo ya está en la lista: ese no cuenta.
	const taken = $derived(!busy && !had && heart.bots.some((one) => one.name.toLowerCase() === name.trim().toLowerCase()));

	function another() {
		look = { ...defaultLook, shape: pick(bodies, look.shape), tint: pick(colors, look.tint), eyes: Math.random() < 0.5 ? 'visor' : 'pill' };
		seed = Math.floor(Math.random() * 1000);
	}
	/** Con un oficio, o sin ninguno: entonces se dice a mano a qué se dedica. */
	function choose(one?: Trade) {
		trade = one;
		if (one) look = faceOf(one);
		else another();
		does = one?.does ?? '';
		area = one?.area ?? 'ideas';
		step = 'bot';
	}
	$effect(() => {
		if (!open) return;
		untrack(() => {
			name = pick(names.filter((one) => !heart.bots.some((bot) => bot.name === one))) ?? '';
			step = 'oficio';
			[had, busy, trouble] = ['', false, ''];
			const asked = crafts.find((one) => one.value === shell.craft);
			if (asked) choose(asked);
			else if (shell.area) {
				choose();
				area = shell.area;
			}
			shell.area = shell.craft = undefined;
		});
	});

	const chosen = $derived(desk.others.find((one) => one.id === had));
	let told = false;
	/** A qué se dedica ya el que se eligió, si botzcore lo sabe. */
	let known = $state<{ id: string; does?: string }>();
	$effect(() => {
		const id = had;
		known = undefined;
		if (told) [does, told] = [untrack(() => trade?.does) ?? '', false];
		if (!id) return;
		void describedAs(id).then((said) => {
			if (had !== id) return;
			known = { id, does: said };
			if (said) [does, told] = [said, true];
		});
	});
	const ready = $derived(!busy && heart.link === 'open' && ((!!chosen && !!known) || (!!name.trim() && !taken)));
	async function make(event: SubmitEvent) {
		event.preventDefault();
		if (!ready) return;
		const what = { does: does.trim(), area, ...(trade && { craft: trade.value }) };
		[busy, trouble] = [true, ''];
		try {
			const id = chosen?.id ?? (await desk.hire({ ...what, name: name.trim().replace(/\s+/g, ' '), look }));
			if (chosen) desk.join(chosen.id, { ...what, name: chosen.name }, known?.does || undefined);
			open = false;
			void goto(`/equipo?con=${id}`);
		} catch (error) {
			// Si salió bien sigue así mientras se cierra: el nuevo ya está en la lista.
			[trouble, busy] = [(error as Error).message, false];
		}
	}
</script>

<Modal {open} title={step === 'oficio' ? '¿Qué necesitas?' : (trade?.label ?? 'Un bot a tu medida')} width={step === 'oficio' ? '44rem' : '24rem'} onclose={() => (open = false)} initialFocusEl={() => field ?? null}>
	{#if step === 'oficio'}
		<ul>
			{#each crafts as one (one.value)}
				<li><button type="button" onclick={() => choose(one)}>
					<Avatar avatar={faceOf(one)} size={56} seed={7} still quiet />
					<strong>{one.label}</strong>
					<span class="quiet">{one.said}</span>
				</button></li>
			{/each}
		</ul>
	{:else}
		<form id="nuevo-bot" onsubmit={make} novalidate>
			{#if desk.others.length}
				<TextField label="Quién lo hace" group><Select bind:value={had} options={[{ value: '', label: 'Uno nuevo' }, ...desk.others.map((one) => ({ value: one.id, label: one.name }))]} label="Quién lo hace" /></TextField>
			{/if}
			<div class="stage">
				<Avatar avatar={chosen ? lookOf(chosen) : look} size={104} seed={chosen ? seedOf(chosen.id) : seed} watch playful soft quiet />
				{#if !chosen}<button type="button" class="tool" aria-label="Otro aspecto" title="Otro aspecto" onclick={another}><Dices size={16} strokeWidth={1.75} /></button>{/if}
			</div>
			{#if !chosen}<TextField label="Nombre" problem={taken ? 'Ya hay un bot con ese nombre.' : undefined}>
				<input class="settings-input" bind:this={field} bind:value={name} maxlength={nameLength} autocomplete="off" spellcheck="false" aria-invalid={taken} onfocus={() => field?.select()} />
			</TextField>{/if}
			{#if !trade}
				<TextField label="Área" group><Select bind:value={area} options={[...areas]} label="Área" /></TextField>
				<TextField label="A qué se dedica">
					<textarea class="settings-input" bind:value={does} rows="2" maxlength={doesLength} placeholder="Por ejemplo, prepara los directos"></textarea>
				</TextField>
			{/if}
			{#if trouble || heart.link !== 'open'}<p class="late" role="status" use:inview>{trouble || (heart.link === 'reaching' ? 'Buscando tus bots en botzcore…' : 'botzcore no contesta ahora.')}</p>{/if}
		</form>
	{/if}
	{#snippet ends()}
		{#if step === 'oficio'}
			<Button label="Empezar de cero" onclick={() => choose()} />
		{:else}
			<Button icon={ChevronLeft} label="Oficios" onclick={() => (step = 'oficio')} />
			<Button type="submit" form="nuevo-bot" look="primary" label={busy ? (chosen ? 'Sumando…' : 'Creando…') : chosen ? `Sumar a ${chosen.name}` : name.trim() ? `Crear a ${name.trim()}` : 'Crear bot'} disabled={!ready} />
		{/if}
	{/snippet}
</Modal>

<style>
	ul {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.75rem;
	}
	li button {
		display: grid;
		grid-template-rows: auto auto 1fr;
		justify-items: center;
		width: 100%;
		height: 100%;
		padding: 1.125rem 0.375rem 1rem;
		border: 1px solid var(--color-line);
		border-radius: var(--round-md);
		text-align: center;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid), border-color 180ms var(--ease-fluid);

		&:hover {
			border-color: transparent;
			background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
		}
		& strong {
			margin-top: 0.75rem;
			font-size: 0.875rem;
			font-weight: 600;
			line-height: 1.25rem;
		}
		& .quiet {
			font-size: 0.8125rem;
			line-height: 1.125rem;
			text-wrap: balance;
		}
	}
	form {
		display: grid;
		gap: 1rem;
	}
	.stage {
		position: relative;
		display: grid;
		place-items: center;
		height: 9rem;

		& .tool {
			position: absolute;
			right: 0;
			bottom: 0;
		}
	}
	@media (width < 48rem) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.5rem;
		}
	}
</style>
