import { desk } from '../desk/desk.svelte';
import { given } from './given.svelte';
import { heart } from './heart.svelte';
import { places } from './places.svelte';
import type { Seat } from '../desk/types';

// El programa de Autoviral (engine/), que botzcore tiene en marcha en la máquina que guarda los datos: abre el navegador de las redes de
// este proyecto y guarda los archivos de su carpeta de recursos. Aquí se le dice qué hacer, y se le cree lo que contesta.

/** Lo que el programa dice que no pudo, en palabras para la persona. */
export class Refused extends Error {}

const within = <T>(asked: Promise<T>, ms: number): Promise<T> =>
	new Promise((done, failed) => {
		const late = setTimeout(() => failed(new Error('La máquina que guarda tu canal tardó demasiado en contestar.')), ms);
		asked.then(done, failed).finally(() => clearTimeout(late));
	});
/** Lo que cabe de una vez en la línea con la máquina, en bytes: múltiplo de tres, para que cada trozo sea base64 por sí solo. */
const part = 390_000;
const lettersOf = (file: Blob) =>
	new Promise<string>((done, fail) => {
		const reader = new FileReader();
		reader.onload = () => done(String(reader.result).split(',', 2)[1] ?? '');
		reader.onerror = () => fail(reader.error);
		reader.readAsDataURL(file);
	});

class Motor {
	/**
	 * La máquina que guarda los datos: la única que tiene las sesiones y los archivos. Si botzcore no dice cuál es, la que se eligió la
	 * primera vez, para que sea la misma desde cualquier aparato.
	 */
	get machine() {
		void heart.link;
		const all = given.kit?.machines() ?? [];
		const chosen = this.seat?.machine;
		return all.find((one) => one.keeps) ?? (chosen ? all.find((one) => one.id === chosen) : (all.find((one) => one.here) ?? all[0]));
	}
	/** Si la persona está delante de ella: entonces puede entrar en sus redes en una ventana normal. */
	get here(): boolean {
		return !!this.machine?.here;
	}
	/** El de este proyecto. Con los datos de otro no vale el suyo: sería la sesión de otras cuentas. */
	get seat(): Seat | undefined {
		const seat = desk.data.seat;
		return seat && (!places.at || !seat.place || seat.place === places.at) ? seat : undefined;
	}
	async #settle(machine: string): Promise<Seat> {
		if (this.seat) return this.seat;
		desk.data.seat = { machine, profile: crypto.randomUUID().replaceAll('-', '').slice(0, 20), ...(places.at && { place: places.at }) };
		desk.data.logins = [];
		await desk.flush();
		return this.seat ?? desk.data.seat;
	}
	async ask<T = object>(does: string, said: object = {}, ms = 45_000): Promise<T> {
		const machine = this.machine;
		if (!machine || !given.kit) throw new Error('La máquina que guarda tu canal no contesta. Enciéndela y vuelve a intentarlo.');
		const { profile } = await this.#settle(machine.id);
		const got = (await within(given.kit.tell(machine.id, { does, profile, ...said }), ms)) as (T & { wrong?: string }) | undefined;
		if (!got || got.wrong) throw new Refused(got?.wrong ?? 'El programa de Autoviral no contestó. Actualiza Autoviral y vuelve a intentarlo.');
		return got;
	}
	/** Le pasa un archivo a trozos. `held` cuenta cuánto lleva, de 0 a 1. */
	async send(does: 'keep' | 'file', said: object, file: Blob, held?: (part: number) => void): Promise<void> {
		for (let at = 0; at === 0 || at < file.size; at += part) {
			const data = file.size ? await lettersOf(file.slice(at, at + part)) : '';
			await this.ask(does, { ...said, data, from: at, first: !at, last: at + part >= file.size }, 60_000);
			held?.(Math.min(1, (at + part) / Math.max(1, file.size)));
		}
	}
	/** Trae un archivo de los que guarda. Nada, si ya no está. */
	async fetch(id: string, kind: string): Promise<Blob | undefined> {
		const parts: Uint8Array<ArrayBuffer>[] = [];
		for (let [at, size] = [0, 1]; at < size; ) {
			const got = await this.ask<{ gone?: boolean; size: number; data: string }>('give', { id, from: at }, 60_000);
			if (got.gone) return;
			const bytes = Uint8Array.from(atob(got.data), (one) => one.charCodeAt(0));
			size = got.size;
			if (!bytes.length) break;
			parts.push(bytes);
			at += bytes.length;
		}
		return new Blob(parts, { type: kind });
	}
}

export const motor = new Motor();
