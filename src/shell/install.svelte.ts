import art from '../../icon.svg?raw';
import { route } from './route.svelte.ts';

// Autoviral como aplicación propia, con su icono y su ventana, que se abre directo en ella. botzcore ya se deja instalar, pero entero: su
// ficha (el manifiesto) abre su inicio. Mientras Autoviral tiene la página pone la suya, y al irse devuelve la que había.

type Prompt = Event & { prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }> };
/** Sobre qué va el icono donde el sistema lo recorta, y lo que se ve mientras abre. */
const paper = '#ffffff';
const alone = matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
const inApp = () => alone.matches || (navigator as { standalone?: boolean }).standalone === true;

/** El icono en PNG, que es lo que piden los sistemas: `room` es cuánto ocupa el dibujo, y con fondo si lo van a recortar. */
async function icon(size: number, room: number, ground?: string): Promise<string> {
	const image = new Image();
	// Con medida: sin ella hay navegadores que no lo dibujan.
	image.src = `data:image/svg+xml,${encodeURIComponent(art.replace('<svg ', '<svg width="512" height="512" '))}`;
	await image.decode();
	const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
	const pen = canvas.getContext('2d')!;
	if (ground) {
		pen.fillStyle = ground;
		pen.fillRect(0, 0, size, size);
	}
	const wide = size * room;
	pen.drawImage(image, (size - wide) / 2, (size - wide) / 2, wide, wide);
	return canvas.toDataURL('image/png');
}

class Install {
	#prompt = $state.raw<Prompt>();
	/** Si ya se está en una ventana de aplicación. */
	inside = $state(inApp());
	/** Si se instaló ahora, desde aquí. */
	done = $state(false);

	/** Si el navegador deja instalarla con un botón. Si no, se hace desde su menú. */
	get ready(): boolean {
		return !!this.#prompt;
	}

	/** Cómo se hace a mano en este navegador. */
	get how(): string {
		const ua = navigator.userAgent;
		if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'En Safari, toca Compartir y elige «Agregar a Inicio».';
		if (/Android/.test(ua)) return 'En Chrome, abre el menú ⋮ y elige «Agregar a la pantalla principal».';
		if (/Macintosh/.test(ua) && /Version\/.+Safari\//.test(ua)) return 'En Safari, abre Archivo y elige «Agregar al Dock».';
		if (/Firefox\//.test(ua)) return 'Firefox no instala aplicaciones: abre esta página en Chrome o Edge.';
		return 'En Chrome o Edge, usa el icono de instalar de la barra de direcciones, o búscalo en el menú.';
	}

	async ask(): Promise<void> {
		const prompt = this.#prompt;
		// Cada aviso del navegador vale una vez.
		this.#prompt = undefined;
		try {
			await prompt?.prompt();
		} catch {
			// Caducó: queda hacerlo a mano.
		}
	}

	/** Pone la ficha de Autoviral en la página. Deja la que había con lo que devuelve. */
	offer(name: string): () => void {
		let gone = false;
		let sheet = '';
		const links = new Map<HTMLLinkElement | HTMLMetaElement, string>();
		const put = (query: string, value: string) => {
			const one = document.querySelector<HTMLLinkElement | HTMLMetaElement>(query);
			if (!one) return;
			const key = one instanceof HTMLLinkElement ? 'href' : 'content';
			links.set(one, one.getAttribute(key) ?? '');
			one.setAttribute(key, value);
		};
		const asked = (event: Event) => {
			event.preventDefault();
			this.#prompt = event as Prompt;
		};
		const landed = () => ([this.done, this.#prompt] = [true, undefined]);
		const turned = () => (this.inside = inApp());
		void Promise.all([icon(192, 1), icon(512, 1), icon(512, 0.6, paper), icon(180, 0.7, paper)])
			.then(([small, large, cut, apple]) => {
				if (gone) return;
				// Lo de antes de cambiar la ficha era para instalar a quien lo muestra.
				addEventListener('beforeinstallprompt', asked);
				const at = `${location.origin}${route.base}`;
				const said = {
					id: at,
					name,
					short_name: name,
					description: 'Tus ideas, guiones y publicaciones, con tus bots en el equipo.',
					lang: 'es',
					start_url: at,
					// Entrar en la cuenta queda fuera de su dirección, y ha de caber en la misma ventana.
					scope: `${location.origin}/`,
					display: 'standalone',
					launch_handler: { client_mode: 'focus-existing' },
					background_color: paper,
					theme_color: '#3b0a17',
					icons: [
						{ src: small, sizes: '192x192', type: 'image/png' },
						{ src: large, sizes: '512x512', type: 'image/png' },
						{ src: cut, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
					]
				};
				sheet = URL.createObjectURL(new Blob([JSON.stringify(said)], { type: 'application/manifest+json' }));
				put('link[rel="manifest"]', sheet);
				put('link[rel="apple-touch-icon"]', apple);
				put('meta[name="apple-mobile-web-app-title"]', name);
			})
			.catch(() => {});
		addEventListener('appinstalled', landed);
		alone.addEventListener('change', turned);
		return () => {
			gone = true;
			removeEventListener('beforeinstallprompt', asked);
			removeEventListener('appinstalled', landed);
			alone.removeEventListener('change', turned);
			for (const [one, was] of links) one.setAttribute(one instanceof HTMLLinkElement ? 'href' : 'content', was);
			if (sheet) URL.revokeObjectURL(sheet);
			this.#prompt = undefined;
		};
	}
}

export const install = new Install();
