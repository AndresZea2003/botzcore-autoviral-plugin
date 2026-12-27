import { netOf, type Beat, type Net, type Piece, type Post, type Version } from './types';

// El oficio: cuánto dura lo que se dice, cómo se pasa un texto de una red a otra y a qué hora conviene salir. Son reglas sencillas,
// hechas aquí; lo que es escribir lo hace cada bot.

/** Lo que se tarda en decir algo, a ritmo de video corto: unas dos palabras y media por segundo. Sin palabras, lo que dura una toma. */
export const secondsOf = (beat: Pick<Beat, 'say'>) => {
	const words = beat.say.trim().split(/\s+/).filter(Boolean).length;
	return words ? Math.max(1.5, words / 2.6) : 2;
};
export const lengthOf = (piece: Pick<Piece, 'script'>) => piece.script.reduce((sum, one) => sum + secondsOf(one), 0);

/** Corta por donde acaba una frase o una palabra, sin pasarse. */
export function cut(text: string, most: number): string {
	if (text.length <= most) return text;
	const some = text.slice(0, most - 1);
	const stop = Math.max(some.lastIndexOf('. '), some.lastIndexOf('? '), some.lastIndexOf('! '), some.lastIndexOf('\n'));
	return stop > most * 0.5 ? some.slice(0, stop + 1) : `${some.slice(0, some.lastIndexOf(' '))}…`;
}
/** El texto de una pieza en una red, a partir del de otra: la misma idea, con el largo y las etiquetas que van bien ahí. */
export function adapt(base: Pick<Version, 'text' | 'tags'>, net: Net, piece: Pick<Piece, 'title' | 'hook'>): Version {
	const text = base.text.trim() || piece.hook || piece.title;
	const first = text.split('\n')[0];
	if (net === 'X') return { net, text: cut(first, 280), tags: [] };
	if (net === 'Threads') return { net, text: cut(text, 500), tags: [] };
	if (net === 'YouTube') return { net, title: cut(piece.title, 100), text, tags: base.tags.slice(0, 3) };
	if (net === 'Facebook') return { net, text: /\?\s*$/.test(text) ? text : `${text}\n\n¿Tú cómo lo haces?`, tags: [] };
	return { net, text, tags: base.tags.slice(0, 5) };
}
/** Lo que ocupa lo que se publica en una red, con sus etiquetas. */
export const written = (one: Version) => (one.tags.length ? `${one.text}\n\n${one.tags.map((tag) => `#${tag}`).join(' ')}` : one.text);
export const roomOf = (one: Version) => netOf(one.net).limit - written(one).length;

/** Una hora de partida para cada red: es orientativa, y como tal se dice. */
const usual: Record<Net, number> = { TikTok: 19, Instagram: 18, YouTube: 17, Facebook: 12, Threads: 8, X: 9 };
/** La hora que mejor funcionó en lo ya publicado, si hay con qué compararla: dos horas, y cada una probada más de una vez. */
export function ownHour(net: Net, posts: Post[]): number | undefined {
	const by = new Map<number, number[]>();
	for (const one of posts) if (one.net === net && one.stats) by.set(new Date(one.at).getHours(), [...(by.get(new Date(one.at).getHours()) ?? []), one.stats.views]);
	const means = [...by].filter(([, all]) => all.length > 1).map(([hour, all]) => ({ hour, mean: all.reduce((a, b) => a + b, 0) / all.length }));
	return means.length > 1 ? means.sort((a, b) => b.mean - a.mean)[0]?.hour : undefined;
}
/** A qué hora conviene salir en cada red: la propia y, si aún no se sabe, la de partida. */
export const bestHour = (net: Net, posts: Post[]) => ownHour(net, posts) ?? usual[net];
/** La mejor hora de un día, o la del siguiente si ya pasó. */
export function bestOn(net: Net, posts: Post[], day = Date.now()): number {
	const at = new Date(new Date(day).setHours(bestHour(net, posts), 0, 0, 0));
	while (at.getTime() < Date.now() + 600_000) at.setDate(at.getDate() + 1);
	return at.getTime();
}
export const median = (all: number[]) => {
	const sorted = [...all].sort((a, b) => a - b);
	const half = sorted.length >> 1;
	return !sorted.length ? 0 : sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};
