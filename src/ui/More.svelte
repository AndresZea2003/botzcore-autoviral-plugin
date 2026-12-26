<script lang="ts">
	import type { Few } from './few.svelte';
	import { near } from './near';

	// El final de lo que se ve de una lista larga: al acercarse, la siguiente tanda.
	let { of }: { of: Few<never> | Few<any> } = $props();
</script>

{#if of.more}{#key of.more}<div aria-hidden="true" {@attach near(of.grow)}></div>{/key}{/if}
