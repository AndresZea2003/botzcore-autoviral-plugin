import { goto, page, route } from '../shell/route.svelte';
import { MediaQuery } from 'svelte/reactivity';
import { desk } from '../desk/desk.svelte';
import type { About, Area, Craft, Stage } from '../desk/types';

// Lo que rodea a las pantallas: el lateral, la ficha abierta (va en la dirección, así que atrás y adelante la siguen),
// el buscador, los formularios y lo que se avisa.

const kept = 'autoviral:lateral';

class Shell {
	/** Si el lateral cabe al lado de la pantalla, o va por encima. */
	readonly roomy = new MediaQuery('(width >= 64rem)', true);
	/** Si es un teléfono: la navegación va abajo y todo ocupa la pantalla (css/phone.css, que corta en el mismo sitio). */
	readonly phone = new MediaQuery('(width < 48rem)', false);
	/** En el teléfono, si lo abierto ocupa la pantalla entera, sin la barra de abajo: un chat o el estudio. */
	get deep() {
		const { pathname, searchParams } = page.url;
		return (pathname === '/estudio' && !!searchParams.get('pieza')) || (['/comentarios', '/equipo'].includes(pathname) && !!searchParams.get('con'));
	}
	/** Volver por un enlace a donde se estaba: si es de donde se vino, atrás de verdad, para que el botón del teléfono no lo reabra. */
	back(event: MouseEvent) {
		const to = new URL((event.currentTarget as HTMLAnchorElement).href);
		if (!route.before || new URL(route.at(route.before.pathname + route.before.search), location.href).href !== to.href) return;
		event.preventDefault();
		history.back();
	}
	#dock = $state(localStorage.getItem(kept) !== 'cerrado');
	#over = $state(false);
	get dock() {
		return this.roomy.current ? this.#dock : this.#over;
	}
	set dock(open: boolean) {
		if (!this.roomy.current) {
			this.#over = open;
			return;
		}
		this.#dock = open;
		localStorage.setItem(kept, open ? 'abierto' : 'cerrado');
	}

	searching = $state(false);
	/** La configuración: la sección en que está abierta. */
	settings = $state<'cuenta' | 'aspecto' | 'datos' | 'app'>();

	/** Algo que se dice un momento, sin nada que deshacer: «Copiado». */
	told = $state('');
	/** A dónde lleva lo que se dice, si lleva a algo. */
	telling = $state.raw<{ href: string; label: string }>();
	#telling?: ReturnType<typeof setTimeout>;
	tell(what: string, to?: { href: string; label: string }) {
		desk.last = undefined;
		this.told = what;
		this.telling = to;
		clearTimeout(this.#telling);
		this.#telling = setTimeout(() => (this.told = ''), to ? 6000 : 2500);
	}
	/** Lo que se está creando desde el botón de crear del teléfono, y cada pieza abre lo suyo. */
	making = $state<'bot' | 'grupo'>();
	/** Un comentario que se trae de una red. */
	pasting = $state(false);
	/** Las cifras que se anotan: de qué pieza. */
	noting = $state<string>();
	/** Una pieza nueva: en qué etapa empieza. */
	piece = $state.raw<{ stage?: Stage; title?: string }>();
	/** Una idea: la que se cambia, o una nueva. */
	idea = $state.raw<{ id?: string }>();
	/** Cuándo sale una pieza: la que dice, o la que se elija, y el día de partida. */
	plan = $state.raw<{ piece?: string; day?: number }>();
	/** Una automatización: la que se cambia, o una nueva. */
	recipe = $state.raw<{ id?: string }>();
	/** El área que se le pone de entrada al bot que se está creando. */
	area?: Area;
	/** El oficio con que se empieza a crear un bot, si ya se sabe. */
	craft?: Craft;
	/** Lo que se va a comentar con el equipo. */
	consult = $state.raw<About>();

	/** La pieza publicada cuya ficha está abierta. */
	get out() {
		return page.url.searchParams.get('salida');
	}
	/** Abre la ficha de algo publicado, o la cierra. Lo que hubiera en la dirección sigue ahí detrás. */
	show(piece?: string) {
		const asked = new URLSearchParams(page.url.search);
		if (piece) asked.set('salida', piece);
		else asked.delete('salida');
		void goto(page.url.pathname + (asked.size ? `?${asked}` : ''));
	}
	/** Lleva a una pieza: al estudio, o a su ficha si ya salió. */
	open(piece: string) {
		if (desk.piece(piece)?.out) this.show(piece);
		else void goto(`/estudio?pieza=${piece}`);
	}
}

export const shell = new Shell();
