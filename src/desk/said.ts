// Cómo se dicen las cantidades y las fechas, igual en todas las pantallas.
const whole = new Intl.NumberFormat('es-CO');
const short1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const weekday = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const short = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });

export const count = (much: number) => whole.format(much);
/** Donde falta sitio: «184 mil», «1,2 M». */
export const brief = (much: number) => (much >= 1_000_000 ? `${short1.format(much / 1_000_000)} M` : much >= 10_000 ? `${Math.round(much / 1000)} mil` : much >= 1000 ? `${short1.format(much / 1000)} mil` : String(Math.round(much)));
/** Cuántas veces lo de siempre: «3,2×». */
export const times = (much: number) => `${short1.format(much)}×`;
export const share = (part: number) => `${Math.round(part * 100)} %`;
export const today = () => weekday.format(new Date()).replace(/^./, (first) => first.toUpperCase());
export const date = (at: number) => short.format(at);

const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** Cuántos días faltan, contados en el calendario: menos de cero, vencido. */
export const daysTo = (at: number) => Math.round((midnight(at) - midnight(Date.now())) / 86_400_000);
export function due(at: number): string {
	const days = daysTo(at);
	if (days < -1) return `Venció hace ${-days} días`;
	return days === -1 ? 'Venció ayer' : days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : date(at);
}
export const plural = (many: number, one: string, more: string) => `${count(many)} ${many === 1 ? one : more}`;

const clocked = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
const long = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' });
export const hour = (at: number) => clocked.format(at);
const week = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
/** Un día con su nombre: «lunes 28 de dic». */
export const dayNamed = (at: number) => week.format(at).replace(',', '');
/** El día y la hora de algo, que pasó o que viene: «Mañana, 9:00 a. m.». */
export function moment(at: number): string {
	const days = daysTo(at);
	const day = days === 0 ? 'Hoy' : days === 1 ? 'Mañana' : days === -1 ? 'Ayer' : dayNamed(at).replace(/^./, (first) => first.toUpperCase());
	return `${day}, ${hour(at)}`;
}
const named = new Intl.DateTimeFormat('es-CO', { weekday: 'long' });
/** Cada cuánto se hace algo: «Cada lunes, 9:00 a. m.». */
export const often = (one: { rhythm: string; at: number; minutes?: number }): string =>
	one.rhythm === 'once' ? moment(one.at) : one.rhythm === 'daily' ? `Cada día, ${hour(one.at)}` : one.rhythm === 'weekly' ? `Cada ${named.format(one.at)}, ${hour(one.at)}`
	: (one.minutes ?? 60) % 60 ? `Cada ${one.minutes} minutos` : one.minutes === 60 ? 'Cada hora' : `Cada ${one.minutes! / 60} horas`;
/** El día de algo que ya pasó. */
export function dayOf(at: number): string {
	const days = daysTo(at);
	return days === 0 ? 'Hoy' : days === -1 ? 'Ayer' : long.format(at);
}
/** Un momento de un audio o de un video: «0:12». */
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
/** Acaba una frase con su punto, si no lo trae ya: «a las 7:00 p. m.». */
export const stop = (text: string) => (text.endsWith('.') ? text : `${text}.`);
/** Una hora en punto, corta, para un eje: «7 p. m.». */
export const oclock = (one: number) => `${one % 12 || 12} ${one < 12 ? 'a. m.' : 'p. m.'}`;
/** Con mayúscula, al empezar una frase. */
export const upper = (text: string) => text.replace(/^./, (first) => first.toUpperCase());
