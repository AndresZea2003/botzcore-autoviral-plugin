<script lang="ts">
	import { Button } from '@botzcore/ui';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Trash from '@lucide/svelte/icons/trash-2';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import { desk } from '../desk/desk.svelte';
	import { brief, count, due, plural } from '../desk/said';
	import Face from './Face.svelte';
	import Options from './Options.svelte';
	import { shell } from './shell.svelte';
	import Tick from './Tick.svelte';
	import { goto } from '../shell/route.svelte';

	// El plan para crecer: cuántos seguidores nuevos se buscan, cuántos van y los pasos, que son tareas y se tachan igual aquí que en Hoy.
	// Sin plan, quien puede hacerlo.
	const goal = $derived(desk.growth);
	const planner = $derived(desk.who('estratega'));
	const part = $derived(goal ? Math.min(1, goal.won / goal.follows) : 0);
	function ask() {
		if (!planner) {
			shell.craft = 'estratega';
			shell.making = 'bot';
			return;
		}
		void desk.ask(planner.id, 'Hazme un plan para crecer');
		void goto(`/equipo?con=${planner.id}`);
	}
	function act(value: string) {
		if (value === 'hablar' && goal) void goto(`/equipo?con=${goal.bot}`);
		if (value === 'otro') ask();
		if (value === 'quitar') desk.dropGoal();
	}
</script>

{#if goal}
	<section class="sheet" aria-labelledby="meta">
		<div class="goal">
			<header>
				<Face who={goal.bot} size={32} />
				<h2 class="part-title" id="meta">{count(goal.follows)} seguidores nuevos</h2>
				<Options label="Opciones del plan" groups={[[{ value: 'hablar', label: `Hablar con ${desk.nameOf(goal.bot)}`, icon: MessageCircle }, { value: 'otro', label: 'Pedir otro plan', icon: TrendingUp }], [{ value: 'quitar', label: 'Quitar el plan', icon: Trash, danger: true }]]} onact={act}>{#snippet trigger()}<EllipsisVertical size={17} strokeWidth={1.75} />{/snippet}</Options>
			</header>
			<div class="bar" role="progressbar" aria-label="Seguidores ganados" aria-valuenow={Math.round(part * 100)} aria-valuemin="0" aria-valuemax="100"><span style:width="{part * 100}%"></span></div>
			<p class="figures"><strong>{brief(goal.won)}</strong><span class="quiet">{goal.left ? `quedan ${plural(goal.left, 'día', 'días')}` : 'se acabó el plazo'}</span></p>
		</div>
		<ul>
			{#each goal.steps as step (step.id)}
				<li><Tick checked={step.done} onchange={(done) => desk.finish(step.id, done)}>{step.text}</Tick>{#if !step.done}<span class="quiet when">{due(step.due)}</span>{/if}</li>
			{/each}
		</ul>
	</section>
{:else}
	<section class="sheet none">
		{#if planner}<Face who={planner.id} size={40} />{/if}
		<h2 class="part-title">Ponle una meta al canal</h2>
		<Button look="primary" icon={TrendingUp} label={planner ? `Pedirle un plan a ${planner.name}` : 'Crear un bot de crecimiento'} onclick={ask} />
	</section>
{/if}

<style>
	section {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem 2.5rem;
		align-items: center;
		margin-bottom: 0.75rem;
		padding: 1.25rem;
	}
	.goal {
		display: grid;
		gap: 0.75rem;

		& p {
			display: flex;
			align-items: baseline;
			justify-content: space-between;
		}
		& p strong {
			font-size: 1.25rem;
			font-weight: 650;
		}
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.625rem;

		& h2 {
			flex: 1;
			min-width: 0;
		}
	}
	.bar {
		height: 0.5rem;
		overflow: hidden;
		border-radius: 1rem;
		background-color: color-mix(in oklab, var(--color-ink) 10%, transparent);

		& span {
			display: block;
			height: 100%;
			border-radius: inherit;
			background-color: var(--accent, var(--color-ink));
			transition: width 500ms var(--ease-fluid);
		}
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 2.75rem;
		font-size: 0.875rem;
		line-height: 1.25rem;

		& + li {
			border-top: 1px solid var(--color-line);
		}
	}
	.when {
		flex: none;
		margin-left: auto;
		font-size: 0.75rem;
	}
	.none {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;

		& h2 {
			flex: 1;
		}
	}
	@media (width < 48rem) {
		section {
			grid-template-columns: minmax(0, 1fr);
			padding: 1rem;
		}
		.none h2 {
			flex-basis: 100%;
		}
	}
</style>
