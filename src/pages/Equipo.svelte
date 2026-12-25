<script lang="ts">
	import { ago, Blank, Button } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import { desk } from '../desk/desk.svelte';
	import { at, page } from '../shell/route.svelte';
	import Face from '../ui/Face.svelte';
	import InkRim from '../ui/InkRim.svelte';
	import RoomView from '../ui/Room.svelte';
	import { lineOf, titleOf } from '../ui/rooms';
	import { shell } from '../ui/shell.svelte';
	import { slide } from '../ui/slide';

	// El equipo: los bots del canal, para hablar con cada uno. Aparte de lo que escribe la gente, para que nada de esto se publique por error.
	let width = $state(0);
	const both = $derived(width >= 704);
	const con = $derived(page.url.searchParams.get('con'));
	const chosen = $derived(desk.rooms.find((one) => one.id === con));
	const open = $derived(chosen ?? (both ? desk.rooms[0] : undefined));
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
			<div class={['list', { away: !both && open && !shell.phone.current }]} inert={!both && !!open}>
				<header class="team">
					<h1 class="page-title">Equipo</h1>
					<span class="by-top"><Button size="small" icon={Plus} label="Sumar un bot" onclick={() => (shell.making = 'bot')} /></span>
				</header>
				<ul>
					{#each desk.rooms as room (room.id)}
						{@const last = room.said.at(-1)}
						{@const now = desk.doingOf(room.id)}
						<li>
							<a href={at(`/equipo?con=${room.id}`)} class={{ current: open?.id === room.id, unread: room.unread }} aria-current={open?.id === room.id ? 'true' : undefined}>
								<Face who={room.id} size={48} />
								<span class="what">
									<span class="top"><span class="name cut">{titleOf(room)}</span>{#if last}<time datetime={new Date(last.at).toISOString()}>{ago(last.at, Date.now()).replace('hace ', '')}</time>{/if}</span>
									<span class="under">
										<span class="last cut">{now ? `${now.words}…` : last ? `${last.by === 'yo' ? 'Tú: ' : ''}${lineOf(last)}` : desk.bot(room.id)?.does || 'Sin mensajes'}</span>
										{#if room.unread}<span class="many figures" title="Sin leer">{room.unread}</span>{/if}
									</span>
								</span>
							</a>
							{#if now}<InkRim bot={room.id} mood={now.mood} />{/if}
						</li>
					{/each}
				</ul>
			</div>
			{#if open}<div class="open" transition:slide={shell.phone.current}>{#key open.id}<RoomView room={open} />{/key}</div>{/if}
		</div>
	{/if}
</div>

<style>
	header.team.team {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
</style>
