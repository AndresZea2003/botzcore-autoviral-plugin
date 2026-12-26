import { untrack } from 'svelte';
import { heart } from '../shell/heart.svelte';
import { desk } from './desk.svelte';
import { doesLength } from './types';

// A qué se dedica un bot es su descripción en botzcore: la misma que se ve allí, y por la que otros bots saben cuándo consultarlo. Aquí se
// enseña y se cambia. `described` es la última que se vio allí: si aquí hay otra, la cambió la persona y se lleva; si no, vale la de allí.

type Note = { key: string; revision: string; kind: string; text: string };
type Mind = { notes: Note[]; replica?: boolean };
const profileIn = (mind: Mind) => mind.notes.find((one) => one.kind === 'profile');
const cut = (text: string) => text.trim().slice(0, doesLength);

/** La que tiene ahora en botzcore. Nada, si no se pudo saber. */
export async function describedAs(bot: string): Promise<string | undefined> {
	if (!heart.hasMind) return;
	const got = await heart.mind<Mind>(bot, { kind: 'list' });
	return 'said' in got ? (profileIn(got.said)?.text ?? '') : undefined;
}

class Describe {
	readonly #next = new Map<string, number>();
	readonly #writing = new Map<string, string>();
	readonly #busy = new Set<string>();

	begin(): () => void {
		const timer = setInterval(() => untrack(() => this.#step()), 1000);
		return () => clearInterval(timer);
	}
	#step() {
		if (heart.link !== 'open' || desk.phase !== 'ready' || !heart.hasMind) return;
		for (const { id } of desk.data.team) {
			if (this.#busy.has(id) || !heart.bot(id)) continue;
			this.#busy.add(id);
			// Con varias pestañas abiertas, una basta.
			const does = () => this.#tend(id);
			void (navigator.locks ? navigator.locks.request(`autoviral:describe:${id}`, { ifAvailable: true }, async (lock) => void (lock && (await does()))) : does()).catch(() => undefined).finally(() => this.#busy.delete(id));
		}
	}
	async #tend(id: string) {
		const member = desk.member(id);
		if (!member) return;
		const [now, does] = [Date.now(), cut(member.does)];
		const changed = member.described !== undefined && does !== member.described;
		if (changed && this.#writing.get(id) !== does) {
			// Mientras se escribe, se espera.
			this.#writing.set(id, does);
			return void this.#next.set(id, now + 2000);
		}
		if (now < (this.#next.get(id) ?? 0)) return;
		this.#next.set(id, now + 45_000);
		const got = await heart.mind<Mind>(id, { kind: 'list' });
		const one = desk.member(id);
		if ('refused' in got || !one || cut(one.does) !== does) return;
		const note = profileIn(got.said);
		const there = note?.text ?? '';
		if (!changed && (there || one.described !== undefined || !does)) {
			if (there !== does) one.does = there;
			if (one.described !== there) one.described = there;
			return;
		}
		if (there !== does) {
			if (got.said.replica) return;
			const kept = await heart.mind(id, does ? { kind: 'save', mode: 'profile', key: note?.key ?? '', revision: note?.revision ?? '', text: does } : { kind: 'remove', key: note!.key, revision: note!.revision });
			if ('refused' in kept) return;
		}
		const after = desk.member(id);
		if (after) after.described = does;
	}
}

export const describe = new Describe();
