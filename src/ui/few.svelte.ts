import { tick } from 'svelte';

/**
 * Una lista larga, que se pinta por tandas: lo que se ve y poco más, y lo siguiente al acercarse a ello (ui/More.svelte). Así un canal de
 * años abre igual de rápido que uno nuevo.
 */
export class Few<T> {
	#all: () => readonly T[];
	#step: number;
	#shown = $state(0);
	/** Mientras se añade una tanda: entra de golpe, sin la animación de lo que acaba de llegar. */
	growing = false;
	readonly list = $derived.by(() => this.#all().slice(0, this.#shown));
	/** Cuántas se ven, si faltan; y si ya están todas, nada. */
	readonly more = $derived.by(() => (this.#shown < this.#all().length ? this.#shown : 0));

	constructor(all: () => readonly T[], step = 24) {
		this.#all = all;
		this.#step = this.#shown = step;
	}
	grow = () => {
		this.growing = true;
		this.#shown += this.#step;
		void tick().then(() => (this.growing = false));
	};
}
