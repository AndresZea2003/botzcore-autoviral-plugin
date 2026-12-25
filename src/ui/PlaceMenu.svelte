<script lang="ts">
	import { Menu, Portal } from '@ark-ui/svelte';
	import { Button, Modal, TextField } from '@botzcore/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import Layers from '@lucide/svelte/icons/layers';
	import Plus from '@lucide/svelte/icons/plus';
	import { places } from '../shell/places.svelte';
	import { lens } from './lens';
	import { shell } from './shell.svelte';

	/** En el lateral, o en el teléfono, arriba. `tight`: solo su icono. */
	let { look, tight = false, onpick }: { look: 'side' | 'chip'; tight?: boolean; onpick?: () => void } = $props();

	const people = (many: number) => (many ? `${many + 1} personas` : 'Solo tú');
	const own = $derived((places.known?.own ?? []).map((one) => ({ id: one.id, name: one.name, aside: [one.principal && 'Principal', people(one.members?.length ?? 0)].filter(Boolean).join(' · '), shut: false })));
	// A quien lo invitaron sin acceso completo, botzcore no le abre ningún plugin allí.
	const joined = $derived((places.known?.joined ?? []).map((one) => ({ id: one.id, name: one.name, aside: `De ${one.ownerName || one.owner}${one.delegated ? '' : ' · Pide acceso completo'}`, shut: !one.delegated })));
	const here = $derived(places.here?.name ?? '');

	let making = $state(false);
	let name = $state('');
	let tried = $state(false);
	let busy = $state(false);
	let trouble = $state('');
	let field = $state<HTMLInputElement>();
	const wrong = $derived(!name.trim() ? 'Ponle un nombre.' : own.some((one) => one.name.toLowerCase() === name.trim().toLowerCase()) ? 'Ya tienes un proyecto con ese nombre.' : undefined);

	function pick(value: string) {
		onpick?.();
		if (value !== 'new') return void shell.enter(value);
		[name, trouble, tried] = ['', '', false];
		making = true;
	}
	async function make(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong || busy) return;
		[busy, trouble] = [true, ''];
		try {
			await shell.found(name.trim());
			making = false;
		} catch (wrong) {
			trouble = wrong instanceof Error ? wrong.message : 'No se pudo crear el proyecto. Inténtalo otra vez.';
		} finally {
			busy = false;
		}
	}
</script>

{#snippet row(one: (typeof own)[number])}
	<Menu.Item value={one.id} class="menu-item" disabled={one.shut}>
		<span class="menu-sign"><Layers size={15} strokeWidth={1.75} /></span>
		<span class="menu-text menu-lines">
			<Menu.ItemText class="cut place-name">{one.name}</Menu.ItemText>
			<span class="menu-hint cut">{one.aside}</span>
		</span>
		<span class="menu-check" data-state={one.id === places.at ? 'checked' : 'unchecked'}><Check size={14} strokeWidth={2.25} /></span>
	</Menu.Item>
{/snippet}

{#if places.here}
	<Menu.Root positioning={{ placement: 'bottom-start', gutter: 6 }} lazyMount unmountOnExit onSelect={({ value }) => pick(value)}>
		<Menu.Trigger {@attach look === 'chip' ? lens : undefined} class={look === 'chip' ? 'glass place-chip' : ['place-side', { tight }]} aria-label="Proyecto: {here}. Cambiar" title={tight ? `Proyecto: ${here}` : 'Cambiar de proyecto'}>
			<span class="place-sign"><Layers size={look === 'chip' ? 18 : 17} strokeWidth={1.75} /></span>
			<span class="cut">{here}</span>
			{#if look === 'chip'}<ChevronDown size={16} />{:else}<ChevronsUpDown size={14} />{/if}
		</Menu.Trigger>
		<Portal>
			<Menu.Positioner>
				<Menu.Content class="floating menu-list places-menu" aria-label="Proyectos">
					<p class="menu-label">Proyectos</p>
					{#each own as one (one.id)}{@render row(one)}{/each}
					{#if joined.length}
						<p class="menu-label places-apart">De otras personas</p>
						{#each joined as one (one.id)}{@render row(one)}{/each}
					{/if}
					<hr class="menu-rule" />
					<Menu.Item value="new" class="menu-item">
						<span class="menu-sign"><Plus size={15} strokeWidth={1.75} /></span>
						<Menu.ItemText class="menu-text">Nuevo proyecto</Menu.ItemText>
					</Menu.Item>
				</Menu.Content>
			</Menu.Positioner>
		</Portal>
	</Menu.Root>

	<Modal open={making} title="Nuevo proyecto" said="Tendrá su propio canal, sus piezas y sus bots." width="24rem" onclose={() => (making = busy)} initialFocusEl={() => field ?? null}>
		<form id="nuevo-proyecto" onsubmit={make} novalidate>
			<TextField label="Nombre" problem={(tried && wrong) || trouble || undefined}>
				<input class="settings-input" bind:this={field} bind:value={name} maxlength="60" autocomplete="off" aria-invalid={tried && !!wrong} />
			</TextField>
		</form>
		{#snippet ends()}
			<Button label="Cancelar" disabled={busy} onclick={() => (making = false)} />
			<Button type="submit" form="nuevo-proyecto" look="primary" label={busy ? 'Creando…' : 'Crear proyecto'} disabled={busy} />
		{/snippet}
	</Modal>
{/if}
