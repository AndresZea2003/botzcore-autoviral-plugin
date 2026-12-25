<script lang="ts">
	import type { Net } from '../desk/types';
	import { facebook, instagram, threads, tiktok, x, youtube } from './marks';

	// En qué red sale algo: su marca, para reconocerla de un vistazo.
	let { net, size = 20 }: { net: Net; size?: number } = $props();
	const black = 'light-dark(#000, #f4f4f4)';
	const marks: Record<Net, { path: string; ground: string; ink?: string; part?: number }> = {
		TikTok: { path: tiktok, ground: black, ink: 'light-dark(#fff, #000)', part: 0.56 },
		Instagram: { path: instagram, ground: '#d62976' },
		YouTube: { path: youtube, ground: '#f00' },
		// El círculo es parte de su marca: ocupa todo, y la «f» deja ver el blanco de detrás.
		Facebook: { path: facebook, ground: 'radial-gradient(#fff 64%, transparent 66%)', ink: '#0866ff', part: 1 },
		Threads: { path: threads, ground: black, ink: 'light-dark(#fff, #000)' },
		X: { path: x, ground: black, ink: 'light-dark(#fff, #000)', part: 0.52 }
	};
	const mark = $derived(marks[net]);
</script>

<span role="img" aria-label={net} title={net} style:--size="{size}px" style:background={mark.ground}>
	<svg viewBox="0 0 24 24" width={size * (mark.part ?? 0.6)} height={size * (mark.part ?? 0.6)} style:fill={mark.ink ?? '#fff'} aria-hidden="true"><path d={mark.path} /></svg>
</span>

<style>
	span {
		display: grid;
		flex: none;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
	}
</style>
