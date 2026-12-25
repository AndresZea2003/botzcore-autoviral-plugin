// Un momento, como lo escribe y lo lee un campo de fecha y hora del navegador, en la hora de quien mira.
const pad = (one: number) => String(one).padStart(2, '0');
export const dayIn = (at: number) => {
	const day = new Date(at);
	return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
};
export const timeIn = (at: number) => `${pad(new Date(at).getHours())}:${pad(new Date(at).getMinutes())}`;
export const local = (at: number) => `${dayIn(at)}T${timeIn(at)}`;
/** Lo escrito, en milisegundos; nada si no es una fecha. */
export const parsed = (text: string) => new Date(text).getTime() || undefined;
export const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);
/** El lunes de la semana de un día. */
export function monday(at: number): number {
	const day = new Date(midnight(at));
	day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
	return day.getTime();
}
export function addDays(at: number, many: number): number {
	const day = new Date(at);
	day.setDate(day.getDate() + many);
	return day.getTime();
}
/** Ese día, a la hora que ya tenía. */
export function onDay(at: number, day: number): number {
	const had = new Date(at);
	return new Date(day).setHours(had.getHours(), had.getMinutes(), 0, 0);
}
