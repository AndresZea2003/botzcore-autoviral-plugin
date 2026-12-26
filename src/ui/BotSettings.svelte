<script lang="ts">
	import { Tabs } from '@ark-ui/svelte';
	import { Avatar, AvatarEditor, Button, ConfirmButton, Segments, Select, seedOf, SettingsDialog, TextField, ToggleRow, type Look } from '@botzcore/ui';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Hand from '@lucide/svelte/icons/hand';
	import IdCard from '@lucide/svelte/icons/id-card';
	import Power from '@lucide/svelte/icons/power';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Smile from '@lucide/svelte/icons/smile';
	import UserMinus from '@lucide/svelte/icons/user-minus';
	import Lone from './Lone.svelte';
	import { agenda } from '../desk/agenda.svelte';
	import { desk } from '../desk/desk.svelte';
	import { areaOf, areas, deeds, doesLength, nameLength, permits, type Bot } from '../desk/types';
	import { home } from '../shell/given.svelte';
	import { heart } from '../shell/heart.svelte';
	import { at } from '../shell/route.svelte';
	import Rules from './Rules.svelte';
	import { shell } from './shell.svelte';
	import VoicePick from './VoicePick.svelte';

	// Lo que un bot es y puede. Su nombre, a qué se dedica, su aspecto y sus reglas son de botzcore, y al cambiarlos aquí cambian allí;
	// su área y sus permisos son de esta app.
	let { bot, first = 'perfil', onclose }: { bot?: Bot; /** Por dónde se abre. */ first?: string; onclose: () => void } = $props();

	// Al cerrarse se sigue viendo el que estaba, y no un diálogo vacío, mientras se va.
	let was = $state<Bot>();
	$effect.pre(() => {
		if (bot) was = bot;
	});
	const one = $derived(bot ?? was);
	const member = $derived(one && desk.member(one.id));

	const sections = { perfil: { name: 'Perfil', icon: IdCard }, aspecto: { name: 'Aspecto', icon: Smile }, reglas: { name: 'Reglas', icon: ScrollText }, permisos: { name: 'Permisos', icon: Hand } };
	type Section = keyof typeof sections;

	let name = $state('');
	const known = $derived(bot?.name);
	$effect.pre(() => {
		if (known) name = known;
	});
	const failed = (error: Error) => shell.tell(error.message);
	const wrong = $derived(!name.trim() ? 'Ponle un nombre.' : undefined);
	function rename() {
		if (!bot) return;
		const next = name.trim().replace(/\s+/g, ' ');
		if (!next || next === bot.name) return void (name = bot.name);
		void heart.rename(bot.id, next).catch((error: Error) => (failed(error), (name = bot?.name ?? '')));
	}
	// Lo que se va cambiando a mano se guarda en botzcore cuando se deja de tocar, y no a cada letra.
	let waiting: { timer: ReturnType<typeof setTimeout>; now: () => void } | undefined;
	function soon(does: () => Promise<void>) {
		clearTimeout(waiting?.timer);
		const now = () => (clearTimeout(waiting?.timer), (waiting = undefined), void does().catch(failed));
		waiting = { timer: setTimeout(now, 700), now };
	}
	$effect(() => () => waiting?.now());
	let drawn = $state.raw<{ id: string; look: Look }>();
	const look = $derived(one && (drawn?.id === one.id ? drawn.look : one.look));
	function draw(id: string, to: Look) {
		drawn = { id, look: to };
		soon(() => heart.look(id, JSON.stringify(to)));
	}
	const shut = () => (waiting?.now(), onclose());
</script>

<SettingsDialog open={!!bot} first={(first in sections ? first : 'perfil') as Section} {sections} onclose={shut}>
	{#snippet title()}
		{#if one && look}<Avatar avatar={look} seed={seedOf(one.id)} size={22} still quiet /><span>{one.name}</span>{/if}
	{/snippet}
	{#snippet list(tab)}{@render tab('perfil')}{#if one?.here}{@render tab('aspecto')}{@render tab('reglas')}{/if}{@render tab('permisos')}{/snippet}
	{#snippet footer()}
		{#if one}<ConfirmButton icon={UserMinus} tone="danger" label="Sacar del equipo" asked={agenda.jobs.some((it) => it.bot === one.id && agenda.here(it)) ? 'Seguirá en botzcore, con sus tareas en pausa. ¿Sacarlo?' : 'Seguirá en botzcore. ¿Sacarlo?'} onconfirm={() => (shut(), desk.fire(one.id))} />{/if}
	{/snippet}
	{#snippet panes()}
		{#if one && member}
			{#key one.id}
				<Tabs.Content value="perfil" class="settings-pane">
					<div class="parts">
						{#if one.here}
							<TextField label="Nombre" problem={wrong}>
								<input class="settings-input" bind:value={name} maxlength={nameLength} autocomplete="off" spellcheck="false" aria-invalid={!!wrong} onchange={rename} />
							</TextField>
						{:else}<p class="quiet">{one.name} ya no está en botzcore, así que no puede contestar. Lo que hizo sigue aquí.</p>{/if}
						<TextField label="A qué se dedica">
							<textarea class="settings-input" bind:value={member.does} rows="2" maxlength={doesLength} placeholder="Por ejemplo, escribe los guiones"></textarea>
						</TextField>
						<TextField label="Área" group><Select bind:value={() => areaOf(member), (area) => (member.area = area)} options={[...areas]} label="Área" /></TextField>
						<VoicePick bot={one} />
						<ul class="settings-picks">
							<ToggleRow name="Automatizaciones" bind:checked={() => !member.paused, (on) => (member.paused = !on)} aside={member.paused ? 'En pausa: solo contesta si le hablas.' : 'Hace también lo que tengas automatizado con él.'}>
								{#snippet face()}<Power size={16} strokeWidth={1.75} />{/snippet}
							</ToggleRow>
						</ul>
						<div class="reach">
							<Button icon={FolderOpen} label="Su carpeta" href={at(`/recursos?de=${one.id}`)} />
							<Button icon={Team} label="Hablar con {one.name}" look="bordered" href={at(`/equipo?con=${one.id}`)} />
							{#if one.here}<Button icon={ExternalLink} label="Verlo en botzcore" onclick={() => home()} />{/if}
						</div>
					</div>
				</Tabs.Content>
				<Tabs.Content value="aspecto" class="settings-pane">
					{#if look}<AvatarEditor {look} seed={seedOf(one.id)} onchange={(to) => draw(one.id, to)} />{/if}
				</Tabs.Content>
				<Tabs.Content value="reglas" class="settings-pane">
					<p class="settings-description">Las que sigue {one.name} en todo botzcore, una por línea.</p>
					<Rules rules={one.rules} onkeep={(rules) => soon(() => desk.rule(one.id, rules))} />
				</Tabs.Content>
				<Tabs.Content value="permisos" class="settings-pane">
					<p class="settings-description">Lo que {one.name} hace por su cuenta, y lo que te propone en «Hoy» para que lo apruebes.</p>
					<ul class="deeds">
						{#each deeds as deed (deed.value)}
							<li>
								<span><strong>{deed.label}</strong><span class="quiet">{deed.said}</span></span>
								<Lone><Segments
									size="small"
									label={deed.label}
									options={permits.filter((it) => deed.value !== 'responder' || it.value !== 'solo')}
									bind:value={() => desk.can(one.id, deed.value), (to) => desk.permit(one.id, deed.value, to)}
								/></Lone>
							</li>
						{/each}
					</ul>
				</Tabs.Content>
			{/key}
		{/if}
	{/snippet}
</SettingsDialog>

<style>
	.parts {
		display: grid;
		justify-items: start;
		gap: 1.25rem;
	}
	.parts > :global(:not(a)) {
		width: 100%;
	}
	.reach {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.deeds li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding-block: 0.75rem;

		& + li {
			border-top: 1px solid var(--color-line);
		}
		& > span {
			display: grid;
		}
	}
	strong {
		font-size: 0.875rem;
		font-weight: 500;
	}
</style>
