<script lang="ts">
	import { Blank, Button, ToggleRow } from '@botzcore/ui';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import FlaskConical from '@lucide/svelte/icons/flask-conical';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { desk } from '../desk/desk.svelte';
	import { actions, triggers, type Recipe } from '../desk/types';
	import Face from '../ui/Face.svelte';
	import Head from '../ui/Head.svelte';
	import Options from '../ui/Options.svelte';
	import { given } from '../shell/given.svelte';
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
</script>

<div class="scroll">
	<div class="page">
		<Head title="Automatizaciones">
			<Button look="primary" size="small" icon={Plus} label="Nueva" onclick={create} />
		</Head>
			<section aria-labelledby="cuando">
				<h2 class="part-title" id="cuando">Cuando pasa algo</h2>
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
				{:else}<div class="sheet"><Blank title="Ninguna todavía">Prueba con esta: cuando una pieza queda lista, un bot busca cuándo sacarla.{#snippet actions()}<Button look="bordered" icon={Plus} label="Crear una" onclick={create} />{/snippet}</Blank></div>{/if}
			</section>
			<p class="quiet note">Funcionan mientras tengas {given.name} abierta. Para que un bot haga algo a una hora, prográmalo en botzcore.</p>
	</div>
</div>

<style>
	.note {
		margin-top: 0.75rem;
	}
	section {
		scroll-margin-top: 2rem;
	}
	h2 {
		margin-bottom: 0.625rem;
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
