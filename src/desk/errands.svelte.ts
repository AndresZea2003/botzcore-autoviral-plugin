import { alone, pendingIn } from '../shell/asked';
import { heart } from '../shell/heart.svelte';
import { motor, Refused } from '../shell/motor.svelte';
import { pause } from '../shell/pace';
import { desk } from './desk.svelte';
import { heard, opening, unseen, type End } from './errand';
import { nets } from './nets.svelte';
import type { Errand, Net, Way } from './types';

// Los encargos de los bots dentro de las redes: uno cada vez, porque en cada proyecto hay un solo navegador. Va en una conversación aparte con
// el bot, que se quita al acabar: lo que lee de las páginas no se mezcla con lo que habla con la persona.

/** Lo que el programa cuenta de cómo quedó la página, o por qué paró. */
type Seen = { seen?: string; url?: string; title?: string; note?: string; out?: boolean; held?: boolean; changed?: boolean; went?: 'si' | 'no' | 'duda'; drafts?: string[]; ask?: Asked };
/** Lo que espera el visto bueno: qué se va a pulsar, con qué escrito, y una imagen de cómo está. `sends`, si se sabe que con eso sale algo. */
export type Asked = { label: string; sends: boolean; drafts: string[]; url: string; shot?: string; file?: string };
export type What = { net: Net; bot: string; ask: string; file?: File; /** Lo que con eso queda publicado o contestado. */ post?: string; comment?: string };
type Now = What & { id: string; way: Way; phase: 'entrando' | 'pensando' | 'haciendo' | 'espera' | 'tuyo'; title?: string; sent: number };

const conversation = 'Autoviral: redes';
/** Con cuántas contestaciones del bot se corta: algo no va. */
const most = 40;
const left = 'autoviral:encargo';
class Stopped extends Error {}

class Errands {
	now = $state<Now>();
	asked = $state.raw<Asked>();
	/** Cómo acabó el último, hasta que la persona lo vea. */
	last = $state.raw<Errand>();
	#answer?: (yes: boolean) => void;
	#stopped = false;
	/** El que se cortó al recargar esta página. */
	#cut = $state('');
	#session?: { bot: string; id: string };

	get busy() {
		return !!this.now;
	}
	/** Uno que se empezó en otra ventana o aparato, o que se quedó a medias al cerrarla. El programa lo suelta solo al cuarto de hora. */
	get elsewhere() {
		const one = desk.data.running;
		return one && one.id !== this.now?.id && one.id !== this.#cut && desk.now - one.at < 15 * 60_000 ? one : undefined;
	}
	/** Lo para, esté donde esté: quien lo llevara se entera al dar el paso siguiente. */
	async free(): Promise<void> {
		const one = desk.data.running;
		if (one) await motor.ask('end', { errand: one.id });
		desk.data.running = undefined;
	}
	/** Lo que hizo la persona mientras: se para, y lo que hubiera a medias no sigue. */
	stop() {
		if (!this.now) return;
		this.#stopped = true;
		this.#answer?.(false);
		if (this.#session) void heart.stop(this.#session.bot, this.#session.id).catch(() => undefined);
	}
	decide(yes: boolean) {
		this.#answer?.(yes);
	}
	/** Al volver a esta página: si se fue con un encargo a medias, se suelta el navegador. */
	begin() {
		const id = sessionStorage.getItem(left);
		if (!id || this.now) return;
		// Se deja apuntado cuál era: si se recarga otra vez antes de guardarse, se vuelve a soltar.
		this.#cut = id;
		if (desk.data.running?.id === id) desk.data.running = undefined;
		void motor.ask('end', { errand: id }).catch(() => undefined);
	}

	/** Empieza uno. Falla enseguida, dicho para la persona, si no se puede. */
	start(what: What): void {
		if (this.now || this.elsewhere) throw new Error('Ya hay un bot trabajando en tus redes. Espera a que acabe, o páralo.');
		const login = nets.of(what.net);
		if (login?.state !== 'in') throw new Error(`Primero entra en ${what.net}, en «Tus redes».`);
		if (!desk.member(what.bot)) throw new Error('Ese bot ya no está en tu equipo.');
		this.now = { ...what, id: crypto.randomUUID(), way: login.way, phase: 'entrando', sent: 0 };
		[this.asked, this.last, this.#stopped] = [undefined, undefined, false];
		desk.data.running = { id: this.now.id, net: what.net, bot: what.bot, at: Date.now() };
		void this.#run(this.now, what);
	}
	async #run(now: Now, what: What) {
		const { id, net, bot, ask } = now;
		let end: Errand['end'] = 'hecho';
		let said = '';
		try {
			sessionStorage.setItem(left, id);
			if (what.file) await motor.send('file', { errand: id, name: what.file.name }, what.file);
			said = (await this.#work(now, what)).said || 'Terminó.';
			if (now.sent < 0) end = 'duda';
			// Lo que cuenta un bot no prueba nada: si no se vio salir, se dice.
			else if (!now.sent && (what.post || what.comment)) said = `No salió nada en ${net}. ${said}`;
		} catch (wrong) {
			end = wrong instanceof Stopped ? 'parado' : now.sent < 0 ? 'duda' : 'fallo';
			said = wrong instanceof Stopped ? (now.sent ? 'Lo paraste. Lo que ya había salido, salió.' : 'Lo paraste.') : wrong instanceof Error ? wrong.message : String(wrong);
		}
		if (end === 'duda') said = `No se sabe si salió: míralo en ${net} antes de repetirlo. ${said}`.trim();
		sessionStorage.removeItem(left);
		void motor.ask('end', { errand: id }).catch(() => undefined);
		if (desk.data.running?.id === id) desk.data.running = undefined;
		if (this.#session) void heart.end(this.#session.bot, this.#session.id).catch(() => undefined);
		this.#session = undefined;
		const one: Errand = { id, net, bot, at: Date.now(), asked: ask.length > 300 ? `${ask.slice(0, 299)}…` : ask, end, said };
		desk.data.errands = [...desk.data.errands.slice(-14), one];
		[this.now, this.asked, this.last, this.#answer] = [undefined, undefined, one, undefined];
	}
	#alive() {
		if (this.#stopped) throw new Stopped();
	}

	async #work(now: Now, what: What): Promise<End> {
		const { id, net, bot, way } = now;
		let page = await motor.ask<Seen>('begin', { net, way, errand: id }, 120_000);
		if (page.out) throw this.#out(net);
		this.#alive();
		const session = await heart.converse(bot, conversation);
		this.#session = { bot, id: session };
		let next = opening({ net, way, ask: what.ask, file: what.file?.name }, desk.data, this.#told(now, page));
		for (let turn = 0, lost = 0; turn < most; turn++) {
			now.phase = 'pensando';
			const got = heard(await this.#reply(bot, session, next));
			this.#alive();
			if ('end' in got) {
				this.#bring(now, got.end);
				return got.end;
			}
			if ('lost' in got) {
				if (++lost > 2) return { said: got.lost, comments: [], stats: [] };
				next = 'No venía ningún paso que Autoviral entienda. Contesta solo con el bloque: los pasos que siguen, o {"fin":"…"} si ya acabaste.';
				continue;
			}
			now.phase = 'haciendo';
			page = await this.#does(now, what, 'step', { steps: got.steps });
			next = this.#told(now, page);
		}
		throw new Error('El bot dio demasiadas vueltas sin acabar, y se paró.');
	}
	/** Da los pasos, y espera a la persona donde haga falta. */
	async #does(now: Now, what: What, does: 'step' | 'yes' | 'no', said: object = {}): Promise<Seen> {
		let page: Seen;
		try {
			page = await motor.ask<Seen>(does, { errand: now.id, ...said }, 150_000);
		} catch (wrong) {
			// Se cortó con algo a punto de salir: no se sabe si salió.
			if (!(wrong instanceof Refused) && (does === 'yes' || now.way === 'solo')) now.sent = -1;
			throw wrong;
		}
		this.#alive();
		if (page.went) this.#sent(now, what, page);
		if (page.out) throw this.#out(now.net);
		if (page.held) {
			// La persona tiene el navegador en la mano: se sigue cuando lo devuelva.
			now.phase = 'tuyo';
			while (page.held) {
				await pause(1500);
				this.#alive();
				page = await motor.ask<Seen>('step', { errand: now.id, steps: [] });
			}
			now.phase = 'haciendo';
			if (page.out) throw this.#out(now.net);
			return { ...page, note: 'Tu persona tomó el control un momento y no se dio ningún paso de los que pediste. Así está la página ahora.' };
		}
		if (page.ask) {
			now.phase = 'espera';
			this.asked = page.ask;
			const yes = await new Promise<boolean>((done) => (this.#answer = done));
			[this.asked, this.#answer] = [undefined, undefined];
			this.#alive();
			now.phase = 'haciendo';
			return this.#does(now, what, yes ? 'yes' : 'no');
		}
		return page;
	}
	/** Algo se mandó: se apunta si se vio salir. */
	#sent(now: Now, what: What, page: Seen) {
		if (page.went !== 'si') return void (now.sent = page.went === 'duda' ? -1 : now.sent);
		if (now.sent >= 0) now.sent++;
		if (now.sent !== 1) return;
		if (what.post) desk.published(what.post, now.bot);
		if (what.comment) desk.answered(what.comment, now.bot, page.drafts?.[0] ?? '');
	}
	#out(net: Net): Error {
		nets.set(net, 'lost');
		return new Error(`${net} cerró la sesión. Vuelve a entrar en «Tus redes».`);
	}
	#told(now: Now, page: Seen): string {
		if (page.title) now.title = page.title;
		return [page.note, page.seen].filter(Boolean).join('\n\n');
	}
	/** Le dice algo al bot y espera lo que contesta. */
	async #reply(bot: string, session: string, text: string): Promise<string> {
		const ended = heart.talkIn(bot, session)?.ended ?? 0;
		const before = heart.talkIn(bot, session)?.spoken.length ?? 0;
		await heart.say(bot, session, text);
		let told = '';
		for (const until = Date.now() + 8 * 60_000; Date.now() < until; await pause(250)) {
			this.#alive();
			const talk = heart.talkIn(bot, session);
			if (!talk) throw new Error('La conversación con el bot se cerró.');
			// Aquí no hay nadie que le conteste: que siga con lo que sabe.
			const open = pendingIn(talk);
			if (open && open.id !== told) {
				told = open.id;
				await heart.guide(bot, session, open, alone).catch(() => undefined);
			}
			if (talk.ended <= ended || talk.replying !== undefined) continue;
			if (talk.why) throw new Error(talk.why);
			return talk.spoken.slice(before).filter((one) => one.by === 'bot').map((one) => one.text).join('\n');
		}
		throw new Error('El bot tardó demasiado en contestar.');
	}
	/** Lo que trae de la red entra en su sitio. */
	#bring({ net }: Now, end: End) {
		for (const one of unseen(net, end.comments, desk.data.comments)) desk.receive({ net, who: one.who, text: one.text, kind: one.kind, ...(one.private && { private: true }) });
		for (const one of end.stats) {
			const post = desk.data.posts.find((it) => it.net === net && it.done && it.id.startsWith(one.post));
			if (post) desk.note(post.id, { ...one.stats, ...(post.stats?.kept !== undefined && { kept: post.stats.kept }) });
		}
	}
}

export const errands = new Errands();
desk.sender = {
	busy: () => errands.busy,
	start: (what) => {
		try {
			errands.start(what);
		} catch (wrong) {
			errands.last = { id: crypto.randomUUID(), net: what.net, bot: what.bot, at: Date.now(), asked: what.ask, end: 'fallo', said: (wrong as Error).message };
		}
	}
};
