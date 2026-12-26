import { untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { heart, plannedName, words } from '../shell/heart.svelte';
import { places } from '../shell/places.svelte';
import { desk } from './desk.svelte';
import { gapTask, jobOf, next, noted, noteMark, noteOf, onSchedule, ours, planOf, ruleMark, type Entry, type Job, type Rhythm, type What } from './plans';
import type { Recipe } from './types';

// Lo que los bots hacen a una hora es la agenda de botzcore: allí se guarda, se ve y se hace, también con Autoviral cerrada. Aquí se enseña lo
// que hay en ella y se cambia, sin guardar otra copia. Lo que un bot deja llega a su chat como cualquier otra cosa que diga (desk.attend).

type View = { desktop: boolean; entries: Entry[] };
type Note = { key: string; revision: string; text: string };

/** Por qué botzcore no lo hizo, en palabras de la persona. */
const refusal = (why: string): string =>
	why === 'stale' ? 'Esta tarea acaba de cambiar en botzcore. Mírala y vuelve a intentarlo.'
	: why === 'unfit' ? 'Este bot ya tiene demasiadas tareas pendientes. Quita alguna antes.'
	: why === 'unsaid' ? 'botzcore no aceptó el texto o las fechas. Revísalos.'
	: why === 'denied' ? 'botzcore no deja programarle esto a este bot desde aquí. Mira en botzcore en qué máquina contesta y qué acceso tiene.'
	: why === 'busy' ? 'La está haciendo ahora: espera a que termine.'
	: why === 'elsewhere' ? 'La agenda de botzcore no está disponible en la máquina que guarda este proyecto.'
	: words(why);
const live = (one: Job) => one.state !== 'acabada';

class Agenda {
	/** Si botzcore las lleva aquí. Sin saberse aún, nada. */
	works = $state<boolean>();
	readonly #views = new SvelteMap<string, View>();
	readonly #looked = new Map<string, number>();
	/** Cuántas veces se le ha pedido algo a cada bot: lo que contesta una petición vieja no vale. */
	readonly #turns = new Map<string, number>();
	readonly #busy = new Set<string>();
	readonly #notes = new Map<string, { note?: Note; text: string; at: number }>();
	/** Cuándo se repasó el canal para la memoria de cada bot. */
	readonly #weighed = new Map<string, number>();
	#stopped = true;

	readonly #all = $derived(desk.data.team.flatMap(({ id }) => (this.#views.get(id)?.entries ?? []).filter(ours).map((one) => jobOf(id, one))));
	/** Lo que les queda por hacer, lo que toca antes primero y lo parado al final. */
	readonly jobs = $derived(this.#all.filter(live).sort((a, b) => Number(a.state === 'pausa') - Number(b.state === 'pausa') || a.at - b.at));
	/** Lo último que acabó. */
	readonly ended = $derived(this.#all.filter((one) => !live(one)).sort((a, b) => b.at - a.at).slice(0, 5));
	job = (id?: string): Job | undefined => this.#all.find((one) => one.id === id);
	/** Si un bot tiene escritorio propio: allí lo programado se hace de verdad, no solo se escribe. */
	desktop = (bot: string): boolean => !!this.#views.get(bot)?.desktop;
	/** Si lo que deja se lee en su chat de aquí, o se programó en otra conversación de botzcore. */
	here = (job: Job): boolean => this.#own(job.bot).includes(job.session);

	begin(): () => void {
		this.#stopped = false;
		desk.planner = { taskOf: this.#taskOf, gaps: (bot) => this.works === false || (!!this.works && this.desktop(bot)), rescue: this.#rescue, dismiss: this.#dismiss };
		const stop = heart.onAgenda((bot) => void (desk.member(bot) && this.#look(bot).catch(() => undefined)));
		const timer = setInterval(() => untrack(() => this.#step()), 1500);
		return () => {
			this.#stopped = true;
			clearInterval(timer);
			stop();
		};
	}
	#taskOf = (message: string): string | undefined => {
		for (const { entries } of this.#views.values()) for (const one of entries) if (one.message === message) return one.plan.task;
	};
	#step() {
		if (this.#stopped || heart.link !== 'open' || desk.phase !== 'ready') return;
		if (!heart.hasAgenda) return void (this.works = false);
		for (const { id } of desk.data.team) {
			if (this.#busy.has(id) || !heart.bot(id)) continue;
			this.#busy.add(id);
			void this.#tend(id).catch(() => undefined).finally(() => this.#busy.delete(id));
		}
		for (const { id, rules } of heart.bots) {
			if (desk.member(id) || this.#busy.has(id) || !rules.includes(ruleMark)) continue;
			this.#busy.add(id);
			void this.#part(id).catch(() => undefined).finally(() => setTimeout(() => this.#busy.delete(id), 5000));
		}
	}

	async #ask(bot: string, change: { kind: string; [more: string]: unknown }): Promise<View> {
		const turn = (this.#turns.get(bot) ?? 0) + 1;
		this.#turns.set(bot, turn);
		const got = await heart.agenda<View>(bot, change);
		if ('refused' in got) {
			if (change.kind === 'list' && got.refused !== 'away' && (got.refused === 'elsewhere' || this.works === undefined)) this.works = false;
			throw new Error(refusal(got.refused));
		}
		this.works = true;
		if (this.#turns.get(bot) === turn && !this.#stopped) this.#views.set(bot, got.said);
		return got.said;
	}
	#look(bot: string): Promise<View> {
		this.#looked.set(bot, Date.now());
		// Si no contesta, se le pregunta otra vez dentro de poco.
		return this.#ask(bot, { kind: 'list' }).catch((why) => {
			this.#looked.set(bot, Date.now() - 37_000);
			throw why;
		});
	}
	/** La entrada como está ahora en botzcore. */
	async #entry(job: Pick<Job, 'id' | 'bot'>): Promise<Entry> {
		const one = (this.#views.get(job.bot) ?? (await this.#look(job.bot))).entries.find((it) => it.id === job.id);
		if (!one) throw new Error('Esta tarea ya no está en botzcore.');
		return one;
	}
	async #act(job: Pick<Job, 'id' | 'bot'>, kind: string): Promise<void> {
		await this.#ask(job.bot, { kind, version: (await this.#entry(job)).version });
	}

	/** Programa una tarea, o cambia la que se dice. Su id. */
	async plan(what: What, id?: string): Promise<string> {
		if (heart.link !== 'open') throw new Error(words('away'));
		if (!heart.hasAgenda) throw new Error('Tu botzcore no tiene agenda. Actualízalo para programar tareas.');
		const had = this.job(id);
		const view = await this.#look(what.bot);
		const entry = had?.bot === what.bot ? view.entries.find((one) => one.id === had.id) : undefined;
		if (had?.bot === what.bot && !entry) throw new Error('Esta tarea ya no está en botzcore.');
		// Con escritorio y sin él son trabajos distintos: no se cambia uno por otro, se hace de nuevo.
		const keeps = entry && entry.desktop === view.desktop ? entry : undefined;
		const before = new Set(view.entries.map((one) => one.id));
		const session = keeps?.session ?? (await heart.converse(what.bot, plannedName));
		const now = await this.#ask(what.bot, { kind: view.desktop ? 'desktop' : 'save', session, version: keeps?.version ?? null, plan: planOf(what) });
		const made = keeps ? now.entries.find((one) => one.id === keeps.id) : now.entries.find((one) => !before.has(one.id) && one.plan.task === what.task.trim().slice(0, 2000));
		if (!made) throw new Error('botzcore no confirmó la tarea. Mira si quedó antes de repetirla.');
		if (had && !keeps) await this.#act(had, live(had) ? 'cancel' : 'remove');
		// Mientras se hacía pudo cambiar el equipo: su memoria se pone en la próxima vuelta.
		return made.id;
	}
	hold = (job: Job, paused: boolean): Promise<void> => {
		const one = desk.member(job.bot);
		if (one?.rested) one.rested = one.rested.filter((id) => id !== job.id);
		return this.#act(job, paused ? 'pause' : 'resume');
	};
	/** Que la haga ya, sin mover cuándo le toca. Las de escritorio, botzcore no las adelanta. */
	run = (job: Job): Promise<void> => this.#act(job, 'run');
	/** La quita. Devuelve cómo volver a ponerla. */
	async drop(job: Job): Promise<(() => Promise<unknown>) | undefined> {
		await this.#act(job, live(job) ? 'cancel' : 'remove');
		const { bot, task, rhythm, minutes, until, notify } = job;
		if (!live(job)) return;
		return async () => {
			const at = next(job);
			if (!at) throw new Error('Su hora ya pasó. Prográmala de nuevo.');
			const id = await this.plan({ bot, task, rhythm, at, minutes, until, notify });
			if (job.state === 'pausa') await this.#act({ id, bot }, 'pause');
		};
	}
	/** Al vaciar un chat, botzcore borra lo que se programó en él: antes se pasa a la conversación de las tareas. */
	#rescue = async (bot: string, session: string): Promise<void> => {
		if (!heart.hasAgenda || this.works === false) return;
		const { entries } = await this.#look(bot);
		for (const entry of entries.filter((one) => one.session === session && ours(one) && ['active', 'paused'].includes(one.phase))) {
			const job = jobOf(bot, entry);
			const at = next(job);
			if (at) await this.#copy({ ...job, at }, entry.phase === 'paused');
		}
	};
	async #copy(what: What, paused: boolean): Promise<void> {
		const { bot, task, rhythm, at, minutes, until, notify } = what;
		const id = await this.plan({ bot, task, rhythm, at, minutes, until, notify });
		if (paused) await this.#act({ id, bot }, 'pause');
	}

	/** Lo que hay que hacer de vez en cuando con lo de un bot. */
	async #tend(bot: string) {
		if (Date.now() - (this.#looked.get(bot) ?? 0) > 45_000) await this.#look(bot);
		if (!this.works || this.#stopped) return;
		// Con varias pestañas abiertas, una basta.
		const does = async () => {
			await this.#bring(bot);
			await this.#rest(bot);
			await this.#remember(bot);
		};
		if (navigator.locks) await navigator.locks.request(`autoviral:agenda:${bot}`, { ifAvailable: true }, async (lock) => void (lock && (await does())));
		else await does();
	}

	/**
	 * «Cuando mañana no sale nada» lo miraba Autoviral, abierta: pasa a la agenda una vez, como una tarea de cada tarde. En un bot con escritorio
	 * no: allí se haría con herramientas de verdad, y eso no es lo que la persona pidió. Las de un proyecto ajeno, cuando entre su dueño.
	 */
	async #bring(bot: string) {
		if (this.desktop(bot) || places.known?.joined.some((one) => one.id === places.at)) return;
		for (const one of desk.data.recipes.filter((it) => it.bot === bot && it.when === 'hueco')) {
			const task = gapTask(one.does);
			const at = next({ rhythm: 'daily', at: new Date().setHours(18, 0, 0, 0) })!;
			// Si ya se registró y no dio tiempo a apuntarlo, es esa.
			const twins = async () => (await this.#look(bot)).entries.filter((it) => ours(it) && it.plan.task === task && ['active', 'paused', 'running'].includes(it.phase));
			if (!(await twins()).length) {
				await this.#copy({ bot, task, rhythm: 'daily', at, notify: false }, !one.on);
				// Otro equipo pudo pasarla a la vez: los dos se quedan con la misma.
				for (const extra of (await twins()).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(1)) await this.#act({ id: extra.id, bot }, 'cancel').catch(() => undefined);
			}
			desk.data.recipes = desk.data.recipes.filter((it: Recipe) => it.id !== one.id);
		}
	}

	/** Al que se saca del equipo se le para lo suyo del canal (#part). Se apunta qué, por si la persona se arrepiente. */
	#dismiss = (bot: string): void => {
		const member = desk.member(bot);
		const own = this.#own(bot);
		const going = (this.#views.get(bot)?.entries ?? []).filter((one) => ours(one) && own.includes(one.session) && one.phase === 'active').map((one) => one.id);
		if (member && going.length) member.rested = [...new Set([...(member.rested ?? []), ...going])];
	};
	#own = (bot: string): (string | undefined)[] => [desk.plannedOf(bot)?.session, desk.talkOf(bot)?.session];
	/** Ya no es del equipo: deja lo que hacía a su hora para el canal, y se le quita lo que Autoviral le puso. Lo que tenga en otros chats sigue. */
	async #part(bot: string) {
		if (!heart.hasAgenda) return;
		const own = [heart.named(bot, plannedName)?.session, heart.talk(bot)?.session];
		const { entries } = await this.#look(bot);
		for (const one of entries.filter((it) => ours(it) && own.includes(it.session) && it.phase === 'active')) {
			if (desk.member(bot)) return;
			await this.#act({ id: one.id, bot }, 'pause');
		}
		if (desk.member(bot) || entries.some((it) => ours(it) && own.includes(it.session) && it.phase === 'running')) return;
		const got = await heart.mind<{ notes: Note[] }>(bot, { kind: 'list' });
		for (const note of 'said' in got ? got.said.notes.filter((one) => one.text.startsWith(noteMark)) : []) await heart.mind(bot, { kind: 'remove', key: note.key, revision: note.revision });
		this.#notes.delete(bot);
		await heart.rule(bot, (heart.bot(bot)?.rules ?? '').split('\n').filter((one) => !one.trim().startsWith(ruleMark)).join('\n').trim());
	}

	/** Un bot en pausa no hace lo programado: se para también en botzcore, y sigue al reanudarlo. */
	async #rest(bot: string) {
		const member = desk.member(bot);
		if (!member) return;
		for (const { id, phase } of (this.#views.get(bot)?.entries ?? []).filter(ours)) {
			const rested = !!member.rested?.includes(id);
			if (member.paused && phase === 'active') {
				await this.#act({ id, bot }, 'pause');
				if (!rested) member.rested = [...(member.rested ?? []), id];
			} else if (!member.paused && rested) {
				if (phase === 'paused') await this.#act({ id, bot }, 'resume');
				member.rested = member.rested!.filter((it) => it !== id);
			}
		}
		if (member.rested && !member.rested.length) member.rested = undefined;
	}

	/** Le lleva al bot, en una memoria suya, cómo va el canal, y en sus reglas, cómo usarla: es lo que tiene cuando le toca y Autoviral está cerrada. */
	async #remember(bot: string) {
		const member = desk.member(bot);
		const core = heart.bot(bot);
		if (!heart.hasMind || !member || !core) return;
		const own = this.#own(bot);
		const needs = (this.#views.get(bot)?.entries ?? []).some((one) => ours(one) && own.includes(one.session) && ['active', 'paused', 'running'].includes(one.phase));
		const lines = core.rules.split('\n');
		const wanted = [...lines.filter((one) => !one.trim().startsWith(ruleMark)), ...(needs ? [onSchedule] : [])].join('\n').trim();
		if (wanted !== core.rules.trim() && lines.some((one) => one.trim().startsWith(ruleMark)) !== needs) await heart.rule(bot, wanted).catch(() => undefined);

		let had = this.#notes.get(bot);
		// Escribirla pide repasar el canal: recién puesta no se cambia, y si no hay novedad basta con mirarlo de vez en cuando.
		if (needs && had?.text && (Date.now() - had.at < 90_000 || Date.now() - (this.#weighed.get(bot) ?? 0) < 20_000)) return;
		this.#weighed.set(bot, Date.now());
		const text = needs ? noteOf(desk.data, member.does, (deed) => desk.can(bot, deed), this.desktop(bot)) : '';
		if (had && had.text === text && (!text || Date.now() - had.at < 60 * 60_000)) return;
		if (!had) {
			const got = await heart.mind<{ notes: Note[] }>(bot, { kind: 'list' });
			if ('refused' in got) return;
			this.#notes.set(bot, (had = { note: await this.#one(bot, got.said.notes), text: '', at: 0 }));
		}
		const { note } = had;
		if (!text && !note) return void (had.text = '');
		const now = Date.now();
		const got = await heart.mind<{ notes: Note[] }>(bot, text ? { kind: 'save', key: note?.key ?? '', revision: note?.revision ?? '', mode: 'reference', text: noted(text, now) } : { kind: 'remove', key: note!.key, revision: note!.revision });
		// Otro la cambió: se mira de nuevo.
		if ('refused' in got) return void (got.refused === 'stale' ? this.#notes.delete(bot) : Object.assign(had, { text, at: now }));
		this.#notes.set(bot, { note: await this.#one(bot, got.said.notes), text, at: now });
	}
	/** La memoria que le puso Autoviral. Dos equipos a la vez pudieron ponérsela los dos: los dos se quedan con la misma, y las demás sobran. */
	async #one(bot: string, notes: Note[]): Promise<Note | undefined> {
		const [note, ...spare] = notes.filter((one) => one.text.startsWith(noteMark)).sort((a, b) => (a.key < b.key ? -1 : 1));
		for (const one of spare) await heart.mind(bot, { kind: 'remove', key: one.key, revision: one.revision });
		return note;
	}
}

export const agenda = new Agenda();
export type { Job, Rhythm };
