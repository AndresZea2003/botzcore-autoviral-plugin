import { trailOf, type Pending, type Report, type Trail } from './asked';
import { looksOwed, previewOf, type AccountPasskey, type AccountSession } from '@botzcore/ui';
import { SvelteMap } from 'svelte/reactivity';
import { pause } from './pace';

// Los bots de verdad: los de la persona en botzcore, en la máquina que guarda sus datos. Se habla con ese motor como lo hace la app de
// botzcore, con lo que ella misma reparte para eso (`/client.js`); aquí solo se le da un sitio donde Svelte se entere de cada cambio.
// Cada bot del equipo tiene una conversación propia de Autoviral, que es una sesión suya en botzcore.

/** Un bot, con lo que aquí se lee de él. */
export type Core = { id: string; name: string; created: number; rules: string; look?: string | null; /** En qué máquina contesta, si se le dio una. */ machine?: string | null };
/** Un archivo que un bot señala en lo que dice. */
export type Pointed = { name: string; kind: string; size: number; /** Dónde está en su máquina. */ path?: string };
/** Por qué no se pudo, como lo dice botzcore, además de en palabras. */
export class Undone extends Error {
	constructor(readonly why: string) {
		super(words(why));
	}
}
export type Said = { id: string; by: 'person' | 'bot'; text: string; at: number; pointed?: Pointed[]; files?: Attached[] };
/** Un archivo que va con algo que se dice: `preview` es su imagen pequeña, si la tiene. */
export type Attached = { id: string; name: string; kind: string; size: number; preview?: string };
/** La línea con la pantalla de un bot. */
export type Channel = { send(message: string): void; close(): void };
/** Una conversación con un bot. */
export type Talk = {
	bot: string;
	session: string;
	name: string | null;
	/** La máquina en que se contesta: la de la primera vez que se le dijo algo. */
	machine?: string | null;
	spoken: Said[];
	/** Si ya se sabe lo que se dijo en ella. */
	read: boolean;
	/** Lo que lleva contestado, mientras contesta. */
	replying?: string;
	/** Lo que preguntó a mitad de cada respuesta, y lo que se le contestó. */
	trail?: Trail;
	/** Por qué no contestó la última vez, en palabras de la persona. */
	why?: string;
	/** Cuántas veces ha acabado de contestar desde que se le oye. */
	ended: number;
};

type Link = 'reaching' | 'open' | 'away';
type Session = { id: string; bot: string; name: string | null; machine?: string | null };
type Which = 'browser' | 'computer';
/** Cómo está la pantalla de un bot. `none`: sin activar, que es como está hasta que la persona se la da. */
export type Power = 'on' | 'off' | 'none' | { why: string };
type Told =
	| { tell: 'sessions'; bot: string; sessions: Session[] }
	| { tell: 'begun'; session: Session }
	| { tell: 'chat'; bot: string; session: string; spoken: Said[]; replying: string | null; activities?: Record<string, Report>; live_activity?: Report | null }
	| { tell: 'mind.report'; bot: string; session: string; report: Report }
	| { tell: 'said'; bot: string; session: string; spoken: Said }
	| { tell: 'replying'; bot: string; session: string; text: string }
	| { tell: 'replied'; bot: string; session: string; why: string | null };
type Plugged = { said: { id: string; version: string; at?: string; added?: boolean; on?: boolean }[] } | { refused: string };
interface Engine {
	readonly link: Link;
	readonly why?: string;
	readonly bots: Core[];
	readonly listed: boolean;
	connect(): Promise<string | undefined>;
	ask(ask: { ask: string; [more: string]: unknown }): Promise<string | undefined>;
	/** Los archivos que ya están enteros en esta página, por su id: de dónde se ven. */
	readonly wholes: Record<string, string>;
	put(bot: string, file: File, held: (bytes: number) => void): Promise<Attached>;
	bring(bot: string, file: Attached, requested?: boolean): Promise<void>;
	/** Lo programado de un bot, y lo que recuerda. No todas las versiones de botzcore lo dan. */
	agenda?(bot: string, change: { kind: string }): Promise<{ said: unknown } | { refused: string }>;
	onAgenda?(heard: (bot: string) => void): () => void;
	mind?(bot: string, change: { kind: string }): Promise<{ said: unknown } | { refused: string }>;
	/** Los plugins puestos, con la versión que da el enlace de cada uno; con `now`, preguntándoselo en este momento. */
	plugins?(now?: boolean): Promise<Plugged>;
	/** Pone uno por su enlace, apagado; y lo enciende. */
	addPlugin?(link: string): Promise<Plugged>;
	turnPlugin?(id: string, on: boolean): Promise<Plugged>;
	/** Si este equipo tiene pantalla que darles a sus bots, y cómo va la instalación de lo que hace falta. */
	readonly desktop?: boolean;
	readonly desktopSetup?: string;
	/** Si ahí cada bot tiene dos sitios, su navegador y un mini PC, y hay que decir de cuál se habla. */
	readonly both?: boolean;
	/** Lo que se ve en la pantalla de un bot, en directo. No todas las versiones de botzcore lo dan. */
	watchDesktop?(bot: string, preview: boolean, receive: (data: string | Blob | Uint8Array) => void | Promise<void>, closed: (why?: string) => void, which?: Which): Channel;
	desktopCommand?(bot: string, action: 'status' | 'open' | 'browser', which?: Which): Promise<{ said: { assigned: boolean; running: boolean } } | { refused: string }>;
	pointed(bot: string, spoken: string, nth: number, at?: number, most?: number, session?: string): Promise<{ bytes: Uint8Array<ArrayBuffer> } | { refused: string }>;
}
interface Engines {
	readonly own: Engine;
	/** El que guarda los datos: el de los bots. */
	readonly data: Engine | undefined;
	/** El motor de una máquina, si se alcanza. */
	of?(id: string): Engine | undefined;
	/** La máquina que los guarda, como la nombra botzcore. */
	readonly keeper?: { id: string };
	open(): () => void;
	watch(): unknown;
}
type Client = {
	Engine: new (where: object, means?: { known?: object; heard?: (told: Told) => void; owed?: typeof looksOwed }) => Engine;
	Engines: new (own: Engine, tending?: { listed?: object; far?: Map<string, Engine>; line?: (where: object) => Engine }) => Engines;
	here(at?: string): object;
	unknown(where: object): object;
	/** Qué motores se usan en esta página donde no se dice. */
	reaching?(engines: Engines): void;
	self?(): Promise<{ since?: number }>;
	passkeys?(): Promise<AccountPasskey[]>;
	addPasskey?(): Promise<void>;
	removePasskey?(id: string): Promise<void>;
	canMakePasskeys?(): boolean;
	openSessions?(): Promise<AccountSession[]>;
	closeSession?(token: string): Promise<void>;
	closeOthers?(): Promise<void>;
	Stale?: new () => Error;
	declined?: (wrong: unknown) => boolean;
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
		updating: 'botzcore se está actualizando. Inténtalo en un momento.',
		provideroffline: 'No se pudo conectar con el proveedor de IA. Revisa tu internet e inténtalo de nuevo.',
		moving: 'La máquina de este bot está cambiando. Inténtalo en un momento.',
		preparing: 'La máquina de este bot se está preparando. Inténtalo en un momento.',
		unsaid: 'Es demasiado largo para decirlo de una vez.',
		unnamed: 'Ponle un nombre, no muy largo.',
		missing: 'Eso ya no está en botzcore.',
		passless: 'El motor de botzcore no tiene pase ahora.',
		denied: 'No tienes permiso para hacer eso aquí.',
		away: 'botzcore no contesta ahora.'
	};
	return said[why] ?? `botzcore no pudo hacerlo (${why}).`;
}

/** Cómo se llama en botzcore la conversación de Autoviral con un bot. */
export const sessionName = 'Autoviral';
/** La de lo que un bot hace a una hora. Aparte, porque al vaciar un chat botzcore borra lo que se programó en él. */
export const plannedName = `${sessionName}: a su hora`;
/** Y la de un grupo, que cada uno de los suyos tiene la suya. */
export const groupName = (name: string) => `${sessionName}: ${name}`.slice(0, 60);
const ours = (name: string | null) => !!name && (name === sessionName || name.startsWith(`${sessionName}: `));
const key = (bot: string, session: string) => `${bot}/${session}`;
const said = ({ id, by, text, at, pointed, files }: Said): Said => ({ id, by, text, at, ...(files?.length && { files: files.map(({ id, name, kind, size, preview }) => ({ id, name, kind, size, ...(preview && { preview }) })) }), ...(pointed?.length && { pointed: pointed.map(({ name, kind, size, path }) => ({ name, kind, size, ...(path && { path }) })) }) });

/** Por qué una máquina no da todavía pantalla. */
const setups: Record<string, string> = {
	space: 'A la máquina de este bot le falta espacio para instalar su pantalla.',
	incompatible: 'La máquina de este bot no puede darle pantalla. Elígele otra en botzcore.'
};

class Heart {
	#engines = $state.raw<Engines>();
	#started?: Promise<void>;
	#talks = new SvelteMap<string, Talk>();
	/** A qué motor se le preguntó: si es otro, se empieza de nuevo. */
	#of?: Engine;
	#asked = new Set<string>();
	#begun?: Session;
	/** De qué bots se saben ya sus conversaciones: antes, no se empieza otra. */
	#listed = new Set<string>();
	/** De qué bots se quieren las conversaciones: los del equipo, y no todos los de la persona. */
	#wanted = $state.raw<string[]>([]);
	/** Lo que botzcore da a sus apps: aquí, para la cuenta. */
	client = $state.raw<Client>();
	/** Con qué cuenta se entró, si esta versión de botzcore lo dice. */
	account = $state.raw<{ email: string; owner: boolean }>();
	/** Si no se pudo ni empezar. */
	lost = $state(false);

	start() {
		return (this.#started ??= this.#begin().catch(() => ((this.lost = true), (this.#started = undefined))));
	}
	async #begin() {
		const from = (path: string) => import(/* @vite-ignore */ new URL(path, location.origin).href) as Promise<Client>;
		const client = await from('/client.js').catch(() => from('/door/client.js'));
		this.client = client;
		const engines = this.#gather(client);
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
					this.#listed.clear();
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
	#gather(client: Client): Engines {
		const line = (where: object) => {
			const engine: Engine = new client.Engine(where, { known: watched(client.unknown(where)), heard: (told) => this.#hear(engine, told), owed: looksOwed });
			return engine;
		};
		return new client.Engines(line(client.here()), { listed: watched({ listed: Date.now() }), far: new SvelteMap(), line });
	}
	/** La máquina que guarda los datos de este proyecto. */
	get keeper(): string | undefined {
		return this.#engines?.keeper?.id;
	}
	/**
	 * Mira si un plugin está puesto en el proyecto en que está ahora el navegador, que aún no es el de esta página: cada uno tiene los suyos.
	 * Con `link`, lo pone. Falla, dicho para la persona, si su máquina no contesta o no la deja.
	 */
	async placed(plugin: string, project: string, link?: string): Promise<boolean> {
		const client = this.client;
		if (!client) return true;
		const engines = this.#gather(client);
		const shut = engines.open();
		const unwatch = $effect.root(() => {
			$effect(() => void engines.watch());
		});
		const why = (refused: string) => new Error(refused === 'denied' ? `Para abrir «${project}» necesitas acceso completo. Pídeselo a quien lo creó.` : `La máquina de «${project}» no contesta ahora. Enciéndela y vuelve a intentarlo.`);
		try {
			for (let tries = 0; engines.data?.link !== 'open'; tries++) {
				if (tries > 120) throw why('away');
				await pause(100);
			}
			const engine = engines.data;
			// Un botzcore de antes no sabe decirlo desde aquí: se entra, como siempre.
			if (!engine.plugins || !engine.addPlugin || !engine.turnPlugin) return true;
			const got = await engine.plugins();
			if ('refused' in got) throw why(got.refused);
			const one = got.said.find(({ id }) => id === plugin);
			if (one?.on || !link) return !!one?.on;
			if (!one || one.added === false) {
				const added = await engine.addPlugin(one?.at ?? link);
				if ('refused' in added && added.refused !== 'taken') throw why(added.refused);
			}
			const turned = await engine.turnPlugin(plugin, true);
			if ('refused' in turned) throw why(turned.refused);
			return true;
		} finally {
			unwatch();
			shut();
		}
	}
	/** Vuelve a preguntar por las máquinas de este proyecto, tras haber mirado en otro. */
	again() {
		if (this.#engines) this.client?.reaching?.(this.#engines);
		dispatchEvent(new Event('online'));
	}
	/** De qué enlace viene un plugin puesto aquí. */
	async linkOf(plugin: string): Promise<string | undefined> {
		const got = await this.#engine?.plugins?.().catch(() => undefined);
		return got && 'said' in got ? got.said.find(({ id }) => id === plugin)?.at : undefined;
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
			this.#listed.add(told.bot);
			for (const one of told.sessions) {
				if (!ours(one.name)) continue;
				this.#keep(one);
				const at = key(one.bot, one.id);
				if (this.#asked.has(at)) continue;
				this.#asked.add(at);
				void engine.ask({ ask: 'chat.look', bot: one.bot, session: one.id });
			}
			return;
		}
		if (told.tell === 'begun') {
			if (!ours(told.session.name)) return;
			this.#begun = told.session;
			this.#keep(told.session);
			this.#asked.add(key(told.session.bot, told.session.id));
			const talk = this.#talks.get(key(told.session.bot, told.session.id));
			if (talk) talk.read = true;
			return;
		}
		if (!['chat', 'said', 'replying', 'replied', 'mind.report'].includes(told.tell)) return;
		const talk = this.#talks.get(key(told.bot, told.session));
		if (!talk) return;
		// Lo último que se le dijo, si se quedó sin respuesta: el motivo va con ese turno, y al recargar es lo único que lo cuenta.
		const tip = told.tell === 'chat' && told.replying == null ? told.spoken.at(-1) : undefined;
		const lost = tip?.by === 'person' && told.tell === 'chat' && told.activities ? (told.activities[tip.id] ? told.activities[tip.id]!.failure : 'mute') : undefined;
		if (told.tell === 'chat') Object.assign(talk, { why: lost ? words(lost) : undefined, spoken: told.spoken.map(said), read: true, replying: told.replying ?? undefined, trail: trailOf(told.activities, told.live_activity), ended: talk.ended + (told.replying == null ? 1 : 0) });
		if (told.tell === 'said') {
			if (!talk.spoken.some(({ id }) => id === told.spoken.id)) talk.spoken.push(said(told.spoken));
			talk.why = undefined;
		}
		if (told.tell === 'mind.report' && told.report.dialogue?.entries.length) talk.trail = { ...talk.trail, ...trailOf(undefined, told.report) };
		if (told.tell === 'replying') talk.replying = told.text;
		if (told.tell === 'replied') Object.assign(talk, { replying: undefined, ended: talk.ended + 1, why: told.why ? words(told.why) : undefined });
	}
	#keep({ id, bot, name, machine }: Session) {
		const there = this.#talks.get(key(bot, id));
		if (there) Object.assign(there, { name, machine });
		else this.#talks.set(key(bot, id), watched<Talk>({ bot, session: id, name, machine, spoken: [], read: false, ended: 0 }));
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
	/** La conversación de Autoviral con un bot: la que se dice o, si no está, la última que hay. */
	talk = (bot: string, session?: string): Talk | undefined => (session ? this.#talks.get(key(bot, session)) : undefined) ?? this.named(bot, sessionName);

	/** La que lleva ese nombre: la última, si hay varias. */
	named = (bot: string, name: string): Talk | undefined => [...this.#talks.values()].filter((one) => one.bot === bot && one.name === name).sort((a, b) => (a.session < b.session ? 1 : -1))[0];
	/** La de un grupo, que se busca por la suya y por ninguna otra. */
	talkIn = (bot: string, session?: string): Talk | undefined => (session ? this.#talks.get(key(bot, session)) : undefined);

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
				await Promise.all([this.look(made.id, look), rules && this.rule(made.id, rules)]);
				return made.id;
			}
			await pause(50);
		}
		throw new Error(words('missing'));
	}
	rename = (bot: string, name: string) => this.#do({ ask: 'bot.rename', bot, name });
	look = (bot: string, look: string) => this.#do({ ask: 'bot.look', bot, look });
	rule = (bot: string, rules: string) => this.#do({ ask: 'bot.rule', bot, rules });
	#opening = new Map<string, Promise<string>>();
	/** La conversación de Autoviral con un bot, que se empieza si no la hay. */
	converse(bot: string, name = sessionName, session?: string): Promise<string> {
		const which = `${bot}/${name}`;
		const had = this.#opening.get(which);
		if (had) return had;
		const opening = (async () => {
			for (let tries = 0; tries < 50 && !this.#listed.has(bot); tries++) await pause(100);
			const there = name === sessionName ? this.talk(bot, session) : name === plannedName ? this.named(bot, name) : this.talkIn(bot, session);
			if (there) return there.session;
			this.#begun = undefined;
			await this.#do({ ask: 'session.begin', bot, name });
			const begun = this.#begun as Session | undefined;
			if (begun?.bot !== bot) throw new Error(words('missing'));
			return begun.id;
		})().finally(() => this.#opening.delete(which));
		this.#opening.set(which, opening);
		return opening;
	}
	say(bot: string, session: string, text: string, files: Attached[] = []) {
		const talk = this.#talks.get(key(bot, session));
		if (talk) talk.why = undefined;
		return this.#do({ ask: 'chat.say', bot, session, text, ...(files.length && { files }) });
	}
	/** Le contesta a lo que preguntó, y sigue con lo que estaba. */
	async guide(bot: string, session: string, { turn, id }: Pending, text: string) {
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		const refused = await engine.ask({ ask: 'chat.guide', bot, session, turn, question: id, text });
		if (refused) throw new Error(refused === 'busy' ? 'Esa pregunta ya se respondió, o ya no la espera.' : words(refused));
	}
	/** Que conteste a lo último que se le dijo, sin decirlo otra vez. Si ya no es lo último, o no se le puede pedir, se le dice de nuevo. */
	async retry(bot: string, session: string) {
		const talk = this.#talks.get(key(bot, session));
		const last = talk?.spoken.at(-1);
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		if (!talk || last?.by !== 'person') return;
		talk.why = undefined;
		const refused = await engine.ask({ ask: 'chat.retry', bot, session, question: last.id });
		if (refused === 'stale' || refused === 'denied') await this.say(bot, session, last.text, last.files);
		else if (refused) throw new Error(words(refused));
	}
	stop = (bot: string, session: string) => this.#do({ ask: 'chat.stop', bot, session });
	/** La vacía, y sigue siendo la misma: botzcore guarda lo dicho en su papelera. */
	clear = (bot: string, session: string) => this.#do({ ask: 'session.clear', bot, session });
	/** La quita: botzcore la guarda treinta días en su papelera. */
	end = (bot: string, session: string) => this.#do({ ask: 'session.remove', bot, session });

	// La agenda de botzcore y lo que recuerda cada bot: quien las lleva es desk/agenda.svelte.ts.
	get hasAgenda(): boolean {
		return typeof this.#engine?.agenda === 'function';
	}
	get hasMind(): boolean {
		return typeof this.#engine?.mind === 'function';
	}
	async #answer<T>(what: 'agenda' | 'mind', bot: string, change: { kind: string }): Promise<{ said: T } | { refused: string }> {
		const engine = this.#engine;
		if (engine?.link !== 'open') return { refused: 'away' };
		return ((await engine[what]?.(bot, change)) ?? { refused: 'missing' }) as { said: T } | { refused: string };
	}
	agenda = <T>(bot: string, change: { kind: string; [more: string]: unknown }) => this.#answer<T>('agenda', bot, change);
	mind = <T>(bot: string, change: { kind: string; [more: string]: unknown }) => this.#answer<T>('mind', bot, change);
	/** Avisa cuando cambia la agenda de un bot, sea cual sea el motor que la lleve. Devuelve cómo dejar de oírla. */
	onAgenda(heard: (bot: string) => void): () => void {
		return $effect.root(() => {
			$effect(() => this.#engine?.onAgenda?.(heard));
		});
	}

	/** Pregunta con qué cuenta se entró. */
	async who() {
		const answer = await fetch('/door/account', { cache: 'no-store', headers: { accept: 'application/json' } }).catch(() => undefined);
		const told = answer?.ok ? ((await answer.json().catch(() => undefined)) as { email?: string; owner?: boolean } | undefined) : undefined;
		if (told?.email) this.account = { email: told.email, owner: !!told.owner };
	}

	/** Deja un archivo en botzcore, para decirlo con un mensaje. `held` cuenta cuánto lleva. */
	async put(bot: string, file: File, held: (bytes: number) => void): Promise<Attached> {
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		const [kept, preview] = await Promise.all([engine.put(bot, file, held), previewOf(file).catch(() => undefined)]);
		return { ...kept, ...(preview && { preview }) };
	}
	/** Qué versión de un plugin da su enlace: como botzcore la leyó en la última hora o, con `now`, en este momento. */
	async versionOf(id: string, now: boolean): Promise<string | undefined> {
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		if (!engine.plugins) throw new Error('Tu botzcore no sabe buscar versiones desde aquí. Hazlo en sus Ajustes, en Plugins.');
		const got = await engine.plugins(now);
		if ('refused' in got) throw new Error(words(got.refused));
		return got.said.find((one) => one.id === id)?.version;
	}
	/** De dónde se ve entero un archivo de lo dicho, si ya está aquí. */
	whole = (id: string): string | undefined => this.#engine?.wholes[id];
	/** Lo trae. */
	bring = async (bot: string, file: Attached): Promise<void> => {
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Error(words('away'));
		await engine.bring(bot, file, true);
	};

	/**
	 * El motor que tiene la pantalla de un bot: el de la máquina en que contesta en esa conversación, que no siempre es la que guarda los
	 * datos. Si no se dice ninguna, esa.
	 */
	#seat(bot: string, session?: string): Engine | undefined {
		const machine = (session && this.#talks.get(key(bot, session))?.machine) || this.bot(bot)?.machine;
		return machine && this.#engines?.of ? this.#engines.of(machine) : this.#engine;
	}
	/** Si se llega a la máquina que tiene su pantalla. */
	reaches = (bot: string, session?: string): Link => this.#seat(bot, session)?.link ?? 'away';
	/** Si esa máquina, con su versión de botzcore, puede enseñarla. De la que no se alcanza no se sabe: se dice al preguntar. */
	watches = (bot: string, session?: string): boolean => {
		const engine = this.#seat(bot, session);
		return !engine || engine.link !== 'open' || (typeof engine.watchDesktop === 'function' && (engine.desktop !== false || !!engine.desktopSetup));
	};
	/** Se pone a mirar la pantalla de un bot. */
	screen(bot: string, session: string | undefined, receive: (data: string | Blob) => void | Promise<void>, closed: () => void): Channel | undefined {
		const engine = this.#seat(bot, session);
		if (!engine?.watchDesktop || engine.link !== 'open') return;
		return engine.watchDesktop(bot, false, (data) => (data instanceof Uint8Array ? undefined : receive(data)), closed, engine.both ? 'browser' : undefined);
	}
	/** Cómo está la pantalla de un bot. Con `open`, se la da y la enciende: solo cuando la persona lo pide. */
	async power(bot: string, session?: string, open = false): Promise<Power> {
		const engine = this.#seat(bot, session);
		if (!engine || engine.link !== 'open') return { why: 'La máquina en que contesta este bot está sin conexión: enciéndela, o elígele otra en botzcore.' };
		if (engine.desktopSetup && engine.desktopSetup !== 'ready') return { why: setups[engine.desktopSetup] ?? 'Su pantalla se está instalando en esa máquina. Espera unos minutos.' };
		const answer = await engine.desktopCommand?.(bot, open ? 'open' : 'status', engine.both ? 'browser' : undefined).catch(() => undefined);
		if (!answer) return { why: 'La máquina de este bot no respondió. Inténtalo otra vez.' };
		if ('refused' in answer) {
			if (answer.refused === 'busy') return { why: 'El bot está con otra cosa: espera a que termine y vuelve a intentarlo.' };
			return { why: answer.refused === 'denied' ? 'La máquina de este bot no puede darle pantalla, o tu acceso no lo permite.' : words(answer.refused) };
		}
		return answer.said.running ? 'on' : answer.said.assigned ? 'off' : 'none';
	}

	/** Un archivo que un bot señaló, traído de la máquina en que está. */
	async fetch(bot: string, session: string, spoken: string, nth: number, file: Pointed): Promise<Blob> {
		const engine = this.#engine;
		if (engine?.link !== 'open') throw new Undone('away');
		const parts: Uint8Array<ArrayBuffer>[] = [];
		for (let at = 0; at < file.size; ) {
			const got = await engine.pointed(bot, spoken, nth, at, 512 * 1024, session);
			if ('refused' in got) throw new Undone(got.refused);
			if (!got.bytes.length) break;
			parts.push(got.bytes);
			at += got.bytes.length;
		}
		return new Blob(parts, { type: file.kind });
	}
}

export const heart = new Heart();
