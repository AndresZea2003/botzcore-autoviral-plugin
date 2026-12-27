import { calm } from './calm';
import { lookOf, mentionPartsOf } from '@botzcore/ui';
import { untrack } from 'svelte';
import { choicesIn, pendingIn, saidIn, type Pending } from '../shell/asked';
import { groupName, heart, plannedName, type Attached, type Said, type Talk } from '../shell/heart.svelte';
import { kept } from '../shell/kept.svelte';
import { merge } from '../shell/merge';
import { places } from '../shell/places.svelte';
import { adapt, median } from './craft';
import { craftOf } from './crafts';
import { later, pause } from '../shell/pace';
import { counted, green, matching, measure, pieceOf, steady, type Figures } from './figures';
import { among, compose, given, heardFrom, noted, offered, passed, plainly, wantsScreen, type Mark } from './pact';
import { ruleMark, silent } from './plans';
import { brief, daysTo, due as dueOn, moment, plural, times } from './said';
import { blank, deedOf, stageName, type About, type Action, type Beat, type Bot, type Called, type Comment, type Cover, type Craft, type Data, type Deed, type Doing, type Group, type Happening, type Idea, type Line, type Member, type Net, type Owner, type Permit, type Piece, type Post, type Proposal, type Recipe, type Room, type Stage, type Stats, type Task, type Trigger, type Version } from './types';

// Lo que se sabe del canal y lo que se puede hacer con ello. Se guarda en botzcore (shell/kept), y los bots y lo que se habla con ellos son
// los de botzcore (shell/heart). Nada de esto sale solo a una red: publicar y contestar
// lo hace la persona, y aquí lo anota, o se lo encarga a un bot (desk/errands), que llega hasta donde ella eligió.

const fresh = (): string => crypto.randomUUID();
/** Agrupa por algo, para no recorrer la lista entera cada vez que se pregunta por uno. */
function grouped<One>(all: One[], by: (one: One) => string | undefined): Map<string, One[]> {
	const out = new Map<string, One[]>();
	for (const one of all) {
		const key = by(one);
		if (key === undefined) continue;
		const had = out.get(key);
		if (had) had.push(one);
		else out.set(key, [one]);
	}
	return out;
}
const none: never[] = [];
/** Una propuesta que ocupa el sitio de otra: la misma cosa para lo mismo. */
const instead = (old: Proposal, one: Proposal) =>
	old.bot === one.bot && old.does === one.does && (one.does === 'plan' || (one.does === 'responder' ? old.does === 'responder' && old.comment === one.comment : ['portada', 'guion', 'textos', 'publicar'].includes(one.does) && 'piece' in old && 'piece' in one && old.piece === one.piece));
/** Los textos nuevos en el sitio de los viejos, y los de las redes que no se tocan, como estaban. */
const woven = (had: Version[], next: Version[]): Version[] => [...had.map((one) => next.find((it) => it.net === one.net) ?? one), ...next.filter((one) => !had.some((it) => it.net === one.net))].map((one) => ({ ...one, tags: [...one.tags] }));
/** Qué parte se ve de media, si de alguna se anotó. */
const keptOf = (posts: Post[]) => {
	const all = posts.filter((one) => one.stats?.kept !== undefined);
	return all.length ? all.reduce((sum, one) => sum + one.stats!.kept!, 0) / all.length : undefined;
};
/** Lo que hizo un bot por su cuenta, en una línea. */
const didOf: Record<Proposal['does'], string> = { publicar: 'programó una pieza', responder: 'preparó una respuesta', guion: 'escribió un guion', textos: 'escribió los textos', portada: 'cambió una portada', plan: 'hizo un plan', idea: 'guardó una idea', mover: 'movió una pieza', tarea: 'te dejó una tarea', marca: 'añadió una regla a tu marca', red: 'empezó un encargo en tus redes' };
/** Lo que se ve de normal. Lo recién salido no cuenta, si hay más: aún no ha dado lo suyo. */
const usualOf = (all: Pick<Outcome, 'views' | 'at'>[]) => {
	const ripe = all.filter((one) => !green(one.at));
	return median((ripe.length ? ripe : all).map((one) => one.views));
};
const linesOf = (rules: string) => rules.split('\n').map((one) => one.trim()).filter(Boolean);

/** Lo que un bot ofrece en el Estudio para una pieza: se usa, o se deja. */
export type Hint = { bot: string; asked: string; words: string } & ({ kind: 'ganchos'; hooks: string[] } | { kind: 'guion'; script: Beat[]; hook?: string } | { kind: 'textos'; versions: Version[] } | { kind: 'portadas'; covers: Cover[] } | { kind: 'dicho' });
/** Lo que un bot dijo y tiene que ver con archivos: se atiende aparte, en desk/shelf. `handed`, cuántas veces seguidas se le han mandado. */
export type Brought = { bot: string; room: string; session: string; said: Said; handed: number } & Pick<ReturnType<typeof offered>, 'looks' | 'saves' | 'pictures'>;
/** Cómo le fue a una pieza, sumando sus redes; `times` es cuántas veces lo normal del canal. */
export type Outcome = { piece: Piece; posts: Post[]; views: number; saves: number; follows: number; kept?: number; at: number; times: number };

/** Cómo se lee una nota de voz mientras ningún bot ha dejado escrito lo que dice. */
const unheard = 'Nota de voz';
/** Lo que quedó sin guardar se deja en este equipo, cada proyecto lo suyo. Sin apellido, de cuando no se sabía en cuál se estaba. */
const loose = 'autoviral:pendiente';
const draftKey = () => (places.at ? `${loose}:${places.at}` : loose);
/** Hasta dónde se ha leído y atendido a un bot. */
const heardIn = (one?: Member) => (one ? { session: one.session, heard: one.heard, seen: one.seen, calls: one.calls, emptied: one.emptied, rested: one.rested, described: one.described } : {});

/** Lo que tarde más de la cuenta se da por perdido. */
const within = <T>(wait: number, what: Promise<T>): Promise<T> => {
	let late: ReturnType<typeof setTimeout>;
	return Promise.race([what, new Promise<never>((_, fail) => (late = setTimeout(() => fail(new Error('Sin respuesta.')), wait)))]).finally(() => clearTimeout(late));
};

class Desk {
	data = $state<Data>(blank());
	/** Por dónde va traer lo guardado: aún no se sabe, la máquina que lo tiene no contesta, está dañado, o listo. */
	phase = $state<'wait' | 'away' | 'broken' | 'ready'>('wait');
	/** Por qué lo último no está guardado, si no lo está. */
	unsaved = $state<'away' | 'full'>();
	/** La hora, para lo que depende de ella: se pone al día cada poco. */
	now = $state(Date.now());
	/** Quién trae y guarda los archivos de los bots (desk/shelf). */
	bringer?: (it: Brought) => void;
	/** Quién lleva los encargos en las redes (desk/errands): cómo se empieza uno, y si hay alguno en marcha. */
	sender?: { start(what: { net: Net; bot: string; ask: string }): void; busy(): boolean };
	/** Lo que se hace a una hora lo lleva la agenda de botzcore (desk/agenda): de qué tarea es un mensaje, si un bot mira aquí los huecos, y cómo salvar lo que se programó en un chat que se va a vaciar. */
	planner?: { taskOf(message: string): string | undefined; gaps(bot: string): boolean; rescue(bot: string, session: string): Promise<void>; dismiss(bot: string): void };
	/** Lo último que se hizo y cómo estaba todo antes, para poder deshacerlo. */
	last = $state.raw<{ said: string; before: Data }>();

	// Guardar.
	#saved = '';
	#stamp?: string;
	#timer?: () => void;
	/** Cada vez que toca leerlo entero, y la última en que se leyó. */
	#turn = $state(0);
	#read = -1;
	/** Si se está pendiente de cualquier cambio. */
	#alert = false;
	/** Si ya se está pendiente de cualquier cambio. */
	#awake = $state(false);
	/** Si se quiso guardar mientras ya se estaba guardando. */
	#missed = false;
	/** Cuándo se tecleó lo último, para no guardar a mitad de una palabra. */
	typed = 0;
	#busy?: Promise<void>;
	/** Qué guardado está en marcha: uno que se dio por perdido no sigue si contestan tarde. */
	#going = 0;
	/** Lo que había antes de lo último que se guardó. */
	#under?: { stamp?: string; text: string };
	#loading?: Promise<void>;
	/** Se está pasando a otro proyecto: de aquí ya no se escribe nada. */
	#left = false;
	/** Trae lo guardado. Se puede volver a pedir mientras no se haya podido. */
	load(): Promise<void> {
		return (this.#loading ??= this.#load().catch(() => void (this.phase = 'away')).finally(() => (this.#loading = undefined)));
	}
	async #load() {
		await places.start();
		const got = await kept.read();
		if (got.state === 'away' || got.state === 'broken') return void (this.phase = got.state);
		if (got.state === 'none') {
			this.#take(blank());
			this.#resume();
		}
		else {
			const there = { ...blank(), ...(JSON.parse(got.text) as Data) };
			this.#take(there, got.stamp);
			this.#resume(there);
		}
		this.phase = 'ready';
	}
	#take(data: Data, stamp?: string) {
		this.last = undefined;
		this.data = data;
		this.#saved = JSON.stringify(data);
		this.#stamp = stamp;
	}
	/** Lo que quedó sin guardar al cerrar la página, si era de este mismo canal. Sin nada guardado, si era de este proyecto. */
	#resume(there?: Data) {
		for (const key of new Set([draftKey(), loose])) {
			try {
				const left = JSON.parse(localStorage.getItem(key) ?? 'null') as { base: string; ours: string } | null;
				if (!left) continue;
				const ours = JSON.parse(left.ours) as Data;
				const same = there ? ours.id === there.id : key !== loose;
				// De otro proyecto: se queda para él.
				if (!same && key === loose) continue;
				localStorage.removeItem(key);
				if (same) this.data = there ? merge(JSON.parse(left.base) as Data, ours, this.#copy()) : { ...blank(), ...ours };
			} catch {
				// No se entiende: vale lo guardado.
			}
		}
	}
	/** Deja en este equipo lo que falte por guardar. Si cupo. */
	#leave(): boolean {
		try {
			localStorage.setItem(draftKey(), JSON.stringify({ base: this.#saved, ours: JSON.stringify(this.data) }));
			return true;
		} catch {
			return false;
		}
	}
	/** Si irse cortaría algo que se lleva desde esta página: una llamada, la vuelta de un grupo o lo que se pide en el Estudio. */
	get engaged(): boolean {
		return !!this.voicing || !!this.helping || !!this.sender?.busy() || this.data.groups.some((one) => !!this.doingIn(one.id));
	}
	/** Antes de pasar a otro proyecto: lo guarda todo y deja de escribir aquí. Falla si algo no se pudo guardar ni dejar en este equipo. */
	async part(): Promise<void> {
		const until = Date.now() + 6000;
		const clean = () => this.phase !== 'ready' || JSON.stringify(this.data) === this.#saved;
		while (!clean() && Date.now() < until) {
			await Promise.race([this.flush(), new Promise((done) => setTimeout(done, until - Date.now()))]);
			if (this.unsaved) break;
		}
		if (!clean() && !this.#leave()) throw new Error('Hay cambios sin guardar y botzcore no contesta. Espera a que se guarden.');
		this.halt();
	}
	/** Deja de escribir. Lo que falte por guardar se queda en este equipo al irse la página. */
	halt() {
		this.#left = true;
		this.#timer?.();
	}
	/** Al final no se cambió: se sigue como antes. */
	stay() {
		this.#left = false;
		this.#turn++;
	}
	/** Empieza de cero, cuando lo guardado no se puede leer. */
	renew() {
		this.#take(blank());
		this.phase = 'ready';
	}
	/**
	 * Guarda en cuanto haya un respiro. Se llama dentro de un efecto. Enterarse de cualquier cambio pide leerlo todo, que en un canal grande
	 * cuesta: se lee una vez y, al primer cambio, se deja de mirar hasta que toque guardar. Así escribir no lo vuelve a leer a cada letra.
	 */
	save() {
		const turn = this.#turn;
		if (this.phase !== 'ready' || this.#left) return;
		// Leerlo todo espera a que la página esté pintada. Lo que cambie antes se ve al leerlo.
		if (!this.#awake) return calm(() => (this.#awake = true));
		if (turn === this.#read) {
			this.#alert = false;
			return this.#soon();
		}
		this.#read = turn;
		this.#alert = true;
		const text = JSON.stringify(this.data);
		if (text !== this.#saved) untrack(() => void this.flush(text));
	}
	#soon(wait = 1200, since = Date.now()) {
		this.#timer?.();
		this.#timer = later(() => (Date.now() - this.typed < 700 && Date.now() - since < 6000 ? this.#soon(300, since) : this.#turn++), wait);
	}
	/** Guarda ya lo que esté pendiente. */
	flush(text?: string): Promise<void> {
		this.#timer?.();
		if (this.#busy) this.#missed = true;
		return (this.#busy ??= this.#flush(text).catch(() => this.#later('away')).finally(() => {
			this.#busy = undefined;
			// Lo que cambie desde aquí se tiene que volver a notar.
			if (!this.#alert || this.#missed) this.#turn++;
			this.#missed = false;
		}));
	}
	#later(why: 'away' | 'full') {
		this.unsaved = why;
		this.#timer?.();
		this.#timer = later(() => void this.flush(), 8000);
	}
	async #flush(text = JSON.stringify(this.data)) {
		if (this.phase !== 'ready' || this.#left) return;
		if (text === this.#saved) return void (this.unsaved = undefined);
		if (!kept.near) return this.#later('away');
		const before = this.#stamp;
		const going = ++this.#going;
		// Las pestañas de un mismo navegador, de una en una. Y si no contestan, no se espera para siempre: se dice y se vuelve a intentar.
		const put = () => within(15_000, this.#place(text, before, () => going === this.#going && !this.#left)).finally(() => going === this.#going && this.#going++);
		await (navigator.locks ? navigator.locks.request(`autoviral:guardar:${draftKey()}`, put) : put());
	}
	/** `before`, qué había guardado cuando se escribió `text`. */
	async #place(text: string, before: string | undefined, still: () => boolean): Promise<void> {
		if (!(await this.sync())) return still() ? this.#later('away') : undefined;
		// Lo primero que se guarda en un proyecto no tiene con qué compararse: se mira que el navegador siga en él.
		if (!this.#stamp && !(await places.still())) return this.#later('away');
		if (!still()) return;
		// Se juntó con lo de otro sitio.
		if (this.#stamp !== before) text = JSON.stringify(this.data);
		const under = { stamp: this.#stamp, text: this.#saved };
		const did = await kept.write(text, under.stamp, still);
		if (!still()) return;
		if ('refused' in did) return did.refused === 'moved' ? this.#place(JSON.stringify(this.data), this.#stamp, still) : this.#later(did.refused);
		this.#under = under;
		this.#saved = text;
		this.#stamp = did.stamp;
		this.unsaved = undefined;
		// Otro aparato pudo guardar en el mismo instante, sin ver esto: se mira enseguida, para juntarlo.
		later(this.look, 1500);
	}
	/** Si se guardó algo desde otro sitio, lo junta con lo de aquí. Si se puede seguir guardando. */
	async sync(): Promise<boolean> {
		if (this.phase !== 'ready' || this.#left || !kept.near) return false;
		const stamp = await kept.stamp();
		if (stamp === this.#stamp) return true;
		const got = await kept.read();
		// Había algo y ya no: o no contesta bien, o es otro entorno. Nunca se escribe encima sin saberlo.
		if (got.state !== 'read') return false;
		const there = { ...blank(), ...(JSON.parse(got.text) as Data) };
		if (there.id === this.data.id) {
			// Lo escribió sin haber visto lo último de aquí: se compara con lo que los dos conocían, o lo de aquí parecería quitado.
			const apart = !!got.over && got.over === this.#under?.stamp;
			this.data = merge(JSON.parse(apart ? this.#under!.text : this.#saved) as Data, this.#copy(), there);
			this.#under = undefined;
			this.last = undefined;
			this.#saved = got.text;
			this.#stamp = got.stamp;
		} else this.#take(there, got.stamp);
		return true;
	}
	/** Trae lo que se guardó desde otro sitio, si no se está guardando ya. */
	look = () => void (this.#busy ?? this.sync().catch(() => false));
	/** Guarda lo de aquí y trae lo de otros sitios. Si se pudo. */
	async meet(): Promise<boolean> {
		await this.flush();
		return !this.unsaved && (await this.sync().catch(() => false));
	}
	/** Al irse de la página: lo que falte por guardar se deja a mano para la próxima vez. */
	leaving = () => {
		if (this.phase !== 'ready' || JSON.stringify(this.data) === this.#saved) return;
		this.#leave();
		if (this.#left) return;
		void this.flush().then(() => JSON.stringify(this.data) === this.#saved && localStorage.removeItem(draftKey()));
	};

	/** Todo, suelto de lo que se vigila. Por su texto: `$state.snapshot` tarda cinco veces más en un canal grande. */
	#copy = () => JSON.parse(JSON.stringify(this.data)) as Data;
	/** Hace algo que se puede deshacer, y dice qué fue. */
	#act(said: string, change: () => void) {
		const before = this.#copy();
		change();
		this.last = { said, before };
	}
	undo() {
		// Lo que se ha hablado mientras tanto con los bots no se deshace.
		if (this.last) {
			const { before } = this.last;
			const groups = before.groups.map((one) => {
				const now = this.group(one.id);
				return now ? { ...one, sessions: now.sessions, seen: now.seen, calls: now.calls } : one;
			});
			this.data = { ...before, team: before.team.map((one) => ({ ...one, ...heardIn(this.member(one.id)) })), groups, reacted: this.data.reacted, jobs: this.data.jobs };
		}
		this.last = undefined;
	}
	#log(by: Owner, text: string, piece?: string) {
		this.data.events.push({ id: fresh(), at: Date.now(), by, text, ...(piece && { piece }) });
		if (this.data.events.length > 80) this.data.events.splice(0, 20);
	}

	// El equipo: bots de botzcore, con lo que cada uno lleva en este canal.
	readonly bots = $derived(this.data.team.map((one): Bot => {
		const core = heart.bot(one.id);
		const { session: _, heard: __, seen: ___, calls: ____, emptied: _____, rested: ______, described: _______, ...rest } = one;
		return { ...rest, name: core?.name ?? one.name, look: lookOf({ id: one.id, look: core?.look ?? null }), rules: linesOf(core?.rules ?? '').filter((it) => !it.startsWith(ruleMark)), here: heart.link !== 'open' || !!core };
	}));
	member = (id: string): Member | undefined => this.data.team.find((one) => one.id === id);
	/** Un bot, aunque ya no esté en el equipo: lo que hizo sigue siendo suyo. */
	bot = (id: string): Bot | undefined => {
		const one = this.bots.find((it) => it.id === id);
		if (one) return one;
		const gone = this.data.past.find((it) => it.id === id);
		return gone && { ...gone, does: '', look: lookOf({ id, look: heart.bot(id)?.look ?? null }), rules: [], here: false };
	};
	nameOf = (owner: Owner) => (owner === 'yo' ? 'Tú' : (this.bot(owner)?.name ?? 'Un bot'));
	lately = (many: number): Happening[] => [...this.data.events].sort((a, b) => b.at - a.at).slice(0, many);
	/** Los bots de la persona en botzcore que aún no están en el equipo. */
	readonly others = $derived(heart.bots.filter((one) => !this.data.team.some((it) => it.id === one.id)));
	/** Crea un bot en botzcore y lo mete en el equipo. Su id; falla, dicho para la persona, si botzcore no lo hace. */
	async hire(what: Pick<Bot, 'name' | 'does' | 'look' | 'area' | 'craft'>): Promise<string> {
		const trade = craftOf(what);
		const id = await heart.create(what.name, JSON.stringify(what.look), (trade?.rules ?? []).join('\n'));
		this.join(id, what);
		return id;
	}
	/** Mete en el equipo un bot que ya existe. Sus reglas y su cara no se tocan. `described`, la descripción que ya tenía. */
	join(id: string, what: Pick<Bot, 'name' | 'does' | 'area' | 'craft'>, described?: string) {
		if (this.member(id)) return;
		const trade = craftOf(what);
		this.data.team.push({ id, name: what.name, does: what.does, ...(described !== undefined && { described }), area: what.area, ...(what.craft && { craft: what.craft }), alone: [...(trade?.alone ?? [])], never: [...(trade?.never ?? [])] });
		this.data.past = this.data.past.filter((one) => one.id !== id);
	}
	/** Lo saca del equipo: en botzcore sigue igual. Sus piezas pasan a la persona, y lo que proponía se retira. */
	fire(id: string) {
		const bot = this.bot(id);
		if (!bot) return;
		this.planner?.dismiss(id);
		this.#act(`${bot.name} salió del equipo`, () => {
			this.data.past = [...this.data.past.filter((one) => one.id !== id), { id, name: bot.name }];
			this.data.team = this.data.team.filter((one) => one.id !== id);
			for (const one of this.data.pieces) if (one.owner === id) one.owner = 'yo';
			this.data.proposals = this.data.proposals.filter((one) => one.bot !== id);
			this.data.recipes = this.data.recipes.filter((one) => one.bot !== id);
			this.data.groups = this.data.groups.map((one) => ({ ...one, bots: one.bots.filter((it) => it !== id) })).filter((one) => one.bots.length);
		});
	}
	/** Si unos bots ya siguen una regla. */
	knows = (bots: string[], rule: string) => bots.every((id) => this.bot(id)?.rules.includes(rule));
	/** Le cambia las reglas a un bot, sin perder la que pone Autoviral. */
	rule = (id: string, rules: string[]) => heart.rule(id, [...rules, ...linesOf(heart.bot(id)?.rules ?? '').filter((it) => it.startsWith(ruleMark))].join('\n'));
	/** Le da una regla a un bot, en botzcore. */
	async teach(id: string, rule: string) {
		const core = heart.bot(id);
		if (core && !linesOf(core.rules).includes(rule)) await heart.rule(id, [core.rules.trimEnd(), rule.replace(/\s*\n\s*/g, ' ')].filter(Boolean).join('\n'));
	}

	// Las piezas.
	readonly #pieces = $derived(new Map(this.data.pieces.map((one) => [one.id, one])));
	piece = (id?: string | null) => (id ? this.#pieces.get(id) : undefined);
	/** Las que se están haciendo: lo que se ve en el tablero. */
	readonly making = $derived(this.data.pieces.filter((one) => !one.out));
	readonly #postsBy = $derived(grouped([...this.data.posts].sort((a, b) => a.at - b.at), (one) => one.piece));
	postsOf = (piece: string): Post[] => this.#postsBy.get(piece) ?? none;
	/** Lo que falta por salir de una pieza. */
	comingOf = (piece: string) => this.postsOf(piece).filter((one) => !one.done);
	/** Las listas que aún no tienen fecha en ninguna red. */
	readonly idle = $derived(this.making.filter((one) => one.stage === 'lista' && !this.postsOf(one.id).length));
	readonly #tasksBy = $derived(grouped(this.data.tasks, (one) => one.piece));
	tasksOf = (piece: string): Task[] => this.#tasksBy.get(piece) ?? none;

	/** Empieza una pieza. Su id. */
	start(what: Pick<Piece, 'title'> & Partial<Piece>): string {
		const id = this.#make(what);
		this.#log('yo', `Empezó «${what.title}».`, id);
		return id;
	}
	#make(what: Pick<Piece, 'title'> & Partial<Piece>): string {
		const id = what.id ?? fresh();
		const inks = ['maiz', 'tomate', 'cielo', 'mata', 'rosa', 'noche', 'papel'] as const;
		const motifs = ['bandas', 'sol', 'puntos'] as const;
		const nth = this.data.pieces.length;
		const words = what.title.split(/\s+/).slice(0, 5);
		const half = Math.ceil(words.length / 2);
		this.data.pieces.unshift({
			stage: 'idea', owner: 'yo', hook: '', hooks: [], script: [], versions: [], since: Date.now(),
			cover: { words: [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean).join('\n'), ink: inks[nth % inks.length], motif: motifs[nth % motifs.length] },
			...what, id
		});
		return id;
	}
	move(id: string, stage: Stage) {
		const one = this.piece(id);
		if (!one || one.stage === stage) return;
		this.#act(`«${one.title}» pasó a ${stageName(stage)}`, () => this.#put(one, stage, 'yo'));
		if (stage === 'lista' || stage === 'edicion') this.#fire(stage, { piece: one });
	}
	#put(one: Piece, stage: Stage, by: Owner) {
		one.stage = stage;
		this.#log(by, stage === 'lista' ? `Dejó lista «${one.title}».` : `Pasó «${one.title}» a ${stageName(stage)}.`, one.id);
	}
	hand(id: string, owner: Owner) {
		const one = this.piece(id);
		if (one) one.owner = owner;
	}
	remove(id: string) {
		const one = this.piece(id);
		if (!one) return;
		this.#act(`Se eliminó «${one.title}»`, () => {
			this.data.pieces = this.data.pieces.filter((other) => other.id !== id);
			this.data.posts = this.data.posts.filter((other) => other.piece !== id);
			this.data.tasks = this.data.tasks.filter((other) => other.piece !== id);
			this.data.proposals = this.data.proposals.filter((other) => !('piece' in other && other.piece === id));
		});
	}
	/** Una pieza nueva a partir de otra que ya salió. */
	repeat(id: string): string | undefined {
		const one = this.piece(id);
		if (one) return this.start({ title: `${one.title}: segunda parte`, series: one.series, cover: { ...$state.snapshot(one.cover), words: `${one.cover.words}\notra vez` }, versions: one.versions.map((it) => ({ net: it.net, text: '', tags: [...it.tags] })), note: `Viene de «${one.title}».` });
	}
	/** Pone o quita una red de una pieza. Al ponerla, su texto sale del que ya haya. */
	outlet(id: string, net: Net, on: boolean) {
		const one = this.piece(id);
		if (!one || one.versions.some((it) => it.net === net) === on) return;
		if (!on) one.versions = one.versions.filter((it) => it.net !== net);
		else one.versions = [...one.versions, adapt(one.versions.find((it) => it.text) ?? { text: '', tags: this.data.kit.tags[0]?.tags ?? [] }, net, one)];
	}

	// Lo que sale y cuándo.
	readonly coming = $derived(this.data.posts.filter((one) => !one.done).sort((a, b) => a.at - b.at));
	post = (id?: string | null) => (id ? this.data.posts.find((one) => one.id === id) : undefined);
	/** Programa una pieza en unas redes: lo que ya tenía sin salir se cambia por esto. */
	schedule(id: string, when: { net: Net; at: number }[], by: Owner = 'yo') {
		const one = this.piece(id);
		if (!one) return;
		this.#act(when.length ? `«${one.title}» quedó programada` : `«${one.title}» ya no está programada`, () => this.#plan(one, when, by));
	}
	#plan(one: Piece, when: { net: Net; at: number }[], by: Owner) {
		this.data.posts = [...this.data.posts.filter((it) => it.piece !== one.id || it.done), ...when.map((it) => ({ ...it, id: fresh(), piece: one.id, by }))];
		for (const { net } of when) this.outlet(one.id, net, true);
		if (when.length) {
			one.stage = 'lista';
			this.#log(by, `Programó «${one.title}» en ${new Intl.ListFormat('es').format(when.map((it) => it.net))}.`, one.id);
			// Ya está decidido: lo que un bot proponía sobre cuándo sale, sobra.
			this.data.proposals = this.data.proposals.filter((it) => !(it.does === 'publicar' && it.piece === one.id));
		}
	}
	shift(id: string, at: number) {
		const one = this.post(id);
		if (one && !one.done && one.at !== at) this.#act(`${one.net}: ${moment(at)}`, () => (one.at = at));
	}
	/** Varias a la vez, a otro día, cada una a la hora que tenía. */
	shiftAll(ids: string[], day: number) {
		const all = ids.map(this.post).filter((one): one is Post => !!one && !one.done);
		const at = (one: Post) => Math.max(Date.now() + 300_000, new Date(day).setHours(new Date(one.at).getHours(), new Date(one.at).getMinutes(), 0, 0));
		if (all.length && all.some((one) => at(one) !== one.at)) this.#act(`«${this.piece(all[0].piece)?.title}» pasa al ${moment(at(all[0])).split(',')[0].toLowerCase()}`.replace('al hoy', 'a hoy').replace('al mañana', 'a mañana'), () => all.forEach((one) => (one.at = at(one))));
	}
	unplan(id: string) {
		const one = this.post(id);
		if (one) this.#act(`Se quitó de ${one.net}`, () => (this.data.posts = this.data.posts.filter((it) => it.id !== id)));
	}
	/** Lo que ya tenía que haber salido: publicarlo es de la persona, que dice cuándo lo hizo. */
	readonly overdue = $derived(this.coming.filter((one) => one.at <= this.now));
	published(id: string, by: Owner = 'yo') {
		const one = this.post(id);
		if (!one || one.done) return;
		const piece = this.piece(one.piece);
		this.#act(`«${piece?.title ?? 'La pieza'}» ya salió en ${one.net}`, () => {
			one.done = true;
			if (one.at > Date.now()) one.at = Date.now();
			if (piece && !this.data.posts.some((it) => it.piece === piece.id && !it.done)) piece.out = true;
			this.#log(by, `Publicó «${piece?.title ?? 'una pieza'}» en ${one.net}.`, one.piece);
		});
	}
	/** Las cifras de una publicación, como las lee la persona en su red. Ninguna, y se quitan. */
	note(id: string, stats?: Stats) {
		const one = this.post(id);
		if (one) this.#act(stats ? `Cifras de ${one.net} anotadas` : `Se quitaron las cifras de ${one.net}`, () => {
			// Lo que la persona deja escrito es todo lo que hay: lo que borró, no se queda.
			one.stats = undefined;
			if (stats) measure(one, stats, Date.now());
			else one.trail = undefined;
		});
	}
	/** Dónde está algo publicado. Con enlace nuevo, se vuelve a buscar su miniatura. */
	linkTo(id: string, link?: string) {
		const one = this.post(id);
		if (!one || one.link === link) return;
		one.link = link;
		const piece = this.piece(one.piece);
		if (piece) piece.sought = undefined;
	}
	/** Lo que un bot leyó en las redes: pone al día lo que ya se tenía y apunta lo que se publicó por fuera. No pide permiso, que no cambia nada de nadie. */
	#reckon(bot: string, from: string, at: number, { posts, crowd }: Figures) {
		let [added, known] = [0, 0];
		for (const [nth, one] of posts.entries()) {
			let post = matching(one, this.data);
			if (!post && (!one.net || !(one.title || pieceOf(one, this.data)))) continue;
			if (!post) {
				const had = pieceOf(one, this.data);
				const when = Math.min(one.at ?? at, at);
				const piece = had?.id ?? this.#make({ title: one.title, owner: bot, stage: 'lista', out: true, since: when, id: steady(`${from} pieza ${nth}`) });
				if (had && !this.postsOf(had.id).some((it) => !it.done)) had.out = true;
				const id = steady(`${from} salida ${nth}`);
				this.data.posts.push({ id, piece, net: one.net!, at: when, by: bot, done: true });
				post = this.data.posts.find((it) => it.id === id)!;
				added++;
			} else known++;
			if (!post.done) {
				// Estaba programada y ya se ve en la red: salió.
				const piece = this.piece(post.piece);
				post.done = true;
				post.at = Math.min(one.at ?? post.at, at);
				if (piece && !this.data.posts.some((it) => it.piece === piece.id && !it.done)) piece.out = true;
			}
			if (one.link) this.linkTo(post.id, one.link);
			measure(post, one.stats, at);
		}
		// Lo leído no se vuelve a leer: deshacer lo de antes se lo llevaría.
		this.last = undefined;
		for (const one of crowd) this.data.crowd = counted(this.data.crowd ?? [], one.net, one.many, at);
		if (added) this.#log(bot, `Apuntó ${plural(added, 'publicación', 'publicaciones')} con sus cifras.`);
		else if (known || crowd.length) this.#log(bot, 'Puso al día las cifras.');
	}
	/** Lo que ya salió, lo último primero. */
	readonly out = $derived(this.data.pieces.filter((one) => one.out).map((piece) => ({ piece, at: Math.max(...this.postsOf(piece.id).map((one) => one.at), piece.since) })).sort((a, b) => b.at - a.at));

	// Cómo fue.
	readonly #seen = $derived(this.data.posts.filter((one) => one.stats));
	readonly outcomes = $derived.by((): Outcome[] => {
		const all = [...grouped(this.#seen, (one) => one.piece)].flatMap(([id, posts]) => {
			const piece = this.piece(id);
			if (!piece) return [];
			const sum = (key: 'views' | 'saves' | 'follows') => posts.reduce((all, one) => all + (one.stats![key] ?? 0), 0);
			const views = sum('views');
			return [{ piece, posts, views, saves: sum('saves'), follows: sum('follows'), kept: keptOf(posts), at: Math.max(...posts.map((one) => one.at)), times: 1 }];
		});
		const normal = usualOf(all) || 1;
		return all.map((one) => ({ ...one, times: one.views / normal })).sort((a, b) => b.at - a.at);
	});
	outcomeOf = (piece: string) => this.outcomes.find((one) => one.piece.id === piece);
	/** Lo que se ve de normal una pieza de este canal: la del medio, para que una que despegó no engañe. */
	readonly normal = $derived(usualOf(this.outcomes));

	// Las ideas.
	readonly ideas = $derived([...this.data.ideas].sort((a, b) => b.at - a.at));
	idea = (id?: string) => this.data.ideas.find((one) => one.id === id);
	jot(what: Pick<Idea, 'title' | 'why'> & Partial<Idea>, id?: string): string {
		const had = this.idea(id);
		if (had) return Object.assign(had, what).id;
		const made: Idea = { by: 'yo', ...what, at: Date.now(), id: what.id ?? fresh() };
		this.data.ideas.push(made);
		return made.id;
	}
	/** De quién es una imagen: de una idea guardada, o de una que aún se propone. */
	#idea(id: string): Pick<Idea, 'title' | 'cover'> | undefined {
		const offer = this.data.proposals.find((one) => one.id === id);
		return this.idea(id) ?? (offer?.does === 'idea' ? offer.idea : undefined);
	}
	pictured = (id: string) => !!this.#idea(id)?.cover?.photo;
	picture(id: string, photo: string) {
		const one = this.#idea(id);
		if (one) one.cover = { ...(one.cover ?? { words: '', ink: 'noche', motif: 'nada' }), photo };
	}
	forget(id: string) {
		const one = this.idea(id);
		if (one) this.#act(`Se quitó «${one.title}»`, () => (this.data.ideas = this.data.ideas.filter((other) => other.id !== id)));
	}
	/** Una idea pasa a ser una pieza del tablero, y deja la lista. Su id. */
	grow(id: string): string | undefined {
		const one = this.idea(id);
		if (!one) return;
		const nets: Net[] = one.net ? [one.net] : ['TikTok', 'Instagram'];
		const piece = this.start({ title: one.title, hook: one.hook ?? '', note: one.why, ...(one.cover && { cover: $state.snapshot(one.cover) }), versions: nets.map((net) => ({ net, text: '', tags: this.data.kit.tags[0]?.tags.slice() ?? [] })) });
		this.data.ideas = this.data.ideas.filter((other) => other.id !== id);
		return piece;
	}

	// Lo que escribe la gente: la persona lo pega aquí para contestarlo con ayuda.
	readonly comments = $derived([...this.data.comments].sort((a, b) => b.at - a.at));
	comment = (id?: string | null) => (id ? this.data.comments.find((one) => one.id === id) : undefined);
	/** Los que esperan algo de la persona. */
	readonly waiting = $derived(this.comments.filter((one) => !one.done));
	readonly #drafts = $derived(new Map(this.data.proposals.flatMap((one) => (one.does === 'responder' ? [[one.comment, one] as const] : []))));
	draftFor = (comment: string) => this.#drafts.get(comment);
	#answerTo(one: Comment, by: Owner, text: string) {
		one.answers.push({ id: fresh(), by, at: Date.now(), text });
		one.done = true;
		this.data.proposals = this.data.proposals.filter((it) => !(it.does === 'responder' && it.comment === one.id));
		if (by !== 'yo') this.#log(by, `Escribió la respuesta para ${one.who}.`, one.piece);
	}
	reply(id: string, text: string) {
		const one = this.comment(id);
		if (one) this.#act('Respuesta copiada: pégala en la red', () => this.#answerTo(one, 'yo', text));
	}
	/** Un bot la dejó en la red, y se vio salir. */
	answered(id: string, by: Owner, text: string) {
		const one = this.comment(id);
		if (one) this.#answerTo(one, by, text);
	}
	settle(id: string, done: boolean) {
		const one = this.comment(id);
		if (one) this.#act(done ? 'Comentario atendido' : 'Vuelve a los pendientes', () => (one.done = done));
	}
	hide(id: string) {
		const one = this.comment(id);
		if (!one) return;
		this.#act(`Se quitó lo de ${one.who}`, () => {
			this.data.comments = this.data.comments.filter((it) => it.id !== id);
			this.data.proposals = this.data.proposals.filter((it) => !(it.does === 'responder' && it.comment === id));
		});
	}
	/** Lo que alguien pide se guarda como idea. */
	borrow(id: string) {
		const one = this.comment(id);
		if (one) this.#act('Guardada en Ideas', () => void this.jot({ title: one.text.length > 80 ? `${one.text.slice(0, 77)}…` : one.text, why: `Lo escribió ${one.who} en ${one.net}.`, net: one.net }));
	}
	/** Un comentario que se trae de una red. Su id. */
	receive(what: Pick<Comment, 'net' | 'who' | 'text' | 'kind'> & Partial<Comment>): string {
		const one: Comment = { answers: [], ...what, id: fresh(), at: Date.now() };
		this.data.comments.push(one);
		if (one.kind === 'pregunta' || one.kind === 'colaboracion') this.#fire(one.kind, { comment: this.comment(one.id) });
		return one.id;
	}

	// Las tareas de la persona.
	readonly pending = $derived(this.data.tasks.filter((one) => !one.done).sort((a, b) => Number(this.presses(b)) - Number(this.presses(a)) || a.due - b.due));
	/** Las que tocan ya: las de hoy, las atrasadas y las urgentes. */
	readonly soon = $derived(this.pending.filter((one) => one.urgent || daysTo(one.due) <= 0));
	/** Si corre prisa: se le pasó la fecha, o la persona la marcó. */
	presses = (one: Task) => !!one.urgent || daysTo(one.due) < 0;
	press(id: string) {
		const task = this.data.tasks.find((one) => one.id === id);
		if (task) this.#act(task.urgent ? 'Ya no es urgente' : 'Marcada como urgente', () => (task.urgent = !task.urgent || undefined));
	}
	/** La da por hecha, o deja de darla. No hace falta deshacerlo aparte: se vuelve a tocar su casilla. */
	finish(id: string, done: boolean) {
		const task = this.data.tasks.find((one) => one.id === id);
		if (!task || task.done === done) return;
		this.last = undefined;
		task.done = done;
		task.doneAt = done ? Date.now() : undefined;
	}
	delay(id: string, to: number) {
		const task = this.data.tasks.find((one) => one.id === id);
		if (task) this.#act(`Tarea para ${daysTo(to) > 1 ? `el ${dueOn(to)}` : dueOn(to).toLowerCase()}`, () => (task.due = to));
	}
	dropTask(id: string) {
		this.#act('Se eliminó la tarea', () => (this.data.tasks = this.data.tasks.filter((one) => one.id !== id)));
	}
	addTask(text: string, due: number, piece?: string, id = fresh()) {
		this.data.tasks.push({ id, text, due, done: false, ...(piece && { piece }) });
	}

	/** Con qué nombre se está en una red. */
	accountOf = (net: Net) => this.data.accounts.find((one) => one.net === net)?.account;
	setAccount(net: Net, account: string) {
		const name = account.trim();
		this.data.accounts = [...this.data.accounts.filter((one) => one.net !== net), ...(name ? [{ net, account: name }] : [])];
	}
	/** Cómo se llama el canal, o cómo decirle mientras no tenga nombre. */
	readonly name = $derived(this.data.name.trim() || 'Tu canal');

	// Lo que los bots proponen.
	approve(id: string) {
		const one = this.data.proposals.find((one) => one.id === id);
		if (!one) return;
		// Un encargo que ya empezó no se deshace: se para.
		if (one.does === 'red') {
			this.#carry(one);
			this.data.proposals = this.data.proposals.filter((other) => other.id !== id);
			return;
		}
		this.#act(`Aprobaste lo de ${this.nameOf(one.bot)}`, () => {
			this.#carry(one);
			this.data.proposals = this.data.proposals.filter((other) => other.id !== id);
		});
	}
	dismiss(id: string) {
		const one = this.data.proposals.find((one) => one.id === id);
		if (one) this.#act(`Descartaste lo de ${this.nameOf(one.bot)}`, () => (this.data.proposals = this.data.proposals.filter((other) => other.id !== id)));
	}
	/** Hace lo que un bot propuso, o lo que puede hacer sin proponerlo. */
	#carry(one: Proposal) {
		const piece = 'piece' in one ? this.piece(one.piece) : undefined;
		if (one.does === 'publicar' && piece) this.#plan(piece, one.posts.map(({ net, at }) => ({ net, at: Math.max(at, Date.now() + 60_000) })), one.bot);
		if (one.does === 'responder') {
			const to = this.comment(one.comment);
			if (to) this.#answerTo(to, one.bot, one.draft.trim());
		}
		if (one.does === 'guion' && piece) {
			piece.hook = one.hook;
			piece.script = one.script.map((beat) => ({ ...beat, id: fresh() }));
			if (piece.stage === 'idea') this.#put(piece, 'guion', one.bot);
			else this.#log(one.bot, `Escribió el guion de «${piece.title}».`, piece.id);
		}
		if (one.does === 'textos' && piece) {
			piece.versions = woven(piece.versions, one.versions);
			this.#log(one.bot, `Escribió los textos de «${piece.title}».`, piece.id);
		}
		if (one.does === 'portada' && piece) {
			piece.cover = { ...(one.covers[one.pick] ?? one.covers[0]) };
			this.#log(one.bot, `Hizo la miniatura de «${piece.title}».`, piece.id);
		}
		if (one.does === 'plan') {
			const id = one.id;
			// Un plan sustituye al anterior: de sus pasos se quedan los que ya se hicieron.
			this.data.tasks = this.data.tasks.filter((task) => !task.goal || task.done);
			for (const task of this.data.tasks) delete task.goal;
			this.data.goal = { id, bot: one.bot, follows: one.follows, since: Date.now(), until: one.until };
			for (const step of one.steps) this.data.tasks.push({ id: fresh(), done: false, goal: id, ...step });
		}
		if (one.does === 'idea') {
			this.jot({ ...one.idea, by: one.bot, id: one.id });
			this.#log(one.bot, `Guardó una idea: «${one.idea.title}».`);
		}
		if (one.does === 'red') this.sender?.start({ net: one.net, bot: one.bot, ask: one.ask });
		if (one.does === 'mover' && piece) this.#put(piece, one.to, one.bot);
		if (one.does === 'tarea') this.addTask(one.task, one.due, one.piece, one.id);
		if (one.does === 'marca' && !this.data.kit.voice.includes(one.rule)) this.data.kit.voice.push(one.rule);
	}
	/** Quien tiene un oficio y está trabajando. */
	who = (craft: Craft) => this.bots.find((one) => one.here && one.craft === craft && !one.paused);
	/** Cómo va la meta: lo ganado con lo publicado desde que empezó, y sus pasos. */
	readonly growth = $derived.by(() => {
		const goal = this.data.goal;
		if (!goal) return;
		const won = this.data.posts.filter((one) => one.stats && one.at >= goal.since).reduce((sum, one) => sum + (one.stats!.follows ?? 0), 0);
		return { ...goal, won, left: Math.max(0, daysTo(goal.until)), steps: this.data.tasks.filter((one) => one.goal === goal.id).sort((a, b) => a.due - b.due) };
	});
	dropGoal() {
		this.#act('Se quitó el plan', () => {
			for (const one of this.data.tasks) delete one.goal;
			this.data.goal = undefined;
		});
	}
	/** Hasta dónde llega un bot con algo. Contestar en una red solo puede hacerlo la persona: eso siempre pasa por ella. */
	can = (id: string, deed: Deed): Permit => {
		const one = this.member(id);
		return one?.never?.includes(deed) ? 'no' : one?.alone?.includes(deed) && deed !== 'responder' ? 'solo' : 'pide';
	};
	permit(id: string, deed: Deed, to: Permit) {
		const one = this.member(id);
		if (!one) return;
		one.alone = [...(one.alone ?? []).filter((it) => it !== deed), ...(to === 'solo' ? [deed] : [])];
		one.never = [...(one.never ?? []).filter((it) => it !== deed), ...(to === 'no' ? [deed] : [])];
	}
	/** Lo que un bot quiere hacer, según lo que se le deje: lo hace, lo propone, o nada. */
	offer(one: Proposal, asks = false): Permit {
		const could = this.can(one.bot, deedOf(one));
		const may = asks && could === 'solo' ? 'pide' : could;
		if (may === 'solo') this.#act(`${this.nameOf(one.bot)} ${didOf[one.does]}`, () => this.#carry(one));
		if (may === 'pide' && !this.data.proposals.some((it) => it.id === one.id)) {
			// Lo mismo, dicho otra vez, ocupa el sitio de lo que aún no se había decidido.
			this.data.proposals = [...this.data.proposals.filter((it) => !instead(it, one)), one];
		}
		return may;
	}

	// Las automatizaciones: cuando pasa algo, un bot hace lo suyo, siempre con el permiso que tenga.
	recipe = (id?: string) => this.data.recipes.find((one) => one.id === id);
	automate(what: Pick<Recipe, 'bot' | 'when' | 'does'>, id?: string) {
		const had = this.recipe(id);
		if (had) Object.assign(had, what);
		else this.data.recipes.unshift({ ...what, id: fresh(), on: true, runs: [] });
	}
	unautomate(id: string) {
		this.#act('Se eliminó la automatización', () => (this.data.recipes = this.data.recipes.filter((one) => one.id !== id)));
	}
	#fire(when: Trigger, what: { piece?: Piece; comment?: Comment }) {
		for (const one of this.data.recipes) if (one.on && one.when === when && !this.bot(one.bot)?.paused) this.#perform(one, what);
	}
	/** La hace una vez, con algo que haya en el canal. Qué pasó. */
	tryOut(id: string): string {
		const one = this.recipe(id);
		if (!one) return '';
		const comment = this.waiting.find((it) => it.kind === one.when);
		return this.#perform(one, { piece: one.when === 'edicion' ? this.making.find((it) => it.stage === 'edicion') : (this.idle[0] ?? this.making.find((it) => it.stage === 'lista')), comment }) || 'Ahora mismo no hay nada con qué probarla';
	}
	/** Se lo pide al bot, en su conversación. Lo que él deje sigue sus permisos. */
	#perform(recipe: Recipe, { piece, comment }: { piece?: Piece; comment?: Comment }): string {
		const { bot, does } = recipe;
		const about = comment ? this.aboutOf('comentario', comment.id) : piece && this.aboutOf('pieza', piece.id);
		const what: Record<Action, string | undefined> = {
			programar: piece && `Busca cuándo sacar «${piece.title}» en sus redes.`,
			llenar: piece && `Mañana no sale nada. Busca a qué hora sacar «${piece.title}».`,
			adaptar: piece && `Escribe el texto de «${piece.title}» para cada una de sus redes.`,
			miniatura: piece && `Haz tres portadas distintas para «${piece.title}».`,
			responder: comment && `Prepara la respuesta para ${comment.who}.`,
			guardar: comment && `Saca una idea de video de lo que preguntó ${comment.who}.`,
			tarea: comment ? `Déjame una tarea por lo que escribió ${comment.who}.` : piece ? `Déjame la tarea que toca ahora con «${piece.title}».` : 'Mañana no sale nada. Déjame una tarea para arreglarlo.'
		};
		const text = what[does];
		if (!text || !this.member(bot)) return '';
		void this.ask(bot, text, about, { auto: true });
		recipe.runs = [...recipe.runs.slice(-9), { at: Date.now(), text }];
		return `Se lo pediste a ${this.nameOf(bot)}`;
	}
	/** Lo que hay que mirar cada poco: qué hora es, y si mañana no sale nada, una vez al día. */
	tick() {
		if (this.#left) return;
		this.now = Date.now();
		const gap = this.data.recipes.find((one) => one.on && one.when === 'hueco' && this.member(one.bot));
		if (gap && this.planner?.gaps(gap.bot) && heart.link === 'open' && this.making.length && !this.coming.some((one) => daysTo(one.at) === 1) && !gap.runs.some((one) => daysTo(one.at) === 0)) this.#fire('hueco', { piece: this.idle[0] });
	}

	// Lo que se habla con los bots: una conversación con cada uno, que es una sesión suya en botzcore. En un grupo, cada uno de los suyos tiene
	// la suya, y aquí se ven todas como una: a cada bot se le cuenta lo que dijeron los demás.
	/** A quién se le acaba de decir algo, y cuántas veces había acabado de contestar entonces: por conversación y bot. */
	#sent = $state<Record<string, number>>({});
	/** Por qué no se pudo decir algo en una conversación. */
	troubles = $state<Record<string, string | undefined>>({});
	group = (id?: string | null): Group | undefined => this.data.groups.find((one) => one.id === id);
	/** Lo hablado con un bot: a solas o, con `room`, en un grupo. */
	talkOf = (id: string, room = id): Talk | undefined => (room === id ? heart.talk(id, this.member(id)?.session) : heart.talkIn(id, this.group(room)?.sessions[id]));
	/** Lo que dejó a su hora: va en otra conversación de botzcore, y aquí se lee todo junto. */
	plannedOf = (id: string): Talk | undefined => heart.named(id, plannedName);
	#waits(id: string, room = id, talk = this.talkOf(id, room)) {
		const sent = this.#sent[`${room}/${id}`];
		return talk?.replying !== undefined || (sent !== undefined && (talk?.ended ?? 0) === sent);
	}
	/** Lo que hace ahora un bot en una conversación: si no se dice cuál, a solas con la persona. */
	doingOf = (id: string, room = id): Doing | undefined => {
		const talk = this.talkOf(id, room);
		if (!this.#waits(id, room, talk)) return;
		if (pendingIn(talk)) return { mood: 'waiting', words: 'Espera tu respuesta' };
		return talk?.replying ? { mood: 'talking', words: 'Escribiendo' } : talk?.spoken.at(-1)?.by === 'person' && talk.replying !== undefined ? { mood: 'thinking', words: 'Pensando' } : { mood: 'searching', words: 'Leyendo tu mensaje' };
	};
	/** Quién está con ello ahora en una conversación, y qué hace. */
	doingIn = (room: string): (Doing & { bot: string }) | undefined => {
		for (const bot of this.group(room)?.bots ?? [room]) {
			const now = this.doingOf(bot, room);
			if (now) return { ...now, bot };
		}
	};
	/** Lo que alguien pregunta en una conversación a mitad de lo que hace: no sigue hasta que se le conteste. */
	askedIn = (room: string): (Pending & { bot: string; session: string }) | undefined => {
		for (const bot of this.group(room)?.bots ?? [room]) for (const talk of [this.talkOf(bot, room), bot === room ? this.plannedOf(bot) : undefined]) {
			const open = pendingIn(talk);
			if (open) return { ...open, bot, session: talk!.session };
		}
	};
	/** Lo que hacen en la llamada los que están en ella. */
	voicing = $state.raw<{ bots: string[] } & Doing>();
	/** Lo que se le ve hacer a un bot, sea donde sea: hablar en una llamada, contestar a solas o en un grupo. */
	showing = (id: string): Doing | undefined => {
		const called = this.voicing?.bots.includes(id) ? this.voicing : undefined;
		if (called?.mood === 'conferring') return called;
		return this.doingOf(id) ?? this.data.groups.filter((one) => one.bots.includes(id)).map((one) => this.doingOf(id, one.id)).find(Boolean) ?? called;
	};
	troubleOf = (id: string) => this.troubles[id] ?? (this.group(id) ? undefined : this.talkOf(id)?.why);
	/** Lo dicho en una conversación de botzcore, como se lee aquí. */
	#linesOf(id: string, talk: Talk | undefined, planned = false): Line[] {
		let spoken = false;
		let note: Line | undefined;
		return (talk?.spoken ?? []).flatMap((it): Line[] => {
			const base = { at: it.at, session: talk!.session, ...(it.files?.length && { files: it.files }) };
			if (it.by === 'person') {
				const { text, mark } = heardFrom(it.text);
				spoken = !!mark.spoken;
				const line: Line = { ...base, id: mark.turn ?? it.id, by: 'yo', text: mark.note ? unheard : text, ...(mark.note && { note: true }), ...(mark.about && { about: mark.about }), ...(mark.auto && { auto: true }), ...(mark.handed && { handed: true }), ...(spoken && { spoken }) };
				note = mark.note ? line : undefined;
				return [line, ...saidIn(talk!.trail?.[it.id], it.at).map((one): Line => ({ id: one.id, at: one.at, session: talk!.session, by: one.by === 'bot' ? id : 'yo', text: plainly(one.text), ...(one.choices && { choices: one.choices }), ...(spoken && { spoken }) }))];
			}
			if (note?.text === unheard) note.text = noted(it.text) ?? unheard;
			if (silent(it.text)) return [];
			const task = this.planner?.taskOf(it.id) ?? (planned ? '' : undefined);
			const offers = this.data.proposals.filter((two) => two.id.startsWith(`${it.id}-`)).map((two) => two.id);
			const screen = wantsScreen(it.text);
			const { text: whole, choices } = choicesIn(it.text);
			const text = plainly(whole) || (screen ? 'Para seguir necesito mi pantalla.' : '');
			if (passed(text) && !offers.length) return [];
			return text || offers.length || it.pointed || it.files?.length ? [{ ...base, id: it.id, by: id, text: text || 'Te dejé esto.', ...(choices && { choices }), ...(task !== undefined && { task }), ...(screen && { screen }), ...(offers.length && { offers }), ...(it.pointed && { pointed: it.pointed }), ...(spoken && { spoken }) }] : [];
		});
	}
	#withCalls = (said: Line[], calls: Called[] = []): Line[] => (calls.length ? [...said, ...calls.map((one): Line => ({ id: one.id, at: one.at, by: 'yo', text: '', call: one.seconds }))].sort((a, b) => a.at - b.at) : said);
	readonly rooms = $derived.by((): Room[] => {
		const unread = (said: Line[], seen = 0) => said.filter((it) => it.by !== 'yo' && it.at > seen).length;
		const alone = this.data.team.map((one): Room => {
			const alone = this.#linesOf(one.id, this.talkOf(one.id));
			const planned = this.#linesOf(one.id, this.plannedOf(one.id), true).filter((it) => it.at > (one.emptied ?? 0));
			const said = this.#withCalls(planned.length ? [...alone, ...planned].sort((a, b) => a.at - b.at) : alone, one.calls);
			return { id: one.id, bots: [one.id], said, unread: unread(said, one.seen) };
		});
		const together = this.data.groups.map((one): Room => {
			const all = new Map<string, Line>();
			// Lo que la persona dijo a varios es una sola cosa, de cuando se la dijo al primero.
			for (const line of one.bots.flatMap((bot) => this.#linesOf(bot, this.talkOf(bot, one.id)))) {
				const had = all.get(line.id);
				// Lo que dice una nota basta con que lo escriba uno.
				const text = had?.note && line.text === unheard ? had.text : line.text;
				if (!had || had.at > line.at) all.set(line.id, { ...line, text });
				else if (had.text === unheard) all.set(line.id, { ...had, text });
			}
			const said = this.#withCalls([...all.values()].sort((a, b) => a.at - b.at), one.calls);
			return { id: one.id, name: one.name, bots: one.bots, said, unread: unread(said, one.seen) };
		});
		const last = (room: Room) => room.said.at(-1)?.at ?? this.group(room.id)?.since ?? 0;
		return [...alone, ...together].sort((a, b) => last(b) - last(a));
	});
	room = (id?: string | null) => this.rooms.find((one) => one.id === id);
	/** Lo que se lleva escrito de lo que se está contestando. */
	writingOf = (id: string) => {
		const now = this.doingIn(id);
		const text = plainly(this.talkOf(now?.bot ?? id, id)?.replying ?? '', true);
		return this.group(id) && 'paso'.startsWith(text.toLowerCase()) ? '' : text;
	};
	looked(id: string) {
		const [one, last] = [this.member(id) ?? this.group(id), this.room(id)?.said.findLast((it) => it.by !== 'yo')?.at];
		if (one && last && (one.seen ?? 0) < last) one.seen = last;
	}
	/** Junta a varios bots, o cambia un grupo que ya hay. Su id. */
	gather(name: string, bots: string[], id?: string): string {
		this.last = undefined;
		const had = this.group(id);
		if (had) return Object.assign(had, { name, bots }).id;
		const made: Group = { id: fresh(), name, bots, since: Date.now(), sessions: {} };
		this.data.groups.push(made);
		return made.id;
	}
	/** Con qué reaccionó la persona a un mensaje. */
	reactedTo = (line: string) => this.data.reacted.find((one) => one.id === line)?.emoji;
	react(line: string, emoji: string) {
		const had = this.reactedTo(line);
		this.data.reacted = [...this.data.reacted.filter((one) => one.id !== line).slice(-199), ...(had === emoji ? [] : [{ id: line, emoji }])];
	}
	/** Deja dicho que hubo una llamada, y cuánto duró. */
	called(id: string, seconds: number) {
		const one = this.member(id) ?? this.group(id);
		if (one) one.calls = [...(one.calls ?? []).slice(-19), { id: fresh(), at: Date.now(), seconds }];
	}

	/** Le dice algo a un bot en una conversación, con lo que necesita saber del canal. Si se le pudo decir. */
	async #tell(id: string, room: string, text: string, mark: Mark, files: Attached[], more: string[] = []): Promise<boolean> {
		const bot = this.bot(id);
		const own = this.member(id);
		if (!own || !bot) return false;
		const at = `${room}/${id}`;
		this.troubles[room] = undefined;
		this.#sent[at] = this.talkOf(id, room)?.ended ?? 0;
		try {
			const group = this.group(room);
			const session = group ? await heart.converse(id, groupName(group.name), group.sessions[id]) : await heart.converse(id, undefined, own.session);
			// Mientras se empezaba pudo juntarse con lo de otro sitio: se apunta en lo que hay ahora.
			const [now, them] = [this.member(id), this.group(room)];
			if (them) {
				if (them.sessions[id] !== session) them.sessions[id] = session;
			} else if (now && now.session !== session) now.session = session;
			this.#sent[at] = this.talkOf(id, room)?.ended ?? 0;
			await heart.say(id, session, compose(text, this.data, bot, (deed) => this.can(id, deed), mark, more), files);
			return true;
		} catch (error) {
			delete this.#sent[at];
			this.troubles[room] = error instanceof Error ? error.message : String(error);
			return false;
		}
	}
	/** A lo que la persona reaccionó de lo último que se le dijo: el bot no lo ve si no se le cuenta. */
	#liked = (said: Line[]): string[] =>
		said.slice(said.findLastIndex((one) => one.by === 'yo' && !one.call) + 1).flatMap((one) => {
			const emoji = this.reactedTo(one.id);
			return emoji ? [`La persona reaccionó con ${emoji} a «${one.text.replace(/\s+/g, ' ').slice(0, 120)}».`] : [];
		});
	/** Lo que dejó a su hora desde la última vez que se habló: en esta conversación no lo tiene, y la persona puede estar contestándole a eso. */
	#leftBy = (said: Line[]): string[] =>
		said.slice(said.findLastIndex((one) => one.by === 'yo' && !one.call) + 1).filter((one) => one.task !== undefined).slice(-3).map((one) => `Hiciste a su hora la tarea ${one.task ? `«${one.task.slice(0, 160)}» ` : ''}y dejaste dicho: ${one.text.replace(/\s+/g, ' ').slice(0, 600)}`);
	/** Le contesta a lo que preguntó en esa conversación. Si se pudo. */
	async answer(id: string, text: string): Promise<boolean> {
		const open = this.askedIn(id);
		if (!open || !text.trim()) return false;
		this.troubles[id] = undefined;
		return heart.guide(open.bot, open.session, open, text.trim()).then(() => true, (error: Error) => ((this.troubles[id] = error.message), false));
	}
	/** Le dice algo a un bot, o a un grupo. Si se pudo decir. */
	async ask(id: string, text: string, about?: About, more: Mark = {}, files: Attached[] = []): Promise<boolean> {
		const words = text.trim() || (about ? `Mira esto: «${about.title}». ¿Cómo lo ves?` : more.note ? 'Te mandé una nota de voz.' : files.length ? 'Mira esto.' : '');
		const mark = { ...(about && { about }), ...more };
		// Mientras espera una respuesta no atiende otra cosa: esto es un pedido, no lo que preguntó.
		const open = this.askedIn(id);
		if (open) return (this.troubles[id] = `${this.nameOf(open.bot)} te preguntó algo y espera tu respuesta. Contéstale primero.`), false;
		if (this.group(id)) return this.#round(id, words, mark, files);
		const said = this.room(id)?.said ?? [];
		return this.#tell(id, id, words, mark, files, [...this.#leftBy(said), ...this.#liked(said)]);
	}
	/** Le da a un bot los archivos que pidió de la carpeta de recursos, en la conversación en que lo hizo. */
	serve = (bot: string, room: string, text: string, files: Attached[], handed: number) => this.#tell(bot, room, text, { handed }, files);
	/** Cuál es la última vuelta de cada grupo: al empezar otra, o al pararlo, la de antes no sigue. */
	#rounds: Record<string, number> = {};
	/**
	 * En un grupo contestan por turnos: a quien se nombre o, si no, todos. Cada uno lee lo que dijeron los demás desde que habló, y si uno
	 * nombra a otro, a ese le toca después; hasta un tope, para que no sigan solos sin fin. Si se le pudo decir al primero.
	 */
	#round(id: string, text: string, mark: Mark, files: Attached[]): Promise<boolean> {
		const nth = (this.#rounds[id] = (this.#rounds[id] ?? 0) + 1);
		const turn = fresh();
		const bots = this.group(id)?.bots ?? [];
		const named = (said: string) => bots.filter((bot) => mentionPartsOf(said).some((one) => one.mention?.ref === bot) || said.includes(`@${this.nameOf(bot)}`));
		const turns = named(text).length ? named(text) : [...bots];
		const liked = this.#liked(this.room(id)?.said ?? []);
		return new Promise((done) => {
			void (async () => {
				let any = false;
				for (let at = 0; at < turns.length && at < bots.length + 4 && this.#rounds[id] === nth; at++) {
					const [bot, group, said] = [turns[at], this.group(id), this.room(id)?.said ?? []];
					if (!group) break;
					const since = said.slice(said.findLastIndex((one) => one.by === bot) + 1).filter((one) => one.id !== turn && !one.call);
					const others = group.bots.filter((one) => one !== bot).map((one) => ({ name: this.nameOf(one), does: this.bot(one)?.does ?? '' }));
					const did = await this.#tell(bot, id, text, { ...mark, turn }, files, [...among(group.name, others, since.map((one) => ({ who: one.by === 'yo' ? 'La persona' : this.nameOf(one.by), text: one.text })), !at || named(text).includes(bot)), ...liked]);
					any ||= did;
					if (at === 0) done(did);
					if (!did) continue;
					await this.#answered(bot, id);
					const talk = this.talkOf(bot, id);
					if (talk?.why) this.troubles[id] = `${this.nameOf(bot)}: ${talk.why}`;
					const answer = talk?.spoken.at(-1);
					if (answer?.by === 'bot') for (const next of named(plainly(answer.text))) if (next !== bot && !turns.slice(at + 1).includes(next)) turns.push(next);
				}
				done(any);
			})();
		});
	}
	/** Si un bot se quedó esperando su pantalla: lo pidió, y desde entonces ni él ni la persona han dicho más. */
	awaits = (id: string, line: Line): boolean => {
		if (!line.screen || this.doingOf(line.by, id)) return false;
		const said = this.room(id)?.said ?? [];
		return !said.slice(said.findIndex((one) => one.id === line.id) + 1).some((one) => !one.call && (one.by === 'yo' || one.by === line.by));
	};
	/** Le da su pantalla al bot que la pidió, y que siga con lo que estaba. Por qué no, si no se pudo. */
	async lend(id: string, bot: string): Promise<string | undefined> {
		const now = await heart.power(bot, this.talkOf(bot, id)?.session, true);
		if (typeof now !== 'string') return now.why;
		if (now === 'none') return `No se pudo activar la pantalla de ${this.nameOf(bot)}. Inténtalo otra vez`;
		void this.ask(id, this.group(id) ? `@${this.nameOf(bot)} ${given}` : given);
	}
	/** Espera a que un bot acabe de contestar. */
	async #answered(bot: string, room: string) {
		for (let tries = 0; tries < 4800 && this.#waits(bot, room); tries++) await pause(250);
	}
	async hush(id: string) {
		if (this.#rounds[id]) this.#rounds[id]++;
		for (const bot of this.group(id)?.bots ?? [id]) {
			const talk = this.talkOf(bot, id);
			if (talk && this.#waits(bot, id, talk)) await heart.stop(bot, talk.session).catch((error: Error) => (this.troubles[id] = error.message));
		}
	}
	/** Si a lo último que se le dijo no contestó, y se le puede pedir que lo haga. En un grupo no: los demás ya siguieron. */
	unanswered = (id: string): boolean => {
		const talk = this.group(id) ? undefined : this.talkOf(id);
		return !!talk?.why && talk.spoken.at(-1)?.by === 'person';
	};
	/** Que conteste a lo último que se le dijo. */
	async retry(id: string) {
		const talk = this.talkOf(id);
		if (!talk || !this.unanswered(id)) return;
		this.troubles[id] = undefined;
		this.#sent[`${id}/${id}`] = talk.ended;
		try {
			await heart.retry(id, talk.session);
		} catch (error) {
			delete this.#sent[`${id}/${id}`];
			this.troubles[id] = (error as Error).message;
		}
	}
	/** Vacía una conversación: sigue siendo la misma, desde cero, y botzcore guarda lo dicho en su papelera. Con `ends`, la quita. */
	async leave(id: string, ends = false) {
		const group = this.group(id);
		if (this.#rounds[id]) this.#rounds[id]++;
		for (const bot of group?.bots ?? [id]) {
			const session = this.talkOf(bot, id)?.session;
			if (session) {
				await this.planner?.rescue(bot, session);
				await (ends ? heart.end(bot, session) : heart.clear(bot, session));
			}
			delete this.#sent[`${id}/${bot}`];
		}
		if (group) Object.assign(group, { seen: undefined, calls: undefined });
		const one = this.member(id);
		if (one) {
			one.seen = one.calls = undefined;
			one.emptied = Date.now();
		}
		this.troubles[id] = undefined;
	}
	/** Quita un grupo, con lo que se habló en él. */
	async disband(id: string) {
		await this.leave(id, true);
		this.last = undefined;
		this.data.groups = this.data.groups.filter((one) => one.id !== id);
	}
	/** Atiende lo que los bots han dicho y no se había atendido, también lo que dijeron con Autoviral cerrada. */
	attend() {
		if (this.#left) return;
		for (const one of this.data.team) {
			const core = heart.bot(one.id);
			if (core && core.name !== one.name) one.name = core.name;
			// Lo de todas sus conversaciones a la vez: hasta dónde se ha atendido es una sola cuenta.
			const talks = [one.id, ...this.data.groups.filter((it) => it.bots.includes(one.id)).map((it) => it.id)].flatMap((room) => {
				const talk = this.talkOf(one.id, room);
				return talk ? [{ room, talk }] : [];
			});
			const planned = this.plannedOf(one.id);
			if (planned) talks.push({ room: one.id, talk: planned });
			if (!talks.length || talks.some((it) => !it.talk.read)) continue;
			const since = one.heard ?? 0;
			for (const { room, talk } of talks) this.#attend(one, room, talk, since);
		}
		const now = this.helping;
		if (now && !this.#waits(now.bot)) this.helping = undefined;
	}

	#attend(one: Member, room: string, talk: Talk, since: number) {
		let mark: Mark = {};
		let asked = '';
		let prompted = false;
		for (const said of talk.spoken) {
			if (said.by === 'person') {
				({ text: asked, mark } = heardFrom(said.text));
				prompted = true;
				continue;
			}
			// Lo que dice sin que se le acabe de hablar es lo de una hora: no va con lo último que se le pidió.
			if (!prompted) [mark, asked] = [{}, ''];
			const alone = !prompted;
			prompted = false;
			if (said.at <= since) continue;
			one.heard = Math.max(one.heard ?? 0, said.at);
			const focus = mark.studio ?? (mark.about?.kind === 'pieza' ? mark.about.id : undefined);
			const { hooks, proposals, looks, saves, pictures, covers, figures } = offered(said.text, { id: said.id, bot: one.id, at: said.at }, this.data, focus);
			const here = mark.studio && this.helping?.bot === one.id && this.helping.piece === mark.studio;
			const hinted = here ? this.#hint(mark.studio!, { bot: one.id, asked, words: wantsScreen(said.text) ? `${plainly(said.text)} Actívasela en su chat.`.trim() : plainly(said.text) || 'Mira a ver qué te parece.' }, hooks, proposals) : undefined;
			// Lo que se le pidió en el estudio y se ve allí, ya está leído.
			if (here && !wantsScreen(said.text)) one.seen = Math.max(one.seen ?? 0, said.at);
			// Entrar en una red es de la persona, que está delante: lo que se dejó pensado a otra hora no lo empieza al abrir.
			for (const it of proposals) if (it !== hinted) this.offer(it, alone && it.does === 'red');
			if (figures.posts.length || figures.crowd.length) this.#reckon(one.id, said.id, said.at, figures);
			for (const it of covers) {
				const idea = this.idea(it.idea);
				if (idea) idea.cover = it.cover;
			}
			// Mirar una y otra vez sin acabar no lleva a nada: a la tercera seguida, ya no.
			const more = !alone && (mark.handed ?? 0) < 3 ? looks : [];
			if (more.length || saves.length || pictures.length) this.bringer?.({ bot: one.id, room, session: talk.session, said, handed: mark.handed ?? 0, looks: more, saves, pictures });
		}
	}

	// El bot que ayuda en el Estudio: se le pide algo sobre la pieza y lo que ofrece se usa con un toque.
	hints = $state<Record<string, Hint>>({});
	helping = $state.raw<{ piece: string; bot: string }>();
	async help(id: string, bot: string, asked: string, note?: Attached) {
		if (!this.piece(id) || this.helping) return;
		if (this.askedIn(bot)) return void (await this.ask(bot, asked));
		delete this.hints[id];
		this.helping = { piece: id, bot };
		if (!(await this.ask(bot, asked, undefined, { studio: id, ...(note && { note: true }) }, note && [note]))) this.helping = undefined;
	}
	/** Lo que se enseña en el estudio de lo que contestó. Cuál de las propuestas va ahí, y ya no aparte. */
	#hint(id: string, base: Pick<Hint, 'bot' | 'asked' | 'words'>, hooks: string[], proposals: Proposal[]): Proposal | undefined {
		const one = proposals.find((it) => (it.does === 'guion' || it.does === 'textos' || it.does === 'portada') && it.piece === id);
		if (one?.does === 'guion') this.hints[id] = { ...base, kind: 'guion', script: one.script, hook: one.hook };
		else if (one?.does === 'textos') this.hints[id] = { ...base, kind: 'textos', versions: one.versions };
		else if (one?.does === 'portada') this.hints[id] = { ...base, kind: 'portadas', covers: one.covers };
		else if (hooks.length) this.hints[id] = { ...base, kind: 'ganchos', hooks };
		else this.hints[id] = { ...base, kind: 'dicho' };
		return one;
	}
	/** Se queda con lo que ofreció. */
	accept(id: string, hook?: string, cover?: Cover) {
		const [piece, hint] = [this.piece(id), this.hints[id]];
		if (!piece || !hint) return;
		this.#act(`Cambió «${piece.title}»`, () => {
			if (hint.kind === 'ganchos' && hook) {
				if (piece.script[0] && piece.script[0].say === piece.hook) piece.script[0].say = hook;
				if (piece.hook) piece.hooks = [...piece.hooks.filter((one) => one !== hook), piece.hook];
				piece.hook = hook;
			}
			if (hint.kind === 'portadas' && cover) piece.cover = $state.snapshot(cover) as Cover;
			if (hint.kind === 'guion') {
				piece.script = $state.snapshot(hint.script) as Beat[];
				if (hint.hook) piece.hook = hint.hook;
			}
			if (hint.kind === 'textos') piece.versions = woven(piece.versions, $state.snapshot(hint.versions) as Version[]);
		});
		delete this.hints[id];
	}
	decline(id: string) {
		delete this.hints[id];
	}
	/** Lo que se le señala a un bot de una pieza, un comentario, una idea o algo publicado. */
	aboutOf(kind: About['kind'], id: string): About | undefined {
		const piece = kind === 'pieza' || kind === 'salida' ? this.piece(id) : undefined;
		if (piece) {
			const one = this.outcomeOf(id);
			return { kind, id, title: piece.title, said: [one ? `${brief(one.views)} vistas, ${times(one.times)} tu media` : `En ${stageName(piece.stage)}`, ...(piece.hook ? [`Gancho: ${piece.hook}`] : [])] };
		}
		const comment = kind === 'comentario' ? this.comment(id) : undefined;
		if (comment) return { kind, id, title: `${comment.who} en ${comment.net}`, said: [comment.text] };
		const idea = kind === 'idea' ? this.idea(id) : undefined;
		if (idea) return { kind, id, title: idea.title, said: idea.why ? [idea.why] : [] };
	}
}

export const desk = new Desk();
