<script lang="ts">
	import { urlOf } from '../desk/files';
	import { inks, type Cover } from '../desk/types';
	import { setting } from './letters';
	import Motif from './Motif.svelte';

	// La portada de una pieza: un afiche. Cada renglón se estira o se aprieta hasta llenar el ancho, como con letra de madera, y debajo
	// va su dibujo. Es igual en todas las temáticas, porque es del contenido y no de la app.
	let { cover, tall = false, stamp }: { cover: Cover; /** Alta, como se ve en el teléfono. */ tall?: boolean; /** Un sello encima: «Programado». */ stamp?: string } = $props();
	const [width, side] = [360, 22];
	const height = $derived(tall ? 640 : 450);
	const [ground, letter, second] = $derived(inks[cover.ink] ?? inks.maiz);
	const photo = $derived(urlOf(cover.photo));
	let lost = $state<string>();
	/** La miniatura con que salió va sola. Mientras no se tenga, o si la red la quitó, se ve el afiche. */
	const real = $derived(!!cover.real && !!photo && lost !== photo);
	/** Lo que mide la miniatura: una horizontal, recortada a lo alto, no se entiende. Va entera, con ella misma de fondo. */
	let shape = $state<{ of: string; wide: boolean }>();
	$effect(() => {
		if (!real || !photo || shape?.of === photo) return;
		const of = photo;
		const one = new Image();
		one.onload = () => (shape = { of, wide: one.naturalWidth > one.naturalHeight });
		one.src = of;
		return () => (one.onload = null);
	});
	const wide = $derived(real && shape?.of === photo && !!shape?.wide);
	const pictured = $derived(real || (!!cover.photo && !cover.real));
	const drawn = $derived(cover.motif !== 'nada' && !pictured);
	const pattern = $derived(cover.motif === 'bandas' || cover.motif === 'puntos');
	/** Con el dibujo enorme o debajo de la letra, si hay dibujo; las tramas van siempre igual. */
	const pose = $derived(drawn && !pattern ? cover.pose : undefined);
	const room = $derived(height * (drawn ? (pose === 'cerca' ? (tall ? 0.42 : 0.44) : tall ? 0.52 : 0.56) : 0.86) - side);
	const lines = $derived(real ? [] : setting(cover.words, width - side * 2, room));
	const tallness = $derived(lines.at(-1)?.base ?? 0);
	/** Con foto, la letra va abajo, sobre una franja de su tinta. */
	const top = $derived(pictured || pose === 'abajo' ? height - side - tallness : side);
	const art = $derived(pose === 'cerca' ? width * (tall ? 1.35 : 1.1) : Math.min(300, (height - side - tallness) * (pose ? 0.86 : 0.98)));
	const place = $derived(
		pattern ? `translate(0 ${top + tallness + 22}) scale(${width / 200})`
		: pose === 'cerca' ? `translate(${width * 0.14} ${side + tallness + 26}) scale(${art / 200})`
		: pose === 'abajo' ? `translate(${(width - art) / 2} ${Math.max(18, (top - art) / 2)}) scale(${art / 200})`
		: `translate(${width - art * 0.94} ${height - art * 0.96}) scale(${art / 200})`
	);
</script>

<svg class="cover" viewBox="0 0 {width} {height}" role="img" aria-label="Portada: {cover.words.replace(/\n/g, ' ')}" style:--ground={ground} style:--letter={letter} style:--second={second}>
	<rect {width} {height} fill={ground} />
	{#if pictured}
		{#if photo}<image href={photo} {width} {height} preserveAspectRatio="xMidYMid slice" onerror={() => (lost = photo)} />{#if wide}<rect {width} {height} fill="#000" opacity="0.62" /><image href={photo} {width} {height} preserveAspectRatio="xMidYMid meet" />{/if}{/if}
		{#if lines.length}<rect y={top - side} {width} height={height - top + side} fill={ground} />{/if}
	{:else if drawn}
		<g transform={place}><Motif name={cover.motif} /></g>
	{/if}
	{#each lines as line, at (at)}
		<text x={side} y={top + line.base} fill={letter} font-size={line.size} textLength={line.fit ? width - side * 2 : undefined} lengthAdjust="spacingAndGlyphs" style:font-variation-settings="'wdth' {line.stretch}, 'wght' 850">{line.text}</text>
	{/each}
	{#if stamp}
		<g class="stamp" transform="translate({width / 2} {height * 0.68}) rotate(-12)">
			<g>
				<rect x="-150" y="-38" width="300" height="76" rx="6" />
				<text text-anchor="middle" y="17" textLength="262" lengthAdjust="spacingAndGlyphs" font-size="48" style:font-variation-settings="'wdth' 78, 'wght' 850">{stamp.toUpperCase()}</text>
			</g>
		</g>
	{/if}
</svg>

<style>
	.cover {
		display: block;
		width: 100%;
		height: auto;
		border-radius: inherit;
	}
	text {
		font-family: 'Archivo Variable', 'Arial Narrow', Impact, sans-serif;
		font-weight: 850;
		user-select: none;
	}
	.stamp {
		& rect {
			fill: #fff8ea;
			stroke: #c22a12;
			stroke-width: 6;
		}
		& text {
			fill: #c22a12;
		}
		& > g {
			animation: stamped 260ms cubic-bezier(0.2, 0, 0.1, 1) both;
		}
	}
	@keyframes stamped {
		from {
			opacity: 0;
			transform: scale(1.7);
		}
		60% {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stamp > g {
			animation: none;
		}
	}
</style>
