<script lang="ts">
	import type { Snippet } from 'svelte';

	// Para unos `Segments` que no están ya en un formulario. Son botones de opción, y Chrome apunta los sueltos en la página entera: como
	// botzcore la mueve de sitio a cada paso, no los borra al quitarlos, y con ellos se quedaba cada pantalla que se dejaba atrás. En un
	// formulario se apuntan en él, y se van con él.
	let { children }: { children: Snippet } = $props();
</script>

<form onsubmit={(event) => event.preventDefault()}>{@render children()}</form>

<style>
	form {
		display: contents;
	}
</style>
