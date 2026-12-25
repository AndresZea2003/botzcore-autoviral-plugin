<script lang="ts">
	import { Button, Select } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { slide } from 'svelte/transition';
	import { desk } from '../desk/desk.svelte';
	import { daysTo, due } from '../desk/said';
	import type { Task } from '../desk/types';
	import Progress from './Progress.svelte';
	import Tick from './Tick.svelte';
	import Options, { type Option } from './Options.svelte';
	import { shell } from './shell.svelte';

	// Tus tareas, lo primero de Hoy: las que se pasaron, las de hoy y las que vienen, cada grupo en su columna. En el teléfono, uno
	// debajo de otro, y solo los que tienen algo. La que se hace se queda unos segundos, por si fue sin querer, y se va.
	const fits = 5;
	let leaving = $state<string[]>([]);
	const listed = $derived(desk.data.tasks.filter((one) => !one.done || leaving.includes(one.id)).sort((a, b) => a.due - b.due));
	const did = $derived(desk.data.tasks.filter((one) => one.done && one.doneAt && daysTo(one.doneAt) === 0).sort((a, b) => b.doneAt! - a.doneAt!));
	const stay = (id: string) => (leaving = leaving.filter((one) => one !== id));
	function finish(task: Task, done: boolean) {
		stay(task.id);
		if (done) leaving.push(task.id);
		desk.finish(task.id, done);
	}
	const left = (tasks: Task[]) => tasks.filter((one) => !one.done).length;
	const groups = $derived([
		{ id: 'past', name: 'Atrasadas', none: 'Nada atrasado.', tasks: listed.filter((one) => daysTo(one.due) < 0) },
		{ id: 'today', name: 'Hoy', none: 'Nada más para hoy.', tasks: listed.filter((one) => daysTo(one.due) === 0) },
		{ id: 'next', name: 'Próximas', none: 'Nada en los próximos días.', tasks: listed.filter((one) => daysTo(one.due) > 0) }
	]);
	let whole = $state<string[]>([]);

	const at = (days: number) => new Date(new Date().setDate(new Date().getDate() + days)).setHours(17, 0, 0, 0);
	const iso = (day: Date) => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
	/** Cuando la tarea no es de ninguna pieza. */
	const alone = '-';
	let text = $state('');
	let day = $state(iso(new Date()));
	let piece = $state(alone);
	const pieces = $derived([{ value: alone, label: 'Sin pieza' }, ...desk.making.map((one) => ({ value: one.id, label: one.title }))]);

	function add(event: SubmitEvent) {
		event.preventDefault();
		if (!text.trim() || !day) return;
		desk.addTask(text.trim(), new Date(`${day}T17:00`).getTime(), piece === alone ? undefined : piece);
		text = '';
		piece = alone;
		day = iso(new Date());
	}

	const optionsOf = (task: Task): Option[][] => [
		[
			...(daysTo(task.due) !== 0 ? [{ value: '0', label: 'Pasar a hoy', icon: CalendarCheck }] : []),
			...(daysTo(task.due) !== 1 ? [{ value: '1', label: 'Pasar a mañana', icon: CalendarArrowUp }] : []),
			{ value: '7', label: 'Pasar a dentro de una semana', icon: CalendarDays }
		],
		[{ value: 'fuera', label: 'Eliminar tarea', icon: Trash2, danger: true }]
	];
	const act = (task: Task, what: string) => (what === 'fuera' ? desk.dropTask(task.id) : desk.delay(task.id, at(Number(what))));
</script>

<section class="sheet" aria-labelledby="tus-tareas">
	<header>
		<h2 class="part-title" id="tus-tareas">Tus tareas{#if did.length}<Progress done={did.length} all={did.length + desk.soon.length} />{/if}</h2>
		<form onsubmit={add}>
			<input class="settings-input" aria-label="Tarea nueva" placeholder="Añadir una tarea…" maxlength="140" autocomplete="off" bind:value={text} />
			{#if text.trim()}
				<div class="how" transition:slide={eased(200)}>
					<input class="settings-input" type="date" aria-label="Para cuándo" bind:value={day} />
					<span class="which"><Select bind:value={piece} options={pieces} label="De qué pieza es" /></span>
					<Button type="submit" look="primary" label="Añadir" />
				</div>
			{/if}
		</form>
	</header>
	<div class="groups">
		{#each groups as { id, name, none, tasks } (id)}
			<div class={['group', id, { bare: !tasks.length }]}>
				<h3>{name}{#if left(tasks)}<span class="figures">{left(tasks)}</span>{/if}</h3>
				{#if tasks.length}
					<ul>
						{#each whole.includes(id) ? tasks : tasks.slice(0, fits) as task (task.id)}
							{@const from = desk.piece(task.piece)}
							<li transition:slide={eased(220)}>
								<div class="row">
									<div class="what">
										<Tick checked={task.done} leaving={leaving.includes(task.id)} onchange={(done) => finish(task, done)} ongone={() => stay(task.id)}>{task.text}</Tick>
										{#if from || id !== 'today'}
											<p class="aside">
												{#if from}<button type="button" class="lead-to cut" onclick={() => shell.open(from.id)}>{from.title}</button>{/if}
												{#if id !== 'today'}<span class="when">{due(task.due)}</span>{/if}
											</p>
										{/if}
									</div>
									{#if task.done}<button type="button" class="lead-to undo" onclick={() => finish(task, false)}>Deshacer</button>{:else}<Options label="Opciones de «{task.text}»" groups={optionsOf(task)} onact={(what) => act(task, what)}>{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}</Options>{/if}
								</div>
							</li>
						{/each}
					</ul>
					{#if tasks.length > fits && !whole.includes(id)}<button type="button" class="lead-to rest" onclick={() => whole.push(id)}>Ver {tasks.length - fits} más</button>{/if}
				{:else}<p class="quiet none">{none}</p>{/if}
			</div>
		{/each}
	</div>
	{#if did.length}
		<details>
			<summary>Hechas hoy <span class="figures">{did.length}</span></summary>
			<ul>{#each did as task (task.id)}<li class="did"><Tick checked onchange={() => finish(task, false)}>{task.text}</Tick></li>{/each}</ul>
		</details>
	{/if}
	{#if !listed.length}<p class="quiet empty">No te queda ninguna tarea.</p>{/if}
</section>

<style>
	section {
		container-type: inline-size;
		overflow: hidden;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.625rem 1rem;
		padding: 1rem 1.25rem;
	}
	h2 {
		display: flex;
		align-items: center;
		gap: 1rem;
		font-size: 1.125rem;
	}
	form {
		display: flex;
		flex: 1;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.5rem;
		min-width: min(100%, 18rem);

		& > input {
			flex: 1 1 14rem;
			max-width: 24rem;
			margin-left: auto;
		}
	}
	.how {
		display: flex;
		gap: 0.5rem;

		& > input {
			width: 9.5rem;
		}
	}
	.which {
		width: 13rem;
		min-width: 0;
	}
	.groups {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		min-height: 13rem;
		border-top: 1px solid var(--color-line);
	}
	.group {
		padding: 0.875rem 0.75rem 1rem 1.25rem;

		& + & {
			border-left: 1px solid var(--color-line);
		}
	}
	h3 {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.375rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.past:not(.bare) h3,
	.past .when {
		color: var(--color-problem);
	}
	li + li {
		border-top: 1px solid var(--color-line);
	}
	.row {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		padding-block: 0.625rem;
	}
	.what {
		flex: 1;
		min-width: 0;
		padding-top: 0.25rem;
	}
	.aside {
		display: flex;
		gap: 0.75rem;
		min-width: 0;
		margin-top: 0.125rem;
		padding-left: 2rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
	}
	.undo {
		flex: none;
		padding-top: 0.25rem;
		font-size: 0.8125rem;
	}
	details {
		border-top: 1px solid var(--color-line);

		& ul {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
			gap: 0.625rem 1rem;
			padding: 0.25rem 1.25rem 1rem;
		}
	}
	summary {
		padding: 0.625rem 1.25rem;
		color: var(--color-muted);
		font-size: 0.8125rem;
		font-weight: 600;
		cursor: pointer;

		&:hover {
			color: var(--color-ink);
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	li + .did {
		border: 0;
	}
	.when {
		flex: none;
	}
	.rest {
		margin-top: 0.5rem;
		font-size: 0.8125rem;
	}
	.none {
		padding-block: 0.5rem;
	}
	.empty {
		display: none;
	}
	@container (width < 44rem) {
		.groups {
			grid-template-columns: minmax(0, 1fr);
			min-height: 0;
		}
		.group {
			padding: 0.875rem 0.5rem 0.625rem 1rem;

			& + & {
				border-left: 0;
			}
			&:not(.bare) ~ &:not(.bare) {
				border-top: 1px solid var(--color-line);
			}
		}
		.bare {
			display: none;
		}
		.empty {
			display: block;
			padding: 1.25rem 1rem;
			text-align: center;
		}
		header {
			padding: 0.875rem 1rem;
		}
		form > input {
			max-width: none;
		}
		.how {
			flex-wrap: wrap;
			width: 100%;

			& > * {
				flex: 1 1 8rem;
			}
		}
	}
</style>
