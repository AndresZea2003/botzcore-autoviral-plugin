import { desk } from '../desk/desk.svelte.ts';
import { heart } from './heart.svelte.ts';

// Poner la última versión sin salir de aquí. botzcore lee cada plugin de su enlace una vez por hora; aquí se le pide que lo lea ya. Lo nuevo
// entra al recargar la página, que en la aplicación instalada no tiene botón: por eso lo hace este.

const mark = 'autoviral:renovado';

class Renew {
	/** La versión que hay, si no es la que se está usando. */
	newer = $state('');
	state = $state<'' | 'looking' | 'same' | 'renewing'>('');
	trouble = $state('');
	version = $state('');
	#id = '';

	/** Con qué versión se abrió. Dice cuál es, si se acaba de renovar. */
	begin(id: string, version: string): string | undefined {
		[this.#id, this.version] = [id, version];
		const was = sessionStorage.getItem(mark);
		sessionStorage.removeItem(mark);
		return was && was !== version ? version : undefined;
	}

	/** Mira si hay otra. Con `now`, preguntando a su enlace en este momento; si no, lo que botzcore ya sabe. */
	async look(now = true): Promise<void> {
		if (this.state === 'looking' || this.state === 'renewing') return;
		if (now) [this.state, this.trouble] = ['looking', ''];
		try {
			const there = await heart.versionOf(this.#id, now);
			this.newer = there && there !== this.version ? there : '';
			if (now) this.state = this.newer ? '' : 'same';
		} catch (wrong) {
			if (now) [this.state, this.trouble] = ['', wrong instanceof Error ? wrong.message : 'No se pudo mirar ahora.'];
		}
	}

	/** Guarda lo pendiente y vuelve a abrir la página, ya con la nueva. */
	async wear(): Promise<void> {
		if (this.state === 'renewing') return;
		this.trouble = '';
		// Las vueltas de un grupo y lo que se pide en el Estudio se llevan desde esta página: recargar las cortaría.
		if (desk.voicing || desk.helping || desk.rooms.some((one) => desk.doingIn(one.id))) return void (this.trouble = 'Hay un bot contestando. Espera a que termine y vuelve a intentarlo.');
		this.state = 'renewing';
		// Lo que no dé tiempo a guardar queda en este equipo, y se recoge al volver (desk.leaving).
		await Promise.race([desk.flush(), new Promise((done) => setTimeout(done, 6000))]);
		sessionStorage.setItem(mark, this.version);
		location.reload();
	}
}

export const renew = new Renew();
