import { given } from './given.svelte.ts';
import { heart } from './heart.svelte.ts';
import { mark, most, press, split, tight, unpress } from './parts.ts';

// Lo que Autoviral guarda en botzcore, con los datos del entorno de la persona y en la máquina que los tiene: viaja con ellos y se ve igual
// desde cualquier sitio. Va partido (parts.ts) en dos juegos: se escribe entero en el que no se usa, se comprueba y solo entonces se dice
// que es el bueno. Un corte a medias nunca deja sin nada.

/** `bytes`, si va comprimido (`press`): lo que ocupa así. `over`, qué había cuando se escribió. */
type Manifest = { v: 1; slot: 'a' | 'b'; parts: number; mark: string; at: number; by: string; bytes?: number; over?: string };
export type Read = { state: 'away' } | { state: 'none' } | { state: 'broken' } | { state: 'read'; text: string; stamp: string; over?: string };

const head = 'datos';
const me = crypto.randomUUID();
const stampOf = (one: Manifest) => `${one.at}-${one.by}-${one.mark}`;

class Kept {
	/** Si contesta la máquina que guarda los datos. Sin ella, botzcore no dice que algo falta: contesta como si no lo hubiera. */
	get near(): boolean {
		return this.#told || (!!given.kit && !given.kit.machines().length && heart.link === 'open');
	}
	/** Si botzcore dice qué máquina es. De un motor que no se ha unido a ninguna cuenta no dice nada, aunque guarde igual: se sabe porque sus bots contestan. */
	get #told(): boolean {
		return !!given.kit?.machines().some((one) => one.keeps);
	}
	/** Guarda algo y lo vuelve a leer, para saber si de verdad se guarda. */
	async #holds(): Promise<boolean> {
		const word = String(Date.now());
		await given.kit!.kept.put('eco', word);
		return (await given.kit!.kept.get('eco')) === word;
	}
	async #manifest(): Promise<Manifest | undefined | 'away'> {
		if (!this.near) return 'away';
		const said = await given.kit!.kept.get(head);
		if (said === undefined) return this.#told || (this.near && (await this.#holds())) ? undefined : 'away';
		try {
			return JSON.parse(said) as Manifest;
		} catch {
			return undefined;
		}
	}
	/** Quién y cuándo guardó lo último, para saber si cambió desde otro sitio. */
	async stamp(): Promise<string | undefined> {
		const now = await this.#manifest();
		return now && now !== 'away' ? stampOf(now) : undefined;
	}
	async read(): Promise<Read> {
		const now = await this.#manifest();
		if (now === 'away') return { state: 'away' };
		if (!now) return { state: 'none' };
		const parts = await Promise.all(Array.from({ length: now.parts }, (_, at) => given.kit!.kept.get(`${head}-${now.slot}-${at}`)));
		const text = parts.join('');
		if (mark(text) !== now.mark) return { state: this.near ? 'broken' : 'away' };
		return { state: 'read', text: now.bytes ? await unpress(text, now.bytes) : text, stamp: stampOf(now), over: now.over };
	}
	/** Lo guarda encima de lo que se conoce (`over`). Cómo quedó señalado, o por qué no se pudo: `moved`, si entretanto otro guardó. Se deja a medias en cuanto `still` dice que ya no vale. */
	async write(text: string, over: string | undefined, still: () => boolean): Promise<{ stamp: string } | { refused: 'away' | 'full' | 'moved' }> {
		let [parts, bytes] = [split(text), 0];
		if (parts.length > tight) ({ text, bytes } = await press(text)), (parts = split(text));
		if (parts.length > most) return { refused: 'full' };
		const before = await this.#manifest();
		if (before === 'away' || !still()) return { refused: 'away' };
		if ((before && stampOf(before)) !== over) return { refused: 'moved' };
		const kit = given.kit!;
		const next: Manifest = { v: 1, slot: before?.slot === 'a' ? 'b' : 'a', parts: parts.length, mark: mark(text), at: Date.now(), by: me, ...(bytes && { bytes }), ...(over && { over }) };
		await Promise.all(parts.map((part, at) => kit.kept.put(`${head}-${next.slot}-${at}`, part)));
		// Guardar no avisa si falla: se vuelve a leer antes de darlo por bueno.
		const back = await Promise.all(parts.map((_, at) => kit.kept.get(`${head}-${next.slot}-${at}`)));
		if (back.join('') !== text || !still()) return { refused: 'away' };
		await kit.kept.put(head, JSON.stringify(next));
		const now = await this.#manifest();
		return now && now !== 'away' && now.mark === next.mark ? { stamp: stampOf(now) } : { refused: 'away' };
	}

	photo = (name: string) => given.kit?.kept.get(name);
	/** Guarda una foto ya pequeña. Si se pudo. */
	async keepPhoto(name: string, value: string): Promise<boolean> {
		if (!this.near) return false;
		await given.kit!.kept.put(name, value);
		return (await given.kit!.kept.get(name)) === value;
	}
	dropPhoto = (name: string) => given.kit?.kept.drop(name);
}

export const kept = new Kept();
