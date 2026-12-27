<script lang="ts">
	import { Button, DateTimeField, Modal, Select, TextArea, TextField, ToggleRow } from '@botzcore/ui';
	import { untrack } from 'svelte';
	import { agenda } from '../desk/agenda.svelte';
	import { desk } from '../desk/desk.svelte';
	import { given } from '../shell/given.svelte';
	import { rhythms, type Rhythm } from '../desk/plans';
	import { moment } from '../desk/said';
	import type { Area } from '../desk/types';
	import { inview, reveal } from './inview';
	import { shell } from './shell.svelte';
	import { dayIn, timeIn } from './when';

	// Algo que un bot hace a una hora: qué y cuándo. Queda en la agenda de botzcore, que es quien lo hace, o en Autoviral si allí no se la aceptan.
	const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((label, at) => ({ value: String((at + 1) % 7), label }));
	const hours = [1, 2, 4, 6, 12];
	const samples: { label: string; task: string; rhythm: Rhythm; time: string; area: Area }[] = [
		{ label: 'Ideas de la semana', task: 'Proponme tres ideas nuevas para esta semana.', rhythm: 'weekly', time: '09:00', area: 'ideas' },
		{ label: 'Huecos de mañana', task: 'Mira si mañana sale algo. Si no sale nada, busca una pieza lista y dime a qué hora sacarla.', rhythm: 'daily', time: '18:00', area: 'publicacion' },
		{ label: 'Cifras al día', task: 'Mira en cada red la lista de lo publicado, sin abrir los videos uno a uno. Apunta en Autoviral los seguidores, y de los 5 últimos su enlace y las cifras que se vean, empezando por la red que lleve más sin mirarse. Solo lee: no publiques ni contestes.', rhythm: 'daily', time: '20:00', area: 'resultados' },
		{ label: 'Cómo va el canal', task: 'Dime qué funcionó mejor de lo último que salió y qué repetir.', rhythm: 'weekly', time: '19:00', area: 'resultados' }
	];

	const editing = $derived(agenda.job(shell.job?.id));
	let bot = $state('');
	let task = $state('');
	let rhythm = $state<Rhythm>('daily');
	let day = $state('');
	let time = $state('');
	let weekday = $state('1');
	let span = $state('120');
	let until = $state('');
	let notify = $state(true);
	let tried = $state(false);
	let busy = $state(false);
	let trouble = $state('');
	let field = $state<HTMLTextAreaElement>();
	const spans = $derived([...new Set([...hours.map((one) => one * 60), Number(span)])].sort((a, b) => a - b).map((one) => ({ value: String(one), label: one === 60 ? 'Cada hora' : one % 60 ? `Cada ${one} minutos` : `Cada ${one / 60} horas` })));
	const bots = $derived(desk.bots.filter((one) => one.here));
	/** botzcore no le acepta tareas a ese bot: las lleva Autoviral, abierta. */
	const alone = $derived(agenda.takes(bot) === false);

	$effect(() => {
		const asked = shell.job;
		if (!asked) return;
		untrack(() => {
			const at = editing?.at ?? new Date().setHours(33, 0, 0, 0);
			bot = editing?.bot ?? asked.bot ?? bots[0]?.id ?? '';
			task = editing?.task ?? '';
			rhythm = editing?.rhythm ?? 'daily';
			day = dayIn(Math.max(at, Date.now()));
			time = timeIn(at);
			weekday = String(new Date(at).getDay());
			span = String(editing?.minutes ?? 120);
			until = editing?.until ? dayIn(editing.until) : '';
			notify = editing?.notify ?? true;
			tried = busy = false;
			trouble = '';
		});
	});
	function start(one: (typeof samples)[number]) {
		({ task, rhythm, time } = one);
		weekday = '1';
		if (!shell.job?.bot) bot = bots.find((it) => it.area === one.area)?.id ?? bot;
	}

	/** La primera vez que le toca, según lo que está puesto. */
	const first = $derived.by(() => {
		if (!time) return NaN;
		const at = new Date(`${rhythm === 'once' ? day : dayIn(Date.now())}T${time}`);
		if (rhythm === 'interval') while (at.getTime() <= Date.now()) at.setMinutes(at.getMinutes() + Number(span));
		else if (rhythm !== 'once') while (at.getTime() <= Date.now() || (rhythm === 'weekly' && String(at.getDay()) !== weekday)) at.setDate(at.getDate() + 1);
		return at.getTime();
	});
	const end = $derived(until && rhythm !== 'once' ? new Date(`${until}T23:59`).getTime() : undefined);
	const wrong = $derived({
		task: task.trim() ? undefined : 'Dile qué tiene que hacer.',
		when: Number.isNaN(first) ? 'Pon una fecha y una hora.' : first <= Date.now() ? 'Esa hora ya pasó.' : undefined,
		until: end && end < first ? 'Termina antes de la primera vez.' : undefined
	});
	const shut = () => (shell.job = undefined);

	async function done(event: SubmitEvent) {
		event.preventDefault();
		tried = true;
		if (wrong.task || wrong.when || wrong.until) return reveal(event.currentTarget as HTMLElement);
		if (!bot || busy) return;
		const [who, at] = [bot, first];
		[busy, trouble] = [true, ''];
		try {
			await agenda.plan({ bot, task: task.trim(), rhythm, at, minutes: rhythm === 'interval' ? Number(span) : undefined, until: end, notify }, editing?.id);
		} catch (why) {
			trouble = why instanceof Error ? why.message : 'No se pudo programar.';
			return;
		} finally {
			busy = false;
		}
		shell.tell(`${desk.nameOf(who)} lo hará: ${moment(at).replace(/^./, (one) => one.toLowerCase())}`);
		shut();
	}
</script>

<Modal open={!!shell.job} title={editing ? 'Editar la tarea' : 'Tarea para un bot'} width="30rem" onclose={shut} initialFocusEl={() => field ?? null}>
	<form id="programar" class="form" onsubmit={done} novalidate>
		<TextArea label="Qué quieres que haga" problem={tried ? wrong.task : undefined} bind:element={field} bind:value={task} rows={3} maxlength={2000} placeholder="Proponme tres ideas nuevas para esta semana" />
		{#if !editing && !task}
			<div class="row samples" role="group" aria-label="Ejemplos">
				{#each samples as one (one.label)}<Button size="small" look="bordered" label={one.label} onclick={() => start(one)} />{/each}
			</div>
		{/if}
		<TextField label="Quién" group><Select bind:value={bot} options={bots.map((one) => ({ value: one.id, label: one.name }))} label="Quién la hace" /></TextField>
		<TextField label="Cuándo" group problem={tried ? wrong.when : undefined} hint={Number.isNaN(first) || first <= Date.now() ? undefined : `${rhythm === 'once' ? 'Será' : 'La primera vez'}: ${moment(first)}`}>
			<div class="row">
				<Select bind:value={rhythm} options={[...rhythms]} label="Cada cuánto" />
				{#if rhythm === 'once'}<input class="settings-input" type="date" aria-label="Día" min={dayIn(Date.now())} bind:value={day} />{/if}
				{#if rhythm === 'weekly'}<Select bind:value={weekday} options={weekdays} label="Qué día" />{/if}
				{#if rhythm === 'interval'}<Select bind:value={span} options={spans} label="Cada cuántas horas" />{/if}
				<input class="settings-input" type="time" aria-label={rhythm === 'interval' ? 'Desde qué hora' : 'A qué hora'} bind:value={time} />
			</div>
		</TextField>
		{#if rhythm !== 'once'}
			<DateTimeField label="Hasta (opcional)" problem={tried ? wrong.until : undefined} class="until" type="date" min={dayIn(Date.now())} bind:value={until} />
		{/if}
		{#if !alone}<ul class="settings-picks"><ToggleRow name="Avisarme cuando termine" bind:checked={notify} aside="Lo que haga queda en su chat." /></ul>{/if}
		<p class="quiet">{alone ? `Lo hará mientras tengas ${given.name} abierta, y queda en su chat. No entra en tus redes ni publica.` : agenda.desktop(bot) ? 'Trabaja en su propio escritorio, con lo que tenga abierto allí. Tiene 5 minutos cada vez: si es largo, repártelo en varias tareas.' : 'Escribe y te propone. No entra en tus redes ni publica.'}</p>
		{#if trouble}<p class="trouble" role="alert" use:inview>{trouble}</p>{/if}
	</form>
	{#snippet ends()}
		<Button label="Cancelar" onclick={shut} />
		<Button type="submit" form="programar" look="primary" disabled={busy || !bot} label={busy ? 'Guardando…' : editing ? 'Guardar' : 'Programar'} />
	{/snippet}
</Modal>

<style>
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;

		& input {
			width: auto;
		}
	}
	.samples {
		margin-top: -0.5rem;
	}
	form :global(.until) {
		width: 11rem;
	}
	.trouble {
		color: var(--color-warning);
		font-size: 0.875rem;
	}
</style>
