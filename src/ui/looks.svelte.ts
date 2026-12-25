// Las temáticas: cada una es un aspecto entero (colores, letra, esquinas, fondo), en claro y en oscuro. La que se lleva va en la caja de
// Autoviral (`data-look`), que es por lo que se guían los estilos (css/layout.css, pantalla.css y afiche.css). Una nueva es una hoja de
// estilos y una línea aquí. Es un gusto de cada aparato, así que se guarda en el navegador.

export type Look = 'pantalla' | 'botzcore' | 'afiche';
/** `shown` son sus colores, para enseñarla en pequeño lleve la página la que lleve. */
export const looks: { value: Look; label: string; said: string; shown: Record<'page' | 'bar' | 'side' | 'card' | 'ours' | 'line' | 'accent', string> }[] = [
	{
		value: 'pantalla',
		label: 'Pantalla',
		said: 'Como las apps de video: fondo liso, marco granate y el color en las portadas.',
		shown: { page: 'light-dark(#ffffff, #0f0f0f)', bar: '#3d0a18', side: '#3d0a18', card: 'light-dark(#ececec, #2a2a2a)', ours: 'light-dark(#ffdfe5, #57202c)', line: '#d9adb7', accent: '#e8103a' }
	},
	{
		value: 'botzcore',
		label: 'botzcore',
		said: 'Papel gris y discreto, como el resto de botzcore.',
		shown: { page: 'light-dark(#e4e4e6, #2b2b2f)', bar: 'light-dark(#ffffff, #232327)', side: 'light-dark(#ffffff, #232327)', card: 'light-dark(#ffffff, #3a3a40)', ours: 'light-dark(#d8f0e2, #1d4737)', line: 'light-dark(#c9c9ce, #55555c)', accent: 'light-dark(#1f1f23, #e7e7ea)' }
	},
	{
		value: 'afiche',
		label: 'Afiche',
		said: 'Carteles de imprenta: tinta plana, letra de madera y papel de color.',
		shown: { page: 'light-dark(#ededeb, #121212)', bar: 'light-dark(#ffd21f, #1a1a1a)', side: 'light-dark(#ffd21f, #1a1a1a)', card: 'light-dark(#ffffff, #2b2b2c)', ours: 'light-dark(#ffd3dc, #5b3b44)', line: 'light-dark(#6b5a12, #55534f)', accent: 'light-dark(#141311, #ffc91f)' }
	}
];

const kept = { look: 'autoviral:tematica', wall: 'autoviral:fondo', glass: 'autoviral:cristal' };
const keep = (key: string, value: string) => {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Sin sitio donde guardarlo, dura lo que dure la página.
	}
};

const had = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};

class Looks {
	#worn = $state<Look>(looks.find((one) => one.value === had(kept.look))?.value ?? 'pantalla');
	/** Si detrás de los chats hay dibujitos, o el fondo es liso. */
	#drawn = $state(had(kept.wall) !== 'liso');
	/** Si lo que flota en el teléfono es de cristal, o sólido. */
	#clear = $state(had(kept.glass) !== 'solido');
	/** Las cajas que lo llevan: la de la página y la del recuadro. */
	#hosts = new Set<HTMLElement>();

	wear(host: HTMLElement) {
		this.#hosts.add(host);
		this.#dress();
	}
	#dress() {
		for (const { dataset } of this.#hosts) {
			dataset.look = this.#worn;
			dataset.wall = this.#drawn ? 'dibujos' : 'liso';
			dataset.glass = this.#clear ? 'liquido' : 'solido';
		}
	}
	unwear = (host: HTMLElement) => this.#hosts.delete(host);
	get worn() {
		return this.#worn;
	}
	set worn(look: Look) {
		this.#worn = look;
		this.#dress();
		keep(kept.look, look);
	}
	get clear() {
		return this.#clear;
	}
	set clear(clear: boolean) {
		this.#clear = clear;
		this.#dress();
		keep(kept.glass, clear ? 'liquido' : 'solido');
	}
	get drawn() {
		return this.#drawn;
	}
	set drawn(drawn: boolean) {
		this.#drawn = drawn;
		this.#dress();
		keep(kept.wall, drawn ? 'dibujos' : 'liso');
	}
}

export const wearing = new Looks();
export const wear = (host: HTMLElement) => wearing.wear(host);
