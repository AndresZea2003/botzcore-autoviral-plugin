import { goto, page, route } from '../shell/route.svelte';
import { MediaQuery, SvelteSet } from 'svelte/reactivity';
import { desk } from '../desk/desk.svelte';
import { given } from '../shell/given.svelte';
import { heart } from '../shell/heart.svelte';
import { places } from '../shell/places.svelte';
import type { About, Area, Craft, Net, Stage } from '../desk/types';

// Lo que rodea a las pantallas: el lateral, la ficha abierta (va en la dirección, así que atrás y adelante la siguen),
// el buscador, los formularios y lo que se avisa.

const kept = 'autoviral:lateral';

type Lead = { label: string; href: string } | { label: string; act: () => void };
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
	/** A dónde lleva lo que se dice, o qué hace, si algo. */
	telling = $state.raw<Lead>();
	#telling?: ReturnType<typeof setTimeout>;
	tell(what: string, to?: Lead) {
		desk.last = undefined;
		this.told = what;
		this.telling = to;
		clearTimeout(this.#telling);
		this.#telling = setTimeout(() => (this.told = ''), to ? 6000 : Math.max(2500, what.length * 70));
	}

	/** Un proyecto al que se quiso pasar y no tiene puesto Autoviral. */
	absent = $state.raw<{ id: string; name: string }>();
	/**
	 * Pasa a otro proyecto, con lo de este ya guardado: la página se hace de nuevo con lo de él. Antes de irse mira que allí se vaya a poder
	 * abrir, y si no, se queda donde estaba. Con `put`, si no está puesto, lo pone.
	 */
	async enter(id: string, put = false): Promise<void> {
		this.absent = undefined;
		if (places.entering || id === places.at) return;
		if (desk.engaged) return this.tell('Hay un bot contestando. Espera a que termine y vuelve a intentarlo.');
		const [from, name, plugin] = [places.at, places.named(id), given.kit!.plugin.id];
		places.entering = name || 'otro proyecto';
		let went = false;
		try {
			const link = put ? await heart.linkOf(plugin) : undefined;
			await desk.part();
			await places.go(id);
			went = true;
			if (await heart.placed(plugin, name, link)) {
				places.tell();
				return location.assign(route.base);
			}
			if (put) throw new Error(`No se pudo poner ${given.name} en «${name}». Ponlo desde los Ajustes de botzcore, en Plugins.`);
			this.absent = { id, name };
		} catch (wrong) {
			this.tell(wrong instanceof Error ? wrong.message : 'No se pudo cambiar de proyecto. Inténtalo otra vez.');
		}
		// Se queda aquí: el navegador vuelve a este proyecto antes de seguir escribiendo en él.
		if (went) {
			const back = await places.go(from).catch(() => places.go(from)).then(() => true, () => false);
			if (!back) return location.reload();
			heart.again();
		}
		desk.stay();
		places.entering = '';
	}
	/** Crea un proyecto y pasa a él. */
	async found(name: string): Promise<void> {
		if (desk.engaged) throw new Error('Hay un bot contestando. Espera a que termine y vuelve a intentarlo.');
		const id = await places.found(name);
		void this.enter(id, true);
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
	/** Una tarea a una hora: la que se cambia, o una nueva, con quién la hace. */
	job = $state.raw<{ id?: string; bot?: string }>();
	/** La red en la que se está entrando. */
	joining = $state<Net>();
	/** Un encargo para un bot dentro de una red: con qué empieza, y lo que con él queda publicado o contestado. */
	sending = $state.raw<{ net?: Net; ask?: string; post?: string; comment?: string }>();
	/** Un recurso: el que se abre, o lo que se va a guardar. */
	asset = $state.raw<{ id?: string; files?: File[]; for?: string }>();
	/** Se le están pidiendo ideas a un bot. */
	wishing = $state(false);
	/** A quién se le pidieron: mientras contesta, se dice en «Ideas». */
	readonly wished = new SvelteSet<string>();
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
	/** En qué red se estaba mirando lo que se abrió. */
	seenIn = $state.raw<Net>();
	show(piece?: string, net?: Net) {
		if (piece) this.seenIn = net;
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
