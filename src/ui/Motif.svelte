<script lang="ts">
	import type { Motif } from '../desk/types';

	// El dibujo de una portada: formas planas, en las tintas del afiche, en una caja de 200 por 200.
	let { name }: { name: Motif } = $props();
</script>

{#if name === 'huevo'}
	<path class="l" d="M100 20c44-8 82 24 84 68 2 30-14 42-22 62-10 26-40 40-68 32-22-6-30-22-50-32C14 135 8 98 24 68 38 42 66 26 100 20z" />
	<circle class="s" cx="104" cy="98" r="42" /><path class="g" d="M80 90a26 26 0 0 1 20-18" fill="none" stroke-width="8" stroke-linecap="round" />
{:else if name === 'olla'}
	<rect class="s" x="22" y="78" width="156" height="104" rx="14" /><rect class="l" x="12" y="62" width="176" height="20" rx="8" /><rect class="l" x="84" y="42" width="32" height="20" rx="8" /><rect class="l" x="0" y="100" width="22" height="16" rx="6" /><rect class="l" x="178" y="100" width="22" height="16" rx="6" />
	<path class="o" d="M66 30c-10-12 10-18 0-30M100 26c-10-12 10-18 0-30M134 30c-10-12 10-18 0-30" />
{:else if name === 'platano'}
	<path class="s" d="M36 22c4 78 44 130 140 136 14 1 16 18 2 24C84 204 8 146 14 28z" /><path class="l" d="M12 30 10 6l26-2 2 22zM170 156l22-6 6 24-20 10z" /><path class="o" d="M34 62c12 58 54 96 118 108" />
{:else if name === 'limon'}
	<circle class="s" cx="100" cy="100" r="92" /><circle class="l" cx="100" cy="100" r="76" />
	{#each [0, 60, 120, 180, 240, 300] as turn (turn)}<path class="s" transform="rotate({turn} 100 100)" d="M100 92 76 46a52 52 0 0 1 48 0z" />{/each}
{:else if name === 'taza'}
	<path class="s" d="M22 58h126v66a50 50 0 0 1-50 50H72a50 50 0 0 1-50-50z" /><path class="o s-line" d="M148 76h14a22 22 0 0 1 0 46h-16" /><rect class="l" x="8" y="178" width="154" height="14" rx="7" /><path class="o" d="M62 42c-10-12 10-18 0-32M100 42c-10-12 10-18 0-32" />
{:else if name === 'reloj'}
	<rect class="l" x="84" y="0" width="32" height="22" rx="5" /><circle class="s" cx="100" cy="108" r="86" /><circle class="l" cx="100" cy="108" r="66" /><path class="g" d="M100 66v42l30 20" fill="none" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
{:else if name === 'bombillo'}
	<path class="s" d="M100 6a68 68 0 0 1 40 123c-8 6-10 12-10 21H70c0-9-2-15-10-21A68 68 0 0 1 100 6z" /><rect class="l" x="70" y="158" width="60" height="14" rx="6" /><rect class="l" x="78" y="178" width="44" height="14" rx="6" /><path class="g" d="M78 78l22 20 22-20M100 98v44" fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
{:else if name === 'bici'}
	<g class="ring"><circle cx="46" cy="132" r="38" /><circle cx="154" cy="132" r="38" /></g><path class="o" d="M46 132 76 74h58l20 58M76 74l28 58 30-58M46 132h58M66 58h26M128 52h22" />
{:else if name === 'mapa'}
	<path class="s" d="M0 200 62 74l36 58 30-44 72 112z" /><path class="l" d="m62 74 24 38-20 12-16-10-14 13zM128 88l22 34-18 8-14-8-10-5z" /><circle class="l" cx="148" cy="36" r="20" />
{:else if name === 'sol'}
	<circle class="s" cx="104" cy="104" r="88" /><path class="g" d="M68 92v14M124 92v14M66 130c18 22 42 22 60 0" fill="none" stroke-width="11" stroke-linecap="round" />
{:else if name === 'bandas'}
	<path class="s" d="M0 14h200v26H0zM0 92h200v26H0z" /><path class="l" d="M0 53h200v26H0z" />
{:else if name === 'puntos'}
	{#each [0, 1, 2, 3, 4] as row (row)}{#each [0, 1, 2, 3, 4, 5] as col (col)}<circle class={(row + col) % 3 ? 's' : 'l'} cx={(col + (row % 2) / 2) * 40} cy={16 + row * 32} r={13} />{/each}{/each}
{/if}

<style>
	.s {
		fill: var(--second);
	}
	.l {
		fill: var(--letter);
	}
	.g {
		stroke: var(--ground);
	}
	.o {
		fill: none;
		stroke: var(--letter);
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 11;
	}
	.s-line {
		stroke: var(--second);
		stroke-width: 15;
	}
	.ring circle {
		fill: none;
		stroke: var(--second);
		stroke-width: 13;
	}
</style>
