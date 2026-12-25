import { heart } from './heart.svelte.ts';

// Los proyectos de la persona. Cada uno es un entorno de botzcore, con su canal, sus piezas y sus bots, y a él se invita a la gente. Los lleva
// botzcore; aquí se ven, se crean y se pasa de uno a otro. En cuál se está lo sabe el navegador entero, no esta página: por eso se escucha a
// las demás pestañas, que pueden cambiarlo.

export type Made = { id: string; name: string; principal?: boolean; members: { email: string }[] };
/** El de otra persona. Sin acceso completo, botzcore no deja abrir en él ningún plugin. */
export type Joined = { id: string; name: string; owner: string; ownerName?: string; delegated?: boolean };
type Environments = { in?: string; own: Made[]; joined: Joined[]; machines?: { id: string; line?: boolean }[] };

/** Por dónde se avisan de un cambio las pestañas de botzcore y las de Vendebot. */
const channels = ['botzcore-environment', 'vendebot-business'];

/** Lo que contesta la puerta de botzcore; falla, dicho para la persona, si no lo hace. */
async function door<T>(path: string, body: unknown, otherwise: string): Promise<T | undefined> {
	const answer = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) }).catch(() => undefined);
	const said = (await answer?.json().catch(() => undefined)) as (T & { message?: string }) | undefined;
	// Lo que explica botzcore habla de entornos: aquí se llaman proyectos.
	if (!answer?.ok) throw new Error(said?.message?.replaceAll('entorno', 'proyecto') ?? otherwise);
	return said;
}

class Places {
	/** Los que hay. Nada mientras no se sepa, o donde botzcore no tiene cuentas. */
	known = $state.raw<Environments>();
	/** El proyecto con que se abrió esta página: de él es todo lo que tiene. */
	at = '';
	/** A cuál se está pasando, por su nombre. */
	entering = $state('');
	#asked?: Promise<void>;

	get here(): Made | Joined | undefined {
		return this.known?.own.find((one) => one.id === this.at) ?? this.known?.joined.find((one) => one.id === this.at);
	}
	named = (id: string): string => [...(this.known?.own ?? []), ...(this.known?.joined ?? [])].find((one) => one.id === id)?.name ?? '';

	/** Pregunta en cuál se está, una vez. Sin respuesta se sigue sin saberlo. */
	start = (): Promise<void> => (this.#asked ??= this.#look().then(() => undefined));
	async #look(): Promise<Environments | undefined> {
		const answer = await fetch('/door/environments', { cache: 'no-store', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(5000) }).catch(() => undefined);
		if (!answer?.ok || !answer.headers.get('content-type')?.includes('application/json')) return;
		const said = (await answer.json().catch(() => undefined)) as Environments | undefined;
		if (!Array.isArray(said?.own)) return;
		const now = { ...said, joined: said.joined ?? [] };
		this.at ||= now.in ?? '';
		this.known = now;
		return now;
	}
	/** Si el navegador sigue en el proyecto de esta página, hasta donde se sabe. */
	async still(): Promise<boolean> {
		if (!this.at) return true;
		const now = await this.#look();
		return !now?.in || now.in === this.at;
	}
	/** Avisa si el navegador pasa a otro proyecto desde otra pestaña. Devuelve cómo dejar de mirar. */
	watch(moved: () => void): () => void {
		const look = async () => {
			if (!this.entering && document.visibilityState === 'visible' && !(await this.still()) && !this.entering) moved();
		};
		const heard = async () => {
			if (!this.entering && !(await this.still()) && !this.entering) moved();
		};
		document.addEventListener('visibilitychange', look);
		const lines = typeof BroadcastChannel === 'function' ? channels.map((name) => Object.assign(new BroadcastChannel(name), { onmessage: heard })) : [];
		return () => (document.removeEventListener('visibilitychange', look), lines.forEach((one) => one.close()));
	}

	/** Lleva el navegador a otro. Quien la llama tiene ya guardado lo de este. */
	async go(id: string): Promise<void> {
		try {
			await door('/door/in', { environment: id }, 'No se pudo cambiar de proyecto. Inténtalo otra vez.');
		} catch (wrong) {
			// Se pudo hacer y perderse la respuesta: vale lo que botzcore diga ahora.
			if ((await this.#look())?.in !== id) throw wrong;
		}
	}
	/** Se lo dice a las demás pestañas, y olvida con qué se entraba al motor de este equipo, que era del otro. */
	tell(): void {
		try {
			localStorage.removeItem('botzcore:near');
		} catch {
			// Un navegador que no guarda nada: no hay nada que olvidar.
		}
		if (typeof BroadcastChannel !== 'function') return;
		for (const name of channels) {
			const line = new BroadcastChannel(name);
			line.postMessage('entered');
			line.close();
		}
	}
	/** Crea uno en una máquina de la persona: la que tiene los datos de este, si es suya, o una encendida. Su id. */
	async found(name: string): Promise<string> {
		const now = (await this.#look()) ?? this.known;
		const listed = async () => {
			const said = (await fetch('/door/engines', { cache: 'no-store' }).then((got) => got.json()).catch(() => undefined)) as { id: string; own?: boolean; line?: boolean }[] | undefined;
			return Array.isArray(said) ? said.filter((one) => one.own) : [];
		};
		const machines = now?.machines ?? (await listed());
		const machine = machines.find((one) => one.id === heart.keeper) ?? machines.find((one) => one.line) ?? machines[0];
		if (!machine) throw new Error('Para crear un proyecto hace falta botzcore instalado en un equipo tuyo. Instálalo desde sus Ajustes, en Máquinas.');
		const before = new Set(now?.own.map((one) => one.id));
		const after = await door<Environments>('/door/environments', { name, engine: machine.id }, 'No se pudo crear el proyecto. Inténtalo otra vez.');
		const made = after?.own?.find((one) => !before.has(one.id));
		if (!after || !made) throw new Error('No se pudo crear el proyecto. Inténtalo otra vez.');
		this.known = { ...after, joined: after.joined ?? [] };
		return made.id;
	}
}

export const places = new Places();
