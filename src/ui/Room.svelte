<script lang="ts">
	import { Button, Input, Markdown, Notice, Presence } from '@botzcore/ui';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import Copy from '@lucide/svelte/icons/copy';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Settings from '@lucide/svelte/icons/settings-2';
	import Trash from '@lucide/svelte/icons/trash-2';
	import Workflow from '@lucide/svelte/icons/workflow';
	import { tick, untrack } from 'svelte';
	import { desk } from '../desk/desk.svelte';
	import { craftOf } from '../desk/crafts';
	import { dayOf, hour } from '../desk/said';
	import type { Line, Room } from '../desk/types';
	import About from './About.svelte';
	import Buddies from './Buddies.svelte';
	import Face from './Face.svelte';
	import { lens } from './lens';
	import { near } from './near';
	import Options, { type Option } from './Options.svelte';
	import Proposal from './Proposal.svelte';
	import { simple, titleOf } from './rooms';
	import { shell } from './shell.svelte';
	import Shot from './Shot.svelte';
	import { copy, menuHere } from './talking';
	import { given } from '../shell/given.svelte';
	import { at, goto } from '../shell/route.svelte';

	// Lo que se habla con un bot: es una conversación suya de botzcore, así que contesta él. Lo que se acuerde se puede dejar como regla.
	let { room }: { room: Room } = $props();
	const phone = $derived(shell.phone.current);
	const title = $derived(titleOf(room));
	const bot = $derived(desk.bot(room.id));
	/** Lo que se le puede pedir con un toque: lo de su oficio. */
	const asks = $derived(craftOf(bot)?.asks ?? []);
	const now = $derived(desk.doingOf(room.id));
	const writing = $derived(desk.writingOf(room.id));
	const trouble = $derived(desk.troubleOf(room.id));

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
			if (doing) [presence.at, presence.words] = [doing.mood, doing.words];
			else if (answering) presence.ended(trouble ? 'failed' : 'complete');
			answering = !!doing;
		});
	});

	let text = $state('');
	let field = $state<HTMLElement | null>(null);
	function send(words = text) {
		if (!words.trim() || now) return;
		void desk.ask(room.id, words.trim()).then((did) => !did && !text && (text = words));
		text = '';
	}
	/** Con Intro o con el botón, que envía el formulario: mandar lo escrito o, si está en ello, pararlo. */
	const enter = () => (now ? void desk.hush(room.id) : send());

	const optionsOf = $derived<Option[][]>([
		[{ value: 'ajustes', label: `Ajustes de ${title}`, icon: Settings }],
		room.said.length ? [{ value: 'quitar', label: 'Vaciar chat', icon: Trash, danger: true }] : []
	]);
	function onact(value: string) {
		if (value === 'ajustes') void goto(`/bots?bot=${room.id}`);
		if (value === 'quitar') void desk.leave(room.id).then(() => shell.tell('Chat vaciado. botzcore lo guarda 30 días en su papelera'), (error: Error) => shell.tell(error.message));
	}
	const lineOptions = $derived<Option[][]>([[{ value: 'copiar', label: 'Copiar', icon: Copy }], bot?.here ? [{ value: 'regla', label: `Guardar como regla de ${title}`, icon: ScrollText }] : []]);
	/** El mensaje sobre el que se abre el menú; sobre el fondo, ninguno: sale el del chat. */
	let over = $state<Line>();
	const point = (event: Event) => {
		const id = (event.target as Element).closest<HTMLElement>('[data-said]')?.dataset.said;
		over = id ? room.said.find((one) => one.id === id) : undefined;
	};
	function online(value: string, one: Line) {
		if (value === 'copiar') void copy(one.text);
		else void desk.teach(room.id, simple(one.text)).then(() => shell.tell(`Ya es regla de ${title}`), (error: Error) => shell.tell(error.message));
	}
</script>

{#snippet face(id: string, size: number)}<Face who={id} {size} />{/snippet}

<section class="talking" aria-label="Conversación con {title}">
	<header>
		<a {@attach phone ? lens : undefined} class={['back', phone ? 'round' : 'tool']} href={at(phone ? '/equipo' : '/equipo?con=')} aria-label="Volver al equipo" onclick={(event) => shell.back(event)}><ChevronLeft size={phone ? 24 : 18} strokeWidth={1.75} /></a>
		<button type="button" {@attach phone ? lens : undefined} class={['person', { glass: phone }]} title={`Ajustes de ${title}`} onclick={() => onact('ajustes')}>
			<Face who={room.id} size={phone ? 36 : 40} />
			<span>
				<strong class="cut">{title}</strong>
				<span class="quiet cut">{now ? `${now.words}…` : bot?.does}</span>
			</span>
		</button>
		<div class={['tools', { glass: phone }]} {@attach phone ? lens : undefined}>
		<Options label="Opciones del chat" groups={optionsOf} {onact}>
			{#snippet trigger()}<EllipsisVertical size={17} strokeWidth={1.75} />{/snippet}
		</Options>
		</div>
	</header>

	<div class="wall">
		<Options label={over ? 'Opciones del mensaje' : 'Opciones del chat'} groups={over ? lineOptions : optionsOf} onact={(value) => (over ? online(value, over) : onact(value))}>
			{#snippet area(props)}
		<div {...props} class="thread" bind:this={thread} oncontextmenucapture={point} onpointerdowncapture={point}>
			<div class="lines" role="log" aria-label="Mensajes">
				{#if shown < room.said.length}{#key shown}<div {@attach near(() => void earlier())}></div>{/key}{/if}
				{#each days as { day, runs } (day)}
					<p class="day">{day}</p>
					{#each runs as run (run[0].id)}
						<div class="run">
							{#each run as one, nth (one.id)}
								<div class={['line', { ours: one.by === 'yo' }]}>
									<div class={['bubble', { tail: !nth }]} data-said={one.id}>
										{#if one.auto}<p class="auto"><Workflow size={13} strokeWidth={2} />Automatización</p>{/if}
										{#if one.about}<About about={one.about} />{/if}
										<div class="words" class:rich={one.by !== 'yo'}>{#if one.by === 'yo'}{one.text}{:else}<Markdown text={one.text} />{/if}<span class="meta figures"><time datetime={new Date(one.at).toISOString()}>{hour(one.at)}</time></span></div>
										{#each one.pointed ?? [] as file, index (index)}<Shot bot={room.id} spoken={one.id} nth={index} {file} />{/each}
										{#each one.offers ?? [] as id (id)}
											{@const offer = desk.data.proposals.find((it) => it.id === id)}
											{#if offer}<div class="offered"><Proposal proposal={offer} inside bare /></div>{/if}
										{/each}
										<div class="acts">
											<button type="button" class="tool" aria-haspopup="menu" aria-label="Opciones del mensaje" title="Opciones del mensaje" onclick={menuHere}><EllipsisVertical size={15} strokeWidth={2} /></button>
										</div>
									</div>
								</div>
							{/each}
						</div>
					{/each}
				{:else}
					<p class="day none">Pregúntale o pídele algo a {title}. Ya sabe cómo va tu canal.</p>
				{/each}
				{#if writing}<div class="run"><div class="line"><div class="bubble tail"><div class="words rich"><Markdown text={writing} growing /></div></div></div></div>
				{:else if now}<p class="day typing" role="status"><Face who={room.id} size={20} live />{now.words}…</p>{/if}
				{#if trouble && !now}<Notice tone="warn">{trouble}{#snippet actions()}<Button size="small" label="Abrir en botzcore" onclick={() => given.go('/')} />{/snippet}</Notice>{/if}
				{#if asks.length && !now && !trouble}<div class="quick">{#each asks as one (one)}<button type="button" class="chip" onclick={() => send(one)}>{one}</button>{/each}</div>{/if}
			</div>
		</div>
			{/snippet}
		</Options>
		<form onsubmit={(event) => (event.preventDefault(), enter())}>
			<!-- El pie y su clase son lo que busca la pintura de los bots (toss/splashes.ts) para seguir las esquinas del campo. -->
			<footer>
			<Buddies {room} {presence} />
			<div class="chat-entry">
			<Input {presence} bind:text bind:field busy={!!now} longest={20000} faces={(id) => desk.bot(id)} {face} onsend={enter} unable={bot?.here ? undefined : 'Este bot ya no está en botzcore.'} placeholder={`Escríbele a ${title}…`} />
			</div>
			</footer>
		</form>
	</div>
</section>

<style>
	.tools {
		display: flex;
		gap: 0.375rem;
	}
	form {
		position: relative;
	}
	.auto {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
		opacity: 0.75;
	}
	.rich {
		white-space: normal;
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
</style>
