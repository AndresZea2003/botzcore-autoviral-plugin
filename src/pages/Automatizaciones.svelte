<script lang="ts">
	import { Blank, Button, ToggleRow } from '@botzcore/ui';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Play from '@lucide/svelte/icons/play';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { agenda, type Job } from '../desk/agenda.svelte';
	import { desk } from '../desk/desk.svelte';
	import { moment, often } from '../desk/said';
	import { actions, triggers, type Recipe } from '../desk/types';
	import Face from '../ui/Face.svelte';
	import Head from '../ui/Head.svelte';
	import Options from '../ui/Options.svelte';
	import { given, home } from '../shell/given.svelte';
	import { heart } from '../shell/heart.svelte';
	import { goto } from '../shell/route.svelte';
	import { shell } from '../ui/shell.svelte';

	// Lo que pasa sin que nadie lo pida: cuando ocurre algo, se le pide a un bot lo suyo, y él lo hace con el permiso que tenga.
	const sayWhen = (one: Recipe) => triggers.find((it) => it.value === one.when)!.label;
	const does = (one: Recipe) => actions.find((it) => it.value === one.does)!;
	const may = { solo: 'Lo hace solo', pide: 'Te pide permiso', no: 'No tiene permiso' };
	const options = [[{ value: 'probar', label: 'Probarla ahora', icon: FlaskConical }, { value: 'editar', label: 'Editar', icon: Pencil }], [{ value: 'fuera', label: 'Eliminar', icon: Trash, danger: true }]];
	/** Sin nadie que la haga, primero hace falta un bot. */
	const create = () => (desk.bots.length ? (shell.recipe = {}) : (shell.making = 'bot'));
	function act(value: string, one: Recipe) {
		if (value === 'probar') shell.tell(desk.tryOut(one.id), { href: `/equipo?con=${one.bot}`, label: 'Ver chat' });
		if (value === 'editar') shell.recipe = { id: one.id };
		if (value === 'fuera') desk.unautomate(one.id);
	}

	// Y lo que se hace a una hora, que es la agenda de botzcore.
	const asideOf = (one: Job) => one.trouble ?? (one.state === 'haciendo' ? 'Lo está haciendo ahora.' : desk.bot(one.bot)?.paused ? `${desk.nameOf(one.bot)} está en pausa: no lo hará.` : [often(one), one.state !== 'pausa' && one.rhythm === 'interval' && moment(one.at).replace(/^./, (it) => it.toLowerCase())].filter(Boolean).join(' · '));
	const optionsOf = (one: Job) => [
		[
			...(one.state === 'espera' && !one.desktop ? [{ value: 'ya', label: 'Hacerla ahora', icon: Play }] : []),
			...(one.state === 'haciendo' ? [] : [{ value: 'editar', label: one.state === 'acabada' ? 'Programarla otra vez' : 'Editar', icon: Pencil }]),
			agenda.here(one) ? { value: 'chat', label: 'Ver chat', icon: MessageCircle } : { value: 'botzcore', label: 'Verla en botzcore', icon: ExternalLink }
		],
		...(one.state === 'haciendo' ? [] : [[{ value: 'fuera', label: 'Eliminar', icon: Trash, danger: true }]])
	];
	/** Lo que no salga se dice. */
	const attempt = (doing: Promise<unknown>) => void doing.catch((why: Error) => shell.tell(why.message));
	function actOn(value: string, one: Job) {
		if (value === 'ya') attempt(agenda.run(one).then(() => shell.tell(`${desk.nameOf(one.bot)} se pone con ello`, { href: `/equipo?con=${one.bot}`, label: 'Ver chat' })));
		if (value === 'editar') shell.job = { id: one.id };
		if (value === 'chat') void goto(`/equipo?con=${one.bot}`);
		if (value === 'botzcore') home();
		if (value === 'fuera') attempt(agenda.drop(one).then((back) => shell.tell('Tarea eliminada', back && { label: 'Deshacer', act: () => attempt(back()) })));
	}
</script>

<div class="scroll">
	<div class="page">
		<Head title="Automatizaciones" />
		<section aria-labelledby="hora">
			<div class="top"><h2 class="part-title" id="hora">A una hora</h2>{#if agenda.works && desk.bots.length}<Button size="small" icon={Plus} label="Nueva" onclick={() => (shell.job = {})} />{/if}</div>
			{#if agenda.jobs.length || agenda.ended.length}
				<div class="sheet recipes">
					{#each [...agenda.jobs, ...agenda.ended] as one (one.id)}
						{@const over = one.state === 'acabada'}
						<div class={['recipe', { off: over || one.state === 'pausa' }]}>
							{#if over}
								<div class="over"><Face who={one.bot} size={34} /><span><span class="task">{one.task}</span><span class={['quiet', { late: one.trouble }]}>{one.trouble ?? `Hecha${one.empty ? ', sin nada que contar' : ''}. ${moment(one.at)}`}</span></span></div>
							{:else}
								<ul><ToggleRow name={one.task} bind:checked={() => one.state !== 'pausa', (on) => attempt(agenda.hold(one, !on))} aside={asideOf(one)}>
									{#snippet face()}<Face who={one.bot} size={34} live={one.state === 'haciendo'} />{/snippet}
								</ToggleRow></ul>
							{/if}
							<Options label="Opciones de la tarea" groups={optionsOf(one)} onact={(value) => actOn(value, one)}>{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}</Options>
						</div>
					{/each}
				</div>
				<p class="quiet note">Están también en botzcore, y se hacen con {given.name} cerrada si el equipo que guarda tus datos está encendido. Sin escritorio propio, un bot solo prepara y propone: no publica.</p>
			{:else if agenda.works === false}
				<div class="sheet"><Blank title="Aquí no se puede programar">{heart.hasAgenda ? 'La agenda de botzcore no está disponible en la máquina que guarda este proyecto.' : 'Tu botzcore todavía no tiene agenda. Actualízalo y aparecerá.'}</Blank></div>
			{:else}
				<div class="sheet"><Blank title="Nada programado">Un bot puede traerte ideas cada lunes, aunque {given.name} esté cerrada.{#snippet actions()}<Button look="bordered" icon={Plus} label="Programar una tarea" disabled={!agenda.works && !!desk.bots.length} onclick={() => (desk.bots.length ? (shell.job = {}) : (shell.making = 'bot'))} />{/snippet}</Blank></div>
			{/if}
		</section>
		<section aria-labelledby="cuando">
			<div class="top"><h2 class="part-title" id="cuando">Cuando pasa algo</h2>{#if desk.data.recipes.length}<Button size="small" icon={Plus} label="Nueva" onclick={create} />{/if}</div>
			{#if desk.data.recipes.length}
				<div class="sheet recipes">
					{#each desk.data.recipes as one (one.id)}
						{@const deed = desk.can(one.bot, does(one).deed)}
						<div class={['recipe', { off: !one.on }]}>
							<ul><ToggleRow name="Cuando {sayWhen(one)}, {desk.nameOf(one.bot)} {does(one).label}." bind:checked={one.on} aside={desk.bot(one.bot)?.paused ? `${desk.nameOf(one.bot)} está en pausa: no lo hará.` : may[deed]}>
								{#snippet face()}<Face who={one.bot} size={34} />{/snippet}
							</ToggleRow></ul>
							<Options label="Opciones de la automatización" groups={options} onact={(value) => act(value, one)}>{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}</Options>
						</div>
					{/each}
				</div>
				<p class="quiet note">Solo mientras tengas {given.name} abierta.</p>
			{:else}<div class="sheet"><Blank title="Ninguna todavía">Prueba con esta: cuando una pieza queda lista, un bot busca cuándo sacarla.{#snippet actions()}<Button look="bordered" icon={Plus} label="Crear una" onclick={create} />{/snippet}</Blank></div>{/if}
		</section>
	</div>
</div>

<style>
	.note {
		margin-top: 0.75rem;
	}
	section + section {
		margin-top: 2rem;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 2rem;
		margin-bottom: 0.625rem;
	}
	.over {
		display: flex;
		flex: 1;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
		padding: 0.5rem 0.875rem 0.5rem 0.5rem;
		font-size: 0.75rem;

		& > span {
			display: grid;
			min-width: 0;
		}
	}
	.task {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-muted);
		overflow-wrap: anywhere;
	}
	.late {
		color: var(--color-warning);
	}
	.recipes {
		padding: 0.375rem;
	}
	.recipe {
		display: flex;
		align-items: center;
		padding-block: 0.25rem;

		& + & {
			border-top: 1px solid var(--color-line);
		}
		& > ul {
			flex: 1;
			min-width: 0;
		}
		& :global(.settings-row-name) {
			white-space: normal;
			text-wrap: pretty;
		}
	}
</style>
