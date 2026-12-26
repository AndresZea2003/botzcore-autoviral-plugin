<script lang="ts">
	import { Tabs } from '@ark-ui/svelte';
	import { AccountView, Button, Segments, SettingsDialog } from '@botzcore/ui';
	import { theme } from '@botzcore/ui/look';
	import Check from '@lucide/svelte/icons/check';
	import Database from '@lucide/svelte/icons/database';
	import Download from '@lucide/svelte/icons/download';
	import Palette from '@lucide/svelte/icons/palette';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import CircleUser from '@lucide/svelte/icons/circle-user';
	import Lone from './Lone.svelte';
	import { mine } from '../desk/account.svelte';
	import { desk } from '../desk/desk.svelte';
	import { given, signIn } from '../shell/given.svelte';
	import { install } from '../shell/install.svelte';
	import { renew } from '../shell/renew.svelte';
	import { looks, wearing } from './looks.svelte';
	import { shell } from './shell.svelte';

	// La configuración, en el mismo diálogo que la de botzcore.
	const sections = { cuenta: { name: 'Cuenta', icon: CircleUser }, aspecto: { name: 'Aspecto', icon: Palette }, datos: { name: 'Datos', icon: Database }, app: { name: 'Aplicación', icon: Download } };

	$effect(() => {
		if (shell.settings) void mine.load();
	});

	type Mode = 'system' | 'light' | 'dark';
	let mode = $state<Mode>(theme.chosen() ?? 'system');
	const modes = [
		{ value: 'system' as const, label: 'Como el sistema' },
		{ value: 'light' as const, label: 'Claro' },
		{ value: 'dark' as const, label: 'Oscuro' }
	];
	// También se cambia desde la barra.
	const follow = () => (mode = theme.chosen() ?? 'system');
	$effect(() => {
		addEventListener(theme.told, follow);
		return () => removeEventListener(theme.told, follow);
	});
</script>

<SettingsDialog open={!!shell.settings} asked={shell.settings} first="aspecto" {sections} onclose={() => (shell.settings = undefined)}>
	{#snippet title()}Configuración{/snippet}
	{#snippet list(tab)}{@render tab('cuenta')}{@render tab('aspecto')}{@render tab('datos')}{@render tab('app')}{/snippet}
	{#snippet panes()}
		<Tabs.Content value="cuenta" class="settings-pane">
			{#if mine.email}
				<AccountView
					email={mine.email}
					owner={mine.owner}
					since={mine.since}
					stats={[{ label: desk.bots.length === 1 ? 'Bot en tu canal' : 'Bots en tu canal', value: desk.bots.length }, { label: desk.out.length === 1 ? 'Publicación' : 'Publicaciones', value: desk.out.length }]}
					passkeys={mine.passkeys}
					sessions={mine.sessions}
					stale={mine.stale}
					problem={mine.problem}
					declined={mine.declined}
					onaddpasskey={mine.canAdd ? mine.addPasskey : undefined}
					onremovepasskey={mine.removePasskey}
					onclose={mine.close}
					oncloseothers={mine.closeOthers}
					onagain={async () => signIn()}
				/>
				<p class="quiet same">Es tu cuenta de botzcore: lo que cambies aquí cambia allí.</p>
			{:else}<p class="quiet">Entras con tu cuenta de botzcore, y ahí se cambia.</p>{/if}
		</Tabs.Content>
		<Tabs.Content value="aspecto" class="settings-pane">
			<div class="parts">
				<fieldset>
					<legend>Temática</legend>
					<div class="looks">
						{#each looks as one (one.value)}
							{@const { page, bar, side, card, ours, line, accent } = one.shown}
							<label class="look">
								<input type="radio" name="tematica" value={one.value} checked={wearing.worn === one.value} onchange={() => (wearing.worn = one.value)} />
								<span class="shown" aria-hidden="true" style:--page={page} style:--bar={bar} style:--side={side} style:--card={card} style:--ours={ours} style:--line={line} style:--accent={accent}>
									<span class="bar"></span>
									<span class="side"><i></i><i></i><i></i></span>
									<span class="talk"><i></i><i class="ours"></i><i></i><b></b></span>
								</span>
								<span class="name">{one.label}{#if wearing.worn === one.value}<Check size={14} strokeWidth={2.25} />{/if}</span>
							</label>
						{/each}
					</div>
				</fieldset>
				<div class="part">
					<p class="label">Claro u oscuro</p>
					<Lone><Segments bind:value={() => mode, (to) => ((mode = to), theme.wear(to === 'system' ? undefined : to))} options={modes} label="Claro u oscuro" /></Lone>
				</div>
				<div class="part">
					<p class="label">Fondo de los chats</p>
					<Lone><Segments bind:value={() => (wearing.drawn ? 'dibujos' : 'liso'), (to) => (wearing.drawn = to === 'dibujos')} options={[{ value: 'dibujos', label: 'Dibujitos' }, { value: 'liso', label: 'Liso' }]} label="Fondo de los chats" /></Lone>
				</div>
				<div class="part">
					<p class="label">Barra y botones en el teléfono</p>
					<Lone><Segments bind:value={() => (wearing.clear ? 'liquido' : 'solido'), (to) => (wearing.clear = to === 'liquido')} options={[{ value: 'liquido', label: 'Cristal líquido' }, { value: 'solido', label: 'Sólidos' }]} label="Barra y botones en el teléfono" /></Lone>
				</div>
				<p class="quiet">Se guarda en este aparato.</p>
			</div>
		</Tabs.Content>
		<Tabs.Content value="datos" class="settings-pane">
			<div class="parts">
				<div class="part">
					<p class="label">Dónde está todo</p>
					<p class="quiet">Tu canal se guarda en botzcore, con el resto de tus datos, y se ve igual desde cualquier aparato tuyo.{desk.unsaved === 'full' ? ' Está lleno: elimina piezas o ideas viejas para seguir guardando.' : desk.unsaved ? ' Ahora mismo hay cambios sin guardar.' : ''}</p>
				</div>
				<div class="part">
					<p class="label">Qué hace y qué no</p>
					<p class="quiet">Tus bots son los de botzcore y contestan de verdad. En tus redes entras tú, y un bot solo llega hasta donde le dejes en «Tus redes». {given.name} no ve ni guarda tus contraseñas: la sesión se queda en la máquina que guarda tu canal.</p>
				</div>
			</div>
		</Tabs.Content>
		<Tabs.Content value="app" class="settings-pane">
			<div class="parts">
				<div class="part">
					<p class="label">Versión</p>
					<p class="quiet" role="status">
						{#if renew.trouble}{renew.trouble}
						{:else if renew.newer}Hay una versión nueva, la {renew.newer}. Usas la {renew.version}.
						{:else if renew.state === 'same'}Usas la {renew.version}, que es la última.
						{:else}Usas la {renew.version}.{/if}
					</p>
					<div>
						{#if renew.newer}<Button look="primary" icon={RefreshCw} label={renew.state === 'renewing' ? 'Actualizando…' : `Actualizar a la ${renew.newer}`} busy={renew.state === 'renewing'} onclick={() => void renew.wear()} />
						{:else}<Button look="bordered" icon={RefreshCw} label={renew.state === 'looking' ? 'Buscando…' : 'Buscar actualización'} busy={renew.state === 'looking'} onclick={() => void renew.look()} />{/if}
					</div>
				</div>
				<div class="part">
					<p class="label">{given.name} en su propia ventana</p>
					{#if install.inside}
						<p class="quiet">Ya estás en una aplicación. Si es la de botzcore, abre esta página en el navegador para instalar {given.name}.</p>
					{:else if install.done}
						<p class="quiet" role="status">Instalada. Búscala entre tus aplicaciones.</p>
					{:else}
						<p class="quiet">Con su icono, y se abre directo aquí.</p>
						{#if install.ready}<div><Button look="primary" icon={Download} label="Instalar {given.name}" onclick={() => void install.ask()} /></div>
						{:else}<p class="quiet">{install.how}</p>{/if}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	{/snippet}
</SettingsDialog>

<style>
	.parts {
		display: grid;
		gap: 1.5rem;
	}
	.part {
		display: grid;
		gap: 0.5rem;
	}
	legend,
	.label {
		font-size: 0.875rem;
		font-weight: 600;
	}
	.same {
		margin-top: 1.25rem;
	}
	.looks {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.75rem;
		margin-top: 0.625rem;
	}
	.look {
		display: grid;
		align-content: start;
		cursor: pointer;

		& input {
			position: absolute;
			opacity: 0;
			pointer-events: none;
		}
	}
	.name {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		margin-top: 0.5rem;
		font-size: 0.875rem;
		font-weight: 500;
	}

	/* La temática en pequeño: su barra, su lateral y un chat. */
	.shown {
		display: grid;
		grid-template: 0.625rem 1fr / 28% 1fr;
		height: 7rem;
		overflow: hidden;
		border-radius: var(--round-md);
		background-color: var(--page);
		box-shadow: 0 0 0 1px var(--color-line-strong);
		transition: box-shadow 180ms var(--ease-fluid);

		& i,
		& b {
			display: block;
			border-radius: 0.1875rem;
		}
		& .bar {
			grid-column: 1 / -1;
			background-color: var(--bar);
		}
		& .side {
			display: grid;
			align-content: start;
			gap: 0.375rem;
			margin: 0.375rem;
			padding: 0.5rem 0.375rem;
			border-radius: 0.25rem;
			background-color: var(--side);

			& i {
				height: 0.25rem;
				background-color: color-mix(in oklab, var(--line) 60%, transparent);

				&:first-child {
					background-color: var(--accent);
				}
			}
		}
		& .talk {
			display: grid;
			align-content: end;
			justify-items: start;
			gap: 0.3125rem;
			padding: 0.5rem 0.625rem 0.5rem 0.25rem;

			& i {
				width: 52%;
				height: 0.875rem;
				background-color: var(--card);
				box-shadow: 0 1px 1px rgb(0 0 0 / 0.1);
			}
			& .ours {
				justify-self: end;
				background-color: var(--ours);
			}
			& b {
				width: 100%;
				height: 0.75rem;
				margin-top: 0.125rem;
				border-radius: 999px;
				background-color: var(--card);
			}
		}
	}
	.look:hover .shown {
		box-shadow: 0 0 0 1px var(--color-muted);
	}
	input:checked + .shown {
		box-shadow: 0 0 0 2px var(--color-ink);
	}
	input:focus-visible + .shown {
		outline: 2px solid var(--color-ink);
		outline-offset: 4px;
	}
</style>
