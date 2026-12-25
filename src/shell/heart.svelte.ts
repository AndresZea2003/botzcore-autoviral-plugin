import { looksOwed } from '@botzcore/ui';
import { SvelteMap } from 'svelte/reactivity';

// Los bots de verdad: los de la persona en botzcore, en la máquina que guarda sus datos. Se habla con ese motor como lo hace la app de
// botzcore, con lo que ella misma reparte para eso (`/client.js`); aquí solo se le da un sitio donde Svelte se entere de cada cambio.
// Cada bot del equipo tiene una conversación propia de Tarima, que es una sesión suya en botzcore.

/** Un bot, con lo que aquí se lee de él. */
export type Core = { id: string; name: string; created: number; rules: string; look?: string | null };
/** Un archivo que un bot señala en lo que dice. */
export type Pointed = { name: string; kind: string; size: number };
export type Said = { id: string; by: 'person' | 'bot'; text: string; at: number; pointed?: Pointed[] };
/** Una conversación con un bot. */
export type Talk = {
	bot: string;
	session: string;
	name: string | null;
	spoken: Said[];
	/** Si ya se sabe lo que se dijo en ella. */
	read: boolean;
	/** Lo que lleva contestado, mientras contesta. */
	replying?: string;
	/** Por qué no contestó la última vez, en palabras de la persona. */
	why?: string;
	/** Cuántas veces ha acabado de contestar desde que se le oye. */
	ended: number;
};

type Link = 'reaching' | 'open' | 'away';
type Session = { id: string; bot: string; name: string | null };
type Told =
	| { tell: 'sessions'; bot: string; sessions: Session[] }
	| { tell: 'begun'; session: Session }
	| { tell: 'chat'; bot: string; session: string; spoken: Said[]; replying: string | null }
	| { tell: 'said'; bot: string; session: string; spoken: Said }
	| { tell: 'replying'; bot: string; session: string; text: string }
	| { tell: 'replied'; bot: string; session: string; why: string | null };
interface Engine {
	readonly link: Link;
	readonly why?: string;
	readonly bots: Core[];
	readonly listed: boolean;
	connect(): Promise<string | undefined>;
	ask(ask: { ask: string; [more: string]: unknown }): Promise<string | undefined>;
	pointed(bot: string, spoken: string, nth: number, at?: number, most?: number, session?: string): Promise<{ bytes: Uint8Array<ArrayBuffer> } | { refused: string }>;
}
interface Engines {
	readonly own: Engine;
	/** El que guarda los datos: el de los bots. */
	readonly data: Engine | undefined;
	open(): () => void;
	watch(): unknown;
}
type Client = {
	Engine: new (where: object, means?: { known?: object; heard?: (told: Told) => void; owed?: typeof looksOwed }) => Engine;
	Engines: new (own: Engine, tending?: { listed?: object; far?: Map<string, Engine>; line?: (where: object) => Engine }) => Engines;
	here(at?: string): object;
	unknown(where: object): object;
};

function watched<T extends object>(value: T): T {
	const kept = $state(value);
	return kept;
}

/** Por qué algo no se hizo, o un bot no contestó, dicho para la persona. */
export function words(why: string): string {
	const said: Record<string, string> = {
		bodiless: 'Este bot no tiene con qué responder: elige un proveedor en los ajustes de botzcore.',
		brainless: 'En la máquina de este bot falta el programa con el que responde.',
		unlogged: 'El proveedor de este bot no tiene la sesión iniciada: iníciala en los ajustes de botzcore.',
		mute: 'El bot no dio respuesta. Inténtalo de nuevo.',
		offline: 'La máquina de este bot no contesta.',
		busy: 'Aún está respondiendo: espera a que termine, o páralo.',
		unsaid: 'Es demasiado largo para decirlo de una vez.',
		unnamed: 'Ponle un nombre, no muy largo.',
		missing: 'Eso ya no está en botzcore.',
		passless: 'El motor de botzcore no tiene pase ahora.',
		denied: 'No tienes permiso para hacer eso aquí.',
		away: 'botzcore no contesta ahora.'
	};
	return said[why] ?? `botzcore no pudo hacerlo (${why}).`;
}

/** Cómo se llama en botzcore la conversación de Tarima con un bot. */
export const sessionName = 'Tarima';
const key = (bot: string, session: string) => `${bot}/${session}`;
const said = ({ id, by, text, at, pointed }: Said): Said => ({ id, by, text, at, ...(pointed?.length && { pointed: pointed.map(({ name, kind, size }) => ({ name, kind, size })) }) });

class Heart {
	#engines = $state.raw<Engines>();
	#started?: Promise<void>;
	#talks = new SvelteMap<string, Talk>();
	/** A qué motor se le preguntó: si es otro, se empieza de nuevo. */
	#of?: Engine;
	#asked = new Set<string>();
	#begun?: Session;
	/** De qué bots se quieren las conversaciones: los del equipo, y no todos los de la persona. */
	#wanted = $state.raw<string[]>([]);
	/** Si no se pudo ni empezar. */
	lost = $state(false);

	start() {
		return (this.#started ??= this.#begin().catch(() => ((this.lost = true), (this.#started = undefined))));
	}
	async #begin() {
		const from = (path: string) => import(/* @vite-ignore */ new URL(path, location.origin).href) as Promise<Client>;
		const client = await from('/client.js').catch(() => from('/door/client.js'));
		const line = (where: object) => {
			const engine: Engine = new client.Engine(where, { known: watched(client.unknown(where)), heard: (told) => this.#hear(engine, told), owed: looksOwed });
			return engine;
		};
		const engines = new client.Engines(line(client.here()), { listed: watched({ listed: Date.now() }), far: new SvelteMap(), line });
		engines.open();
		this.lost = false;
		$effect.root(() => {
			$effect(() => void engines.watch());
			$effect(() => {
				if (location.hostname.endsWith('.localhost') && engines.own.why === 'unasked' && engines.own.link === 'away') void engines.own.connect();
			});
			$effect(() => {
				const engine = engines.data;
				if (engine !== this.#of) {
					this.#of = engine;
					this.#talks.clear();
					this.#asked.clear();
				}
				if (engine?.link !== 'open' || !engine.listed) return void this.#asked.clear();
				for (const bot of this.#wanted) {
					if (this.#asked.has(bot) || !engine.bots.some((one) => one.id === bot)) continue;
					this.#asked.add(bot);
					void engine.ask({ ask: 'session.list', bot });
				}
			});
		});
		this.#engines = engines;
	}
	/** Los bots de los que se quiere saber qué se dice. */
	follow(bots: string[]) {
		if (bots.join() !== this.#wanted.join()) this.#wanted = bots;
	}

	#hear(engine: Engine, told: Told) {
		if (engine !== this.#engines?.data) return;
		if (told.tell === 'sessions') {
			const there = new Set(told.sessions.map(({ id }) => key(told.bot, id)));
			for (const [at, talk] of this.#talks) if (talk.bot === told.bot && !there.has(at)) this.#talks.delete(at);
			if (!this.#wanted.includes(told.bot)) return;
			for (const one of told.sessions) {
				if (one.name !== sessionName) continue;
				this.#keep(one);
				const at = key(one.bot, one.id);
				if (this.#asked.has(at)) continue;
				this.#asked.add(at);
				void engine.ask({ ask: 'chat.look', bot: one.bot, session: one.id });
			}
			return;
		}
		if (told.tell === 'begun') {
			if (told.session.name !== sessionName) return;
			this.#begun = told.session;
			this.#keep(told.session);
			this.#asked.add(key(told.session.bot, told.session.id));
			const talk = this.#talks.get(key(told.session.bot, told.session.id));
			if (talk) talk.read = true;
			return;
		}
		if (!['chat', 'said', 'replying', 'replied'].includes(told.tell)) return;
		const talk = this.#talks.get(key(told.bot, told.session));
		if (!talk) return;
		if (told.tell === 'chat') Object.assign(talk, { spoken: told.spoken.map(said), read: true, replying: told.replying ?? undefined, ended: talk.ended + (told.replying == null ? 1 : 0) });
		if (told.tell === 'said') {
			if (!talk.spoken.some(({ id }) => id === told.spoken.id)) talk.spoken.push(said(told.spoken));
			talk.why = undefined;
		}
		if (told.tell === 'replying') talk.replying = told.text;
		if (told.tell === 'replied') Object.assign(talk, { replying: undefined, ended: talk.ended + 1, why: told.why ? words(told.why) : undefined });
	}
	#keep({ id, bot, name }: Session) {
		const there = this.#talks.get(key(bot, id));
		if (there) there.name = name;
		else this.#talks.set(key(bot, id), watched<Talk>({ bot, session: id, name, spoken: [], read: false, ended: 0 }));
	}

	get #engine() {
		return this.#engines?.data;
	}
	/** Si se llega a los bots: buscándolos, a mano, o el motor no contesta. */
	get link(): Link {
		if (this.lost) return 'away';
		const engine = this.#engine;
		if (engine?.link === 'open') return engine.listed ? 'open' : 'reaching';
		return !this.#engines || engine?.link === 'reaching' || this.#engines.own.link === 'reaching' ? 'reaching' : 'away';
	}
	/** Todos los bots de la persona en botzcore. */
	get bots(): Core[] {
		return this.#engine?.bots ?? [];
	}
	bot = (id: string) => this.bots.find((one) => one.id === id);
	/** La conversación de Tarima con un bot: la que se dice o, si no está, la última que hay. */
	talk = (bot: string, session?: string): Talk | undefined => (session ? this.#talks.get(key(bot, session)) : undefined) ?? [...this.#talks.values()].filter((one) => one.bot === bot).sort((a, b) => (a.session < b.session ? 1 : -1))[0];

	async #do(ask: { ask: string; [more: string]: unknown }) {
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		const refused = await engine.ask(ask);
		if (refused) throw new Error(words(refused));
	}
	/** Crea un bot en botzcore, con su cara y sus reglas. Su id. */
	async create(name: string, look: string, rules: string): Promise<string> {
		const before = new Set(this.bots.map((one) => one.id));
		await this.#do({ ask: 'bot.create', name });
		// El motor dice los bots que hay antes de dar por hecho lo que se le pidió; por si acaso, un respiro.
		for (let tries = 0; tries < 40; tries++) {
			const made = this.bots.find((one) => !before.has(one.id) && one.name === name);
			if (made) {
				await this.look(made.id, look);
				if (rules) await this.rule(made.id, rules);
				return made.id;
			}
			await new Promise((done) => setTimeout(done, 50));
		}
		throw new Error(words('missing'));
	}
	rename = (bot: string, name: string) => this.#do({ ask: 'bot.rename', bot, name });
	look = (bot: string, look: string) => this.#do({ ask: 'bot.look', bot, look });
	rule = (bot: string, rules: string) => this.#do({ ask: 'bot.rule', bot, rules });
	#opening = new Map<string, Promise<string>>();
	/** La conversación de Tarima con un bot, que se empieza si no la hay. */
	converse(bot: string): Promise<string> {
		const had = this.#opening.get(bot);
		if (had) return had;
		const opening = (async () => {
			const there = this.talk(bot);
			if (there) return there.session;
			this.#begun = undefined;
			await this.#do({ ask: 'session.begin', bot, name: sessionName });
			const begun = this.#begun as Session | undefined;
			if (begun?.bot !== bot) throw new Error(words('missing'));
			return begun.id;
		})().finally(() => this.#opening.delete(bot));
		this.#opening.set(bot, opening);
		return opening;
	}
	say(bot: string, session: string, text: string) {
		const talk = this.#talks.get(key(bot, session));
		if (talk) talk.why = undefined;
		return this.#do({ ask: 'chat.say', bot, session, text });
	}
	stop = (bot: string, session: string) => this.#do({ ask: 'chat.stop', bot, session });
	/** La quita: botzcore la guarda treinta días en su papelera. */
	end = (bot: string, session: string) => this.#do({ ask: 'session.remove', bot, session });

	/** Un archivo que un bot señaló, traído de la máquina en que está. */
	async fetch(bot: string, session: string, spoken: string, nth: number, file: Pointed): Promise<Blob> {
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		const parts: Uint8Array<ArrayBuffer>[] = [];
		for (let at = 0; at < file.size; ) {
			const got = await engine.pointed(bot, spoken, nth, at, 512 * 1024, session);
			if ('refused' in got) throw new Error(words(got.refused));
			if (!got.bytes.length) break;
			parts.push(got.bytes);
			at += got.bytes.length;
		}
		return new Blob(parts, { type: file.kind });
	}
}

export const heart = new Heart();
