import { motor } from '../shell/motor.svelte';
import { desk } from './desk.svelte';
import type { Login, Net, Way } from './types';

// En qué redes está dentro este proyecto. Entra la persona, en la página de cada red: Autoviral no ve ni guarda contraseñas, solo si hay
// una sesión abierta. La sesión se queda en la máquina que guarda los datos, y vale para todos los bots del proyecto.

/** Dónde entra la persona: en una ventana del navegador de esa máquina, si está delante, o viéndolo desde aquí. */
export type Door = 'ventana' | 'aqui';

class Nets {
	of = (net: Net): Login | undefined => (motor.seat ? desk.data.logins.find((one) => one.id === net) : undefined);
	inside = (net: Net) => this.of(net)?.state === 'in';
	/** En las que se está dentro. */
	get open(): Login[] {
		return motor.seat ? desk.data.logins.filter((one) => one.state === 'in') : [];
	}
	get lost(): Login[] {
		return motor.seat ? desk.data.logins.filter((one) => one.state === 'lost') : [];
	}
	set(net: Net, state: Login['state']) {
		const had = this.of(net);
		if (had) Object.assign(had, { state, at: Date.now() });
		else if (state === 'in') desk.data.logins.push({ id: net, state, way: 'prepara', at: Date.now() });
	}
	way(net: Net, way: Way) {
		const one = this.of(net);
		if (one) one.way = way;
	}
	/** Abre la página de entrar. Por dónde se abrió. */
	async enter(net: Net): Promise<Door> {
		const can = await motor.ask<{ browser?: string; window: boolean }>('look');
		if (!can.browser) throw new Error('En la máquina que guarda tu canal no hay Chrome ni Edge. Instala uno y vuelve a intentarlo.');
		if (motor.here && can.window) {
			await motor.ask('enter', { net }, 60_000);
			return 'ventana';
		}
		await motor.ask('door', { net }, 60_000);
		return 'aqui';
	}
	/** Si la ventana en que está entrando sigue abierta. */
	entering = async () => (await motor.ask<{ open: boolean }>('entering')).open;
	close = () => motor.ask('entered', {}, 30_000);
	/** Mira en la red si se está dentro, y lo apunta. */
	async check(net: Net): Promise<boolean> {
		const got = await motor.ask<{ in: boolean }>('check', { net }, 90_000);
		this.set(net, got.in ? 'in' : 'lost');
		return got.in;
	}
	/** Quita la sesión de esa máquina. En la red la cuenta sigue igual. */
	async leave(net: Net): Promise<void> {
		await motor.ask('leave', { net }, 60_000);
		desk.data.logins = desk.data.logins.filter((one) => one.id !== net);
	}
}

export const nets = new Nets();
