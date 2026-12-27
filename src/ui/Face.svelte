<script lang="ts">
	import { Avatar, Me, seedOf } from '@botzcore/ui';
	import { desk } from '../desk/desk.svelte';
	import { urlOf } from '../desk/files';

	// La cara de quien lleva o hizo algo: la de un bot, la de la persona o la inicial de quien escribe.
	let { who, name = '', size = 24, still = true, live = false }: { who: string; name?: string; size?: number; still?: boolean; /** Si se le ve lo que está haciendo: solo donde importa, que moverlos a todos cuesta. */ live?: boolean } = $props();
	const bot = $derived(desk.bot(who));
	const photo = $derived(who === 'canal' ? urlOf(desk.data.face?.photo) : undefined);
	const now = $derived(live && bot ? desk.showing(bot.id) : undefined);
	/** Cada uno, de un color suyo que sale de su nombre: se le reconoce en la lista antes de leerlo. */
	const hue = $derived([...name].reduce((sum, one) => (sum * 31 + one.codePointAt(0)!) % 360, 7));
</script>

{#if bot}
	<span class="face" title={now ? `${bot.name}: ${now.words}` : bot.name}><Avatar avatar={bot.look} seed={seedOf(bot.id)} {size} mood={now?.mood ?? 'idle'} still={still && !now} quiet /></span>
{:else if who === 'yo'}
	<span class="face" title="Tú"><Me email="tú" {size} /></span>
{:else if photo}
	<img class="photo" src={photo} alt="" width={size} height={size} />
{:else}
	<span class="initial" style:--size="{size}px" style:--hue={hue} aria-hidden="true">{name[0]?.toUpperCase()}</span>
{/if}

<style>
	.photo {
		display: block;
		border-radius: 50%;
		object-fit: cover;
	}
	.face {
		display: grid;
		flex: none;
		place-items: center;
	}
	.initial {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		background-color: light-dark(oklch(0.89 0.06 var(--hue)), oklch(0.37 0.065 var(--hue)));
		color: light-dark(oklch(0.4 0.1 var(--hue)), oklch(0.88 0.08 var(--hue)));
		font-size: calc(var(--size) * 0.4);
		font-weight: 600;
		line-height: 1;
		user-select: none;
	}
</style>
