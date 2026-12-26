<script lang="ts">
	import { ago, Blank, Button, Segments, Select } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import X from '@lucide/svelte/icons/x';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import Users from '@lucide/svelte/icons/users';
	import Phone from '@lucide/svelte/icons/phone';
	import Plus from '@lucide/svelte/icons/plus';
	import Lone from '../ui/Lone.svelte';
	import { desk } from '../desk/desk.svelte';
	import { clock } from '../desk/said';
	import { at, goto, page } from '../shell/route.svelte';
	import { call } from '../ui/call.svelte';
	import Drive from '../ui/Drive.svelte';
	import Face from '../ui/Face.svelte';
	import Faces from '../ui/Faces.svelte';
	import InkRim from '../ui/InkRim.svelte';
	import Group from '../ui/Group.svelte';
	import Options from '../ui/Options.svelte';
	import RoomView from '../ui/Room.svelte';
	import { shell } from '../ui/shell.svelte';
	import { slide } from '../ui/slide';
	import { lineOf, titleOf } from '../ui/rooms';

	// El equipo: los bots del canal, para hablar con cada uno o llamarlo, y los grupos en que varios resuelven algo juntos. Aparte de
	// lo que escribe la gente, para que nada de esto se publique por error.
	let width = $state(0);
	const both = $derived(width >= 704);
	const con = $derived(page.url.searchParams.get('con'));
	const chosen = $derived(desk.rooms.find((one) => one.id === con));
	const open = $derived(chosen ?? (both && con === null ? desk.rooms[0] : undefined));
	/** El bot cuya pantalla se ve al lado del chat: uno de los que están en él. Donde no caben los dos, solo la pantalla. */
	const seen = $derived(desk.bots.find((one) => one.id === page.url.searchParams.get('ver') && open?.bots.includes(one.id)));
	/** Mientras se va, lo de antes: a lo que se desliza hacia fuera aún le preguntan por ello. */
	let [wasOpen, wasSeen]: [typeof open, typeof seen] = [undefined, undefined];
	const kept = $derived((wasOpen = open ?? wasOpen));
	const screen = $derived((wasSeen = seen ?? wasSeen));
	const beside = $derived(width >= 760);
	/** La pantalla se expande desde la derecha mientras la lista se va por la izquierda; donde no caben los dos, se desliza sobre el chat. */
	const expand = (_: Element) => ({
		...eased(420),
		css: beside ? (t: number) => `width: calc(${t} * (100% - var(--chat)))` : (_: number, u: number) => `transform: translateX(${u * 100}%)`
	});
	const see = (id?: string) => goto(`/equipo?con=${open?.id}${id ? `&ver=${id}` : ''}`);

	let editing = $state(false);

	let view = $state<'chats' | 'llamadas'>('chats');
	const calls = $derived(desk.rooms.flatMap((room) => room.said.filter((one) => one.call).map((one) => ({ room, one }))).sort((a, b) => b.one.at - a.one.at).slice(0, 30));
	function ring(id: string) {
		void goto(`/equipo?con=${id}`);
		void call.start(id);
	}
</script>

<div class="inbox" bind:clientWidth={width}>
	{#if !desk.bots.length}
		<div class="nothing">
			<Blank title="Aún no hay equipo">
				Crea un bot, o suma uno de los que ya tienes en botzcore, y habla con él aquí.
				{#snippet actions()}<Button look="primary" icon={Plus} label="Sumar un bot" onclick={() => (shell.making = 'bot')} />{/snippet}
			</Blank>
		</div>
	{:else}
		<div class="sheet window">
			<div class={['list', { away: !both && open && !shell.phone.current, folded: seen && beside }]} inert={!!seen || (!both && !!open)}>
				<header class="team">
					<h1 class="page-title">Equipo</h1>
					<span class="by-top"><Options label="Añadir al equipo" groups={[[{ value: 'bot', label: 'Sumar un bot', icon: Team }, { value: 'grupo', label: 'Nuevo grupo', icon: Users }]]} onact={(what) => (shell.making = what as 'bot' | 'grupo')}>{#snippet trigger()}<Plus size={18} strokeWidth={1.75} />{/snippet}</Options></span>
				</header>
				<div class="views"><Lone><Segments size="small" bind:value={view} options={[{ value: 'chats', label: 'Chats' }, { value: 'llamadas', label: 'Llamadas' }]} label="Qué se ve" /></Lone></div>
				{#if view === 'llamadas'}
					<ul>
						{#each calls as { room, one } (one.id)}
							<li class="was">
								<a href={at(`/equipo?con=${room.id}`)} class={{ current: open?.id === room.id }}>
									<Faces {room} size={48} />
									<span class="what"><span class="top"><span class="name cut">{titleOf(room)}</span></span><span class="under"><span class="last cut">Duró {clock(one.call!)}. {ago(one.at, Date.now())}</span></span></span>
								</a>
								<button type="button" class="tool" aria-label="Llamar a {titleOf(room)}" title="Llamar" onclick={() => ring(room.id)}><Phone size={18} strokeWidth={1.75} /></button>
							</li>
						{/each}
						<li class="whom quiet">{calls.length ? 'Llamar a' : 'Aún no has llamado a nadie. Elige con quién hablar.'}</li>
						{#each desk.rooms as room (room.id)}
							<li class="was">
								<a href={at(`/equipo?con=${room.id}`)}><Faces {room} size={40} /><span class="what"><span class="top"><span class="name cut">{titleOf(room)}</span></span><span class="under"><span class="last cut">{room.name ? new Intl.ListFormat('es').format(room.bots.map(desk.nameOf)) : desk.bot(room.id)?.does}</span></span></span></a>
								<button type="button" class="tool" aria-label="Llamar a {titleOf(room)}" title="Llamar" onclick={() => ring(room.id)}><Phone size={18} strokeWidth={1.75} /></button>
							</li>
						{/each}
					</ul>
				{:else}
				<ul>
					{#each desk.rooms as room (room.id)}
						{@const last = room.said.at(-1)}
						{@const now = desk.doingIn(room.id)}
						<li>
							<a href={at(`/equipo?con=${room.id}`)} class={{ current: open?.id === room.id, unread: room.unread }} aria-current={open?.id === room.id ? 'true' : undefined}>
								<Faces {room} size={48} />
								<span class="what">
									<span class="top"><span class="name cut">{titleOf(room)}</span>{#if last}<time datetime={new Date(last.at).toISOString()}>{ago(last.at, Date.now()).replace('hace ', '')}</time>{/if}</span>
									<span class="under">
										<span class="last cut">{now ? `${room.name ? `${desk.nameOf(now.bot)}: ` : ''}${now.words}…` : last ? `${(room.name || last.by === 'yo') && !last.call ? `${desk.nameOf(last.by)}: ` : ''}${lineOf(last)}` : desk.bot(room.id)?.does || 'Sin mensajes'}</span>
										{#if room.unread}<span class="many figures" title="Sin leer">{room.unread}</span>{/if}
									</span>
								</span>
							</a>
							{#if now}<InkRim {now} />{/if}
						</li>
					{/each}
				</ul>
				{/if}
			</div>
			{#if open}
				<div class={['open', { narrow: seen && beside }]} inert={!!seen && !beside} transition:slide={shell.phone.current}>{#key kept!.id}<RoomView room={kept!} watching={!!seen} onedit={() => (editing = true)} />{/key}</div>
				{#if seen}
					<div class={['seen', { over: !beside }]} transition:expand><div class="whole">
						<header>
							{#if !beside}<Button size="small" icon={ChevronLeft} label="Chat" onclick={() => see()} />{/if}
							<Face who={screen!.id} size={28} live />
							{#if kept!.bots.length > 1}
								<Select value={screen!.id} options={desk.bots.filter((one) => kept!.bots.includes(one.id)).map((one) => ({ value: one.id, label: `Pantalla de ${one.name}` }))} label="Qué pantalla se ve" onchange={see} />
							{:else}<h2 class="part-title cut">Pantalla de {screen!.name}</h2>{/if}
							<span class="gap"></span>
							{#if beside}<button type="button" class="tool" aria-label="Cerrar la pantalla" title="Cerrar la pantalla" onclick={() => see()}><X size={17} strokeWidth={1.75} /></button>{/if}
						</header>
						{#key screen!.id}<Drive bot={screen!} room={kept!.id} />{/key}
					</div></div>
				{/if}
			{:else if both}
				<div class="open nothing"><Blank title="Elige con quién hablar">O junta a varios bots en un grupo.</Blank></div>
			{/if}
		</div>
	{/if}
</div>

<Group bind:open={() => shell.making === 'grupo', (to) => (shell.making = to ? 'grupo' : undefined)} />
{#if open?.name}<Group bind:open={editing} room={open} />{/if}

<style>
	.views {
		padding: 0 0.875rem 0.625rem;
	}
	.was {
		display: flex;
		align-items: center;

		& > a {
			flex: 1;
			min-width: 0;
		}
		& > .tool {
			flex: none;
			width: 2.5rem;
			height: 2.5rem;
			margin-right: 0.625rem;
		}
	}
	.whom {
		padding: 0.875rem 1rem 0.375rem;
		font-size: 0.8125rem;
	}
	:global(.inbox .list) .team {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	/* El chat, estrecho a la izquierda, y la pantalla con todo lo demás. */
	.window {
		--chat: clamp(20rem, 34%, 27rem);
		position: relative;
	}
	:global(.inbox) .open.narrow {
		container-type: inline-size;
	}
	/* La lista se va entera por la izquierda, sin encogerse, y a la vez que llega la pantalla. */
	:global(.inbox) .list {
		transition:
			margin 420ms cubic-bezier(0.33, 1, 0.68, 1),
			visibility 420ms;

		&.folded {
			margin-left: calc(-1 * clamp(18rem, 36%, 24rem));
			visibility: hidden;
		}
	}
	/* Lo de dentro tiene desde el principio su ancho de llegada: se descubre, y no se recoloca a cada paso. */
	.seen {
		flex: none;
		width: calc(100% - var(--chat));
		overflow: hidden;

		&.over {
			position: absolute;
			inset: 0;
			z-index: 2;
			width: 100%;
			/* La superficie deja ver lo de detrás, y aquí detrás está el chat: debajo de ella va la página, que no. */
			background: linear-gradient(var(--surface), var(--surface)) var(--color-page);
		}
	}
	.whole {
		display: flex;
		flex-direction: column;
		width: calc(100cqi - clamp(20rem, 34cqi, 27rem));
		height: 100%;
		border-left: 1px solid var(--color-line);

		.over & {
			width: 100%;
			border-left: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.inbox) .list {
			transition: none;
		}
	}
	.whole > header {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.5rem;
		height: 3.75rem;
		padding-inline: 0.875rem 0.625rem;
	}
	@media (width < 48rem) {
		.whole > header {
			height: calc(var(--under, 0px) + 3.75rem);
			padding-top: var(--under, 0px);
		}
	}
	.gap {
		flex: 1;
	}
</style>
