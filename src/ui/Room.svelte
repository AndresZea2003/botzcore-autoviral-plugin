<script lang="ts">
	import { type Attachment, Button, Input, Markdown, Notice, Presence, ToolButton } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import AppWindow from '@lucide/svelte/icons/app-window';
	import AudioLines from '@lucide/svelte/icons/audio-lines';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Copy from '@lucide/svelte/icons/copy';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import ListTodo from '@lucide/svelte/icons/list-todo';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Phone from '@lucide/svelte/icons/phone';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Settings from '@lucide/svelte/icons/settings-2';
	import SquareCheck from '@lucide/svelte/icons/square-check';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Workflow from '@lucide/svelte/icons/workflow';
	import X from '@lucide/svelte/icons/x';
	import { tick, untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { fly } from 'svelte/transition';
	import { agenda } from '../desk/agenda.svelte';
	import { desk } from '../desk/desk.svelte';
	import { craftOf } from '../desk/crafts';
	import { shrink } from '../desk/media';
	import { clock, dayOf, hour } from '../desk/said';
	import { reactions, type Line, type Room } from '../desk/types';
	import About from './About.svelte';
	import Buddies from './Buddies.svelte';
	import { call } from './call.svelte';
	import Face from './Face.svelte';
	import Faces from './Faces.svelte';
	import Files from './Files.svelte';
	import Choices from './Choices.svelte';
	import HoldNote from './HoldNote.svelte';
	import { lending } from './lending';
	import { lens } from './lens';
	import Mentions from './Mentions.svelte';
	import { near } from './near';
	import { named } from './note.svelte';
	import Options, { type Option } from './Options.svelte';
	import Proposal from './Proposal.svelte';
	import { called, lineOf, simple, titleOf } from './rooms';
	import { shell } from './shell.svelte';
	import Shot from './Shot.svelte';
	import { copy, menuHere } from './talking';
	import { home } from '../shell/given.svelte';
	import { heart, type Attached } from '../shell/heart.svelte';
	import { at, goto } from '../shell/route.svelte';

	// Lo que se habla con un bot, o con varios en un grupo: son conversaciones suyas de botzcore, así que contestan ellos. Se les llama, se les
	// mandan fotos, audios y archivos, y lo que se acuerde se puede dejar como regla, como idea o como tarea.
	let { room, watching = false, onedit }: { room: Room; /** Si se está viendo al lado la pantalla de uno. */ watching?: boolean; onedit?: () => void } = $props();
	const phone = $derived(shell.phone.current);
	const title = $derived(titleOf(room));
	const calling = $derived(call.room === room.id);
	const bot = $derived(room.name ? undefined : desk.bot(room.id));
	const able = $derived(room.bots.some((id) => desk.bot(id)?.here));
	/** Lo que se le puede pedir con un toque: lo de su oficio. */
	const asks = $derived(craftOf(bot)?.asks ?? []);
	const now = $derived(desk.doingIn(room.id));
	/** Si uno preguntó algo y espera: lo que se escriba es la respuesta. */
	const asked = $derived(desk.askedIn(room.id));
	const answerable = $derived(asked ? asked.id : now ? undefined : room.said.at(-1)?.id);
	/** Quién fue el último que hizo algo: al acabar, lo que lo cuenta aún se está quitando. */
	let was: typeof now;
	const lately = $derived((was = now ?? was));
	const writing = $derived(desk.writingOf(room.id));
	const trouble = $derived(desk.troubleOf(room.id));

	/** Al que se le está activando la pantalla que pidió. */
	let lent = $state<string>();
	async function lend(who: string) {
		lent = who;
		const why = await desk.lend(room.id, who);
		lent = undefined;
		if (why) shell.tell(why);
	}

	/** Cuántos se pintan, contando desde el último: los de antes, al ir subiendo hacia ellos. */
	let shown = $state(30);
	async function earlier() {
		const [high, top] = [thread?.scrollHeight ?? 0, thread?.scrollTop ?? 0];
		shown += 24;
		await tick();
		if (thread) thread.scrollTop = top + thread.scrollHeight - high;
	}

	const days = $derived.by(() => {
		const out: { day: string; runs: Line[][] }[] = [];
		for (const one of room.said.slice(-shown)) {
			const day = dayOf(one.at);
			let last = out.at(-1);
			if (last?.day !== day) out.push((last = { day, runs: [] }));
			const run = last.runs.at(-1);
			if (run && run[0].by === one.by) run.push(one);
			else last.runs.push([one]);
		}
		return out;
	});

	let thread = $state<HTMLElement>();
	$effect(() => {
		void [room.said.length, !!now, writing.length, trouble];
		void tick().then(() => thread?.scrollTo({ top: thread.scrollHeight }));
	});
	$effect(() => {
		if (room.unread) desk.looked(room.id);
	});

	/** Qué hacen los bots mientras se les escribe y mientras contestan: lo leen el campo y los que van sentados en él. */
	const presence = new Presence();
	let answering = false;
	$effect(() => {
		const doing = now;
		untrack(() => {
			// Con uno solo, lo que hace se le ve a él; con varios, a cada uno lo suyo (Buddies.svelte).
			if (doing) [presence.at, presence.words] = room.bots.length === 1 ? [doing.mood, doing.words] : [undefined, undefined];
			else if (answering) presence.ended(trouble ? 'failed' : 'complete');
			answering = !!doing;
		});
	});

	let text = $state('');
	let field = $state<HTMLElement | null>(null);
	let caret = $state<number | null>(null);
	let input = $state<Input>();
	let menu = $state<Mentions>();

	// Lo que va con el mensaje: se deja en botzcore mientras se escribe, y sale cuando está.
	type Bringing = Omit<Attachment, 'kept'> & { file: File; sent?: Attached };
	let files = $state.raw<Bringing[]>([]);
	const coming = $derived(files.some((one) => !one.sent && !one.trouble));
	let nth = 0;
	const largest = 25_000_000;
	const change = (key: number, what: Partial<Bringing>) => (files = files.map((one) => (one.key === key ? { ...one, ...what } : one)));
	function attach(given: File[]) {
		const taken = given.slice(0, Math.max(0, 10 - files.length));
		for (const file of taken) {
			const key = ++nth;
			const whole = /^(image|video|audio)\//.test(file.type) ? URL.createObjectURL(file) : undefined;
			files = [...files, { key, file, name: file.name, type: file.type, size: file.size, held: 0, whole, ...(file.type.startsWith('image/') && { preview: whole }), ...(file.size > largest && { trouble: 'Pesa más de 25 MB' }) }];
			if (file.size <= largest) void put(key, file);
		}
		return given.length - taken.length;
	}
	async function put(key: number, file: File) {
		change(key, { trouble: undefined, again: undefined, held: 0 });
		try {
			let small = file;
			// Una foto del teléfono pesa veinte veces más de lo que hace falta; un gif o un dibujo, como estén.
			if (/^image\/(jpeg|png|webp|heic|avif)$/.test(file.type)) {
				const { file: got } = await shrink(file, 1600).catch(() => ({ file }));
				small = got instanceof File ? got : new File([got], file.name.replace(/\.\w+$/, '.webp'), { type: got.type });
			}
			const sent = await heart.put(room.bots[0], small, (held) => change(key, { size: small.size, held: Math.min(held, small.size - 1) }));
			change(key, { sent, held: small.size });
		} catch {
			change(key, { trouble: 'No se pudo adjuntar', again: true });
		}
	}
	const detach = (key: number) => (files = files.filter((one) => one.key !== key));
	const shownFiles = $derived(files.map(({ file: _, sent, ...one }): Attachment => ({ ...one, ...(sent && { kept: { id: sent.id, name: sent.name, type: sent.kind, size: sent.size } }) })));

	/** Una nota de voz recién grabada sale sola; si ahora no se puede, se queda adjunta. */
	async function sound(file: File) {
		if (asked) return shell.tell('Contéstale primero con palabras: la nota de voz, en el siguiente mensaje');
		const sent = now ? undefined : await heart.put(room.bots[0], file, () => undefined).catch(() => undefined);
		if (!sent || now || !(await desk.ask(room.id, '', undefined, { note: true }, [sent]))) attach([file]);
	}
	function send(words = text) {
		const attached = files.flatMap((one) => one.sent ?? []);
		if ((!words.trim() && !attached.length) || (now && !asked) || coming) return;
		if (asked && attached.length) return shell.tell('Contéstale primero con palabras: los archivos, en el siguiente mensaje');
		if (calling && call.speaking) call.interrupt();
		const had = files;
		void (asked ? desk.answer(room.id, words) : desk.ask(room.id, words.trim(), undefined, calling ? { spoken: true } : !words.trim() && attached.length === 1 && attached[0].name.startsWith(named) ? { note: true } : {}, attached)).then((did) => {
			if (did) return;
			if (!text) text = words;
			if (!files.length) files = had;
		});
		text = '';
		files = [];
	}
	/** Con Intro o con el botón, que envía el formulario: mandar lo escrito o, si está en ello, pararlo. */
	const enter = () => (now && !asked ? void desk.hush(room.id) : send());

	const optionsOf = $derived<Option[][]>([
		[room.name ? { value: 'editar', label: 'Editar grupo', icon: Pencil } : { value: 'ajustes', label: `Ajustes de ${title}`, icon: Settings }, ...(!room.name && bot?.here ? [{ value: 'programar', label: 'Programarle una tarea', icon: CalendarClock }] : []), ...(room.said.length ? [{ value: 'seleccionar', label: 'Seleccionar mensajes', icon: SquareCheck }] : [])],
		[...(room.said.length ? [{ value: 'quitar', label: 'Vaciar chat', icon: Trash, danger: true }] : []), ...(room.name ? [{ value: 'fuera', label: 'Eliminar grupo', icon: Trash, danger: true }] : [])]
	]);
	function onact(value: string) {
		if (value === 'ajustes') void goto(`/bots?bot=${room.id}`);
		if (value === 'editar') onedit?.();
		if (value === 'programar') shell.job = { bot: room.id };
		if (value === 'seleccionar') choose();
		if (value === 'fuera') void desk.disband(room.id).then(() => (goto('/equipo?con='), shell.tell('Grupo eliminado. botzcore guarda lo hablado 30 días en su papelera')), (error: Error) => shell.tell(error.message));
		if (value === 'quitar') void desk.leave(room.id).then(() => shell.tell('Chat vaciado. botzcore lo guarda 30 días en su papelera'), (error: Error) => shell.tell(error.message));
	}
	const teachable = $derived(room.bots.filter((id) => desk.bot(id)?.here));
	const lineOptions = $derived<Option[][]>([
		[{ value: 'copiar', label: 'Copiar', icon: Copy }, { value: 'elegir', label: 'Seleccionar', icon: SquareCheck }],
		[
			{ value: 'idea', label: 'Guardar como idea', icon: Lightbulb },
			{ value: 'tarea', label: 'Crear tarea', icon: ListTodo },
			...(teachable.length ? [{ value: 'regla', label: room.name ? 'Guardar como regla de todos' : `Guardar como regla de ${title}`, icon: ScrollText }] : [])
		]
	]);
	/** Lo que se hace con lo que dice uno o varios mensajes. */
	function does(what: string, words: string) {
		const line = words.replace(/\s+/g, ' ');
		const title = line.length > 90 ? `${line.slice(0, 87)}…` : line;
		if (what === 'copiar') void copy(words);
		if (what === 'idea') desk.jot({ title, why: line === title ? '' : words }), shell.tell('Guardada en Ideas', { href: '/ideas', label: 'Ver' });
		if (what === 'tarea') desk.addTask(line.slice(0, 140), new Date().setHours(17, 0, 0, 0)), shell.tell('Es una tarea para hoy', { href: '/', label: 'Ver' });
		if (what === 'regla') void Promise.all(teachable.map((id) => desk.teach(id, line))).then(() => shell.tell(room.name ? 'Ya es regla de todos' : `Ya es regla de ${titleOf(room)}`), (error: Error) => shell.tell(error.message));
	}

	// Elegir varios mensajes, para copiarlos o guardarlos juntos.
	let choosing = $state(false);
	const chosen = new SvelteSet<string>();
	const pickable = $derived(room.said.filter((one) => !one.call));
	const picked = $derived(pickable.filter((one) => chosen.has(one.id)));
	let lastPicked: string | undefined;
	function choose(id?: string) {
		choosing = true;
		lastPicked = id;
		chosen.clear();
		if (id) chosen.add(id);
	}
	/** Pone o quita uno; con Mayús, también todos los que hay desde el último. */
	function pick(id: string, event: MouseEvent) {
		const on = !chosen.has(id);
		const [from, to] = [pickable.findIndex((one) => one.id === lastPicked), pickable.findIndex((one) => one.id === id)].sort((a, b) => a - b);
		for (const one of event.shiftKey && from >= 0 ? pickable.slice(from, to + 1).map((it) => it.id) : [id]) on ? chosen.add(one) : chosen.delete(one);
		lastPicked = id;
	}
	const jobs = $derived([{ value: 'copiar', label: 'Copiar', icon: Copy }, { value: 'idea', label: 'Idea', icon: Lightbulb }, { value: 'tarea', label: 'Tarea', icon: ListTodo }, ...(teachable.length ? [{ value: 'regla', label: 'Regla', icon: ScrollText }] : [])]);
	function withThem(what: string) {
		does(what, picked.length > 1 && what === 'copiar' ? picked.map((one) => `${desk.nameOf(one.by)}: ${lineOf(one)}`).join('\n') : picked.map((one) => simple(one.text)).join('\n'));
		choosing = false;
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || !choosing) return;
		event.stopPropagation();
		choosing = false;
	}
	/** El mensaje sobre el que se abre el menú; sobre el fondo, ninguno: sale el del chat. */
	let over = $state<Line>();
	const point = (event: Event) => {
		const id = (event.target as Element).closest<HTMLElement>('[data-said]')?.dataset.said;
		over = id ? room.said.find((one) => one.id === id) : undefined;
	};
	function online(value: string, one: Line) {
		if (value.startsWith('reaccion:')) desk.react(one.id, value.slice(9));
		else if (value === 'elegir') choose(one.id);
		else does(value, value === 'copiar' ? called(one.text) : simple(one.text));
	}
</script>

{#snippet face(id: string, size: number)}<Face who={id} {size} />{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="talking" aria-label="Conversación con {title}" {onkeydown}>
	<header>
		<a {@attach phone ? lens : undefined} class={['back', phone ? 'round' : 'tool']} href={at(watching ? `/equipo?con=${room.id}` : phone ? '/equipo' : '/equipo?con=')} aria-label="Volver al equipo" onclick={(event) => shell.back(event)}><ChevronLeft size={phone ? 24 : 18} strokeWidth={1.75} /></a>
		<button type="button" {@attach phone ? lens : undefined} class={['person', { glass: phone }]} title={room.name ? 'Editar grupo' : `Ajustes de ${title}`} onclick={() => onact(room.name ? 'editar' : 'ajustes')}>
			<Faces {room} size={phone ? 36 : 40} />
			<span>
				<strong class="cut">{title}</strong>
				<span class="quiet cut">{now ? `${room.name ? `${desk.nameOf(now.bot)}: ` : ''}${now.words}${asked ? '' : '…'}` : room.name ? ['Tú', ...room.bots.map(desk.nameOf)].join(', ') : bot?.does}</span>
			</span>
		</button>
		<div class={['tools', { glass: phone }]} {@attach phone ? lens : undefined}>
		{#if able}<button type="button" class={['tool', { on: calling }]} aria-label={calling ? 'Volver a la llamada' : `Llamar a ${title}`} title={calling ? 'Volver a la llamada' : 'Llamar'} onclick={() => void call.start(room.id)}><Phone size={phone ? 20 : 17} strokeWidth={1.75} /></button>
		<a class={['tool', { on: watching }]} href={at(`/equipo?con=${room.id}${watching ? '' : `&ver=${room.bots[0]}`}`)} aria-label={watching ? 'Cerrar la pantalla' : 'Ver su pantalla'} title={watching ? 'Cerrar la pantalla' : 'Ver su pantalla'}><AppWindow size={phone ? 20 : 17} strokeWidth={1.75} /></a>{/if}
		<Options label="Opciones del chat" groups={optionsOf} {onact}>
			{#snippet trigger()}<Ellipsis size={17} strokeWidth={1.75} />{/snippet}
		</Options>
		</div>
	</header>

	<div class="wall">
		<Options label={over ? 'Opciones del mensaje' : 'Opciones del chat'} reacts={over ? { with: reactions, now: desk.reactedTo(over.id) } : undefined} groups={over ? lineOptions : optionsOf} onact={(value) => (over ? online(value, over) : onact(value))}>
			{#snippet area(props)}
		<div {...props} class="thread" bind:this={thread} oncontextmenucapture={point} onpointerdowncapture={point}>
			<div class={['lines', { choosing }]} role="log" aria-label="Mensajes">
				{#if shown < room.said.length}{#key shown}<div {@attach near(() => void earlier())}></div>{/key}{/if}
				{#each days as { day, runs } (day)}
					<p class="day">{day}</p>
					{#each runs as run (run[0].id)}
						<div class="run">
							{#each run as one, nth (one.id)}
								{#if one.call}
									<p class="day called"><Phone size={13} strokeWidth={2} />Llamada de {clock(one.call)}</p>
								{:else}
								{@const emoji = desk.reactedTo(one.id)}
								<div class={['line', { ours: one.by === 'yo', chosen: choosing && chosen.has(one.id) }]}>
									{#if choosing}<button type="button" class="pick" role="checkbox" aria-checked={chosen.has(one.id)} aria-label="Elegir «{lineOf(one).slice(0, 60)}»" onclick={(event) => pick(one.id, event)}><span><Check size={14} strokeWidth={3} /></span></button>{/if}
									<div class={['bubble', { tail: !nth, framed: one.files?.some((it) => /^(image|video)\//.test(it.kind)) }]} data-said={one.id}>
										{#if room.name && one.by !== 'yo' && !nth}<p class="bot"><Face who={one.by} size={15} />{desk.nameOf(one.by)}</p>{/if}
										{#if one.handed}<p class="auto"><FolderOpen size={13} strokeWidth={2} />Carpeta de recursos</p>{/if}
										{#if one.auto}<p class="auto"><Workflow size={13} strokeWidth={2} />Automatización</p>{/if}
										{#if one.task !== undefined}<p class="auto" title={one.task}><CalendarClock size={13} strokeWidth={2} /><span class="cut">{one.task || 'Tarea a su hora'}</span></p>{/if}
										{#if one.about}<About about={one.about} />{/if}
										{#if one.files}<Files {one} bot={one.by === 'yo' ? room.bots[0] : one.by} />{/if}
										<div class="words" class:rich={one.by !== 'yo'}>{#if one.by === 'yo'}{one.files && (one.text === 'Mira esto.' || (one.note && one.text === 'Nota de voz')) ? '' : called(one.text)}{:else}<Markdown text={called(one.text)} />{/if}<span class="meta figures">{#if one.spoken}<span role="img" aria-label="Dicho en una llamada" title="Dicho en una llamada"><AudioLines size={13} strokeWidth={2} /></span>{/if}<time datetime={new Date(one.at).toISOString()}>{hour(one.at)}</time></span></div>
										{#if one.choices}<Choices choices={one.choices} open={one.id === answerable} onpick={(text) => send(text)} />{/if}
										{#each one.pointed ?? [] as file, index (index)}<Shot bot={one.by} session={one.session} spoken={one.id} nth={index} {file} />{/each}
										{#each one.offers ?? [] as id (id)}
											{@const offer = desk.data.proposals.find((it) => it.id === id)}
											{#if offer}<div class="offered"><Proposal proposal={offer} inside bare /></div>{/if}
										{/each}
										{#if desk.awaits(room.id, one)}
											<div class="lend">
												<p>{lending(desk.nameOf(one.by))}</p>
												<Button size="small" look="primary" icon={AppWindow} label="Activar y continuar" disabled={!!lent || !!now} onclick={() => void lend(one.by)} />
											</div>
										{/if}
										<div class="acts">
											<ToolButton label="Opciones del mensaje" icon={Ellipsis} aria-haspopup="menu" onclick={menuHere} />
										</div>
										{#if emoji}<button type="button" class="reacted" aria-label="Quitar {emoji}" title="Quitar" in:fly={{ y: 6, ...eased(220) }} onclick={() => desk.react(one.id, emoji)}>{emoji}</button>{/if}
									</div>
								</div>
								{/if}
							{/each}
						</div>
					{/each}
				{:else}
					<p class="day none">{room.name ? 'Cuéntales qué hay que resolver. Contestan todos, o solo a quien nombres con @.' : `Pregúntale o pídele algo a ${title}. Ya sabe cómo va tu canal.`}</p>
				{/each}
				{#if writing}<div class="run"><div class="line"><div class="bubble tail">{#if room.name && now}<p class="bot"><Face who={lately!.bot} size={15} />{desk.nameOf(lately!.bot)}</p>{/if}<div class="words rich"><Markdown text={called(writing)} growing /></div></div></div></div>
				{:else if now && (!asked || room.name)}<p class="day typing" role="status"><Face who={lately!.bot} size={20} live />{room.name ? `${desk.nameOf(lately!.bot)}: ` : ''}{lately!.words}{asked ? '' : '…'}</p>{/if}
				{#if trouble && !now}<Notice tone="warn">{trouble}{#snippet actions()}{#if desk.unanswered(room.id)}<Button size="small" look="bordered" label="Reintentar" onclick={() => void desk.retry(room.id)} />{/if}<Button size="small" label="Abrir en botzcore" onclick={() => home()} />{/snippet}</Notice>{/if}
				{#if asks.length && !now && !trouble}<div class="quick">{#each asks as one (one)}<button type="button" class="chip" onclick={() => send(one)}>{one}</button>{/each}</div>{/if}
			</div>
		</div>
			{/snippet}
		</Options>
		<div class="foot">
		<form class={{ away: choosing }} inert={choosing} onsubmit={(event) => (event.preventDefault(), enter())}>
			{#if room.name}<Mentions bind:this={menu} bots={desk.bots.filter((one) => room.bots.includes(one.id))} {text} {caret} put={(from, to, written, at) => input?.put(from, to, written, at)} />{/if}
			<!-- El pie y su clase son lo que busca la pintura de los bots (toss/splashes.ts) para seguir las esquinas del campo. -->
			<footer>
			<Buddies {room} {presence} />
			<div class="chat-entry">
			<Input bind:this={input} {presence} bind:text bind:field bind:caret files={shownFiles} onattach={attach} ondetach={detach} onretry={(key) => { const one = files.find((it) => it.key === key); if (one) void put(key, one.file); }} onkey={(event) => menu?.key(event) ?? false} busy={!!now && !asked} longest={20000} faces={(id) => desk.bot(id)} {face} onsend={enter} unable={!able ? 'Este bot ya no está en botzcore.' : coming ? 'Espera a que se adjunte.' : undefined} placeholder={asked ? `Contéstale a ${desk.nameOf(asked.bot)}…` : room.name ? 'Escríbele al grupo, o a uno con @…' : `Escríbele a ${title}…`} />
			<HoldNote empty={able && !calling && !now && !text.trim() && !files.length} onnote={sound} />
			</div>
			</footer>
		</form>
		{#if choosing}
			<div class="chosen-bar" role="toolbar" aria-label="Con los mensajes elegidos" transition:fly={{ y: 12, ...eased(220) }}>
				<button type="button" class="act" aria-label="Dejar de elegir" title="Dejar de elegir" onclick={() => (choosing = false)}><X size={18} strokeWidth={1.75} /></button>
				<p role="status"><strong class="figures">{chosen.size}</strong><span>{chosen.size === 1 ? ' elegido' : ' elegidos'}</span></p>
				{#each jobs as job (job.value)}<button type="button" class="act" aria-label={job.label} title={job.label} disabled={!chosen.size} onclick={() => withThem(job.value)}><job.icon size={18} strokeWidth={1.75} /><span>{job.label}</span></button>{/each}
			</div>
		{/if}
		</div>
	</div>
</section>

<style>
	.tools {
		display: flex;
		gap: 0.375rem;
	}
	.tools > .on {
		background-color: color-mix(in oklab, var(--color-ink) 9%, transparent);
		color: var(--color-ink);
	}
	form {
		position: relative;
	}
	/* Sobre el dibujo del fondo se lee mal. */
	.lines :global(.notice) {
		background-color: var(--color-card);
	}
	.auto {
		display: flex;
		max-width: 22rem;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
		opacity: 0.75;
	}
	.rich {
		white-space: normal;
	}
	.lend {
		display: grid;
		justify-items: start;
		gap: 0.625rem;
		width: min(26rem, 100%);
		margin-block: 0.375rem 0.25rem;
		padding-top: 0.625rem;
		border-top: 1px solid var(--color-line);

		& p {
			color: var(--color-muted);
			font-size: 0.8125rem;
			text-wrap: pretty;
		}
	}
	.offered {
		width: min(26rem, 100%);
		margin-block: 0.375rem 0.25rem;
	}
	.quick {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin-top: 0.75rem;
	}
	/* Las opciones, al lado del mensaje: encima taparían lo que el bot propone. */
	.acts {
		position: absolute;
		top: 0;
		left: calc(100% + 0.25rem);
		opacity: 0;
		transition: opacity 140ms var(--ease-fluid);

		.ours & {
			right: calc(100% + 0.25rem);
			left: auto;
		}
		.line:hover &,
		&:focus-within {
			opacity: 1;
		}
	}
	.typing {
		display: flex;
		align-items: center;
		align-self: flex-start;
		gap: 0.375rem;
	}
	@media (hover: none) {
		.acts {
			opacity: 0.7;
		}
	}
	/* Las reacciones, montadas en el borde de abajo del mensaje. */
	.line:has(.reacted) {
		margin-bottom: 1.125rem;
	}
	.reacted {
		position: absolute;
		top: calc(100% - 0.375rem);
		left: 0.5rem;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.125rem;
		height: 1.5rem;
		padding-inline: 0.375rem;
		border-radius: 999px;
		background-color: var(--theirs);
		box-shadow:
			0 0 0 2px var(--wall),
			0 1px 3px 1px rgb(0 0 0 / 0.16);
		color: var(--color-muted);
		font-size: 0.875rem;
		line-height: 1;
		animation: land 320ms cubic-bezier(0.22, 1, 0.36, 1);

		&:not(:disabled) {
			cursor: pointer;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
		& .figures {
			margin-inline: 0.125rem;
			font-size: 0.75rem;
		}
	}	.foot {
		position: relative;
		flex: none;

		& form {
			transition: opacity 160ms var(--ease-fluid);
		}
		& form.away {
			opacity: 0;
		}
	}
	/* Lo que se hace con los elegidos: una píldora donde se escribe. */
	.chosen-bar {
		position: absolute;
		right: 0.75rem;
		bottom: var(--gutter-foot, 0.75rem);
		left: 0.75rem;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.125rem;
		min-height: 3.25rem;
		padding: 0.3125rem;
		border-radius: 999px;
		background-color: var(--color-card);
		box-shadow: 0 8px 24px -10px rgb(0 0 0 / 0.35);
		container-type: inline-size;

		& p {
			flex: 1;
			min-width: 0;
			padding-inline: 0.25rem;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}
		& strong {
			font-weight: 600;
		}
	}
	.act {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: center;
		gap: 0.375rem;
		min-width: 2.625rem;
		height: 2.625rem;
		padding-inline: 0.75rem;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 500;
		cursor: pointer;
		transition: background-color 180ms var(--ease-fluid);

		&:hover:not(:disabled) {
			background-color: color-mix(in oklab, var(--color-ink) 7%, transparent);
		}
		&.on {
			color: var(--color-good);
		}
		&:disabled {
			cursor: default;
			opacity: 0.4;
		}
		&:focus-visible {
			outline: 2px solid var(--color-ink);
			outline-offset: -2px;
		}
	}
	@container (width < 34rem) {
		.act span,
		.chosen-bar p span {
			display: none;
		}
		.act {
			padding-inline: 0;
		}
	}
</style>
