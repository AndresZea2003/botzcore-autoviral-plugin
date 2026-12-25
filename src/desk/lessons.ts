import { median, ownHour } from './craft';
import type { Outcome } from './desk.svelte';
import type { Net, Post, Series } from './types';

// Lo que enseñan los números de un canal: qué serie repetir, a qué hora salir y qué comienzo retiene. Solo cuenta lo que se puede
// sostener con lo que hay: con una sola publicación no se saca una costumbre.

export type Hour = { hour: number; views: number; many: number };
/** Lo que se ve de normal a cada hora en que se ha publicado, en una red o en todas. */
export function hoursOf(posts: Post[], net?: Net): Hour[] {
	const by = new Map<number, number[]>();
	for (const one of posts) if (one.stats && (!net || one.net === net)) by.set(new Date(one.at).getHours(), [...(by.get(new Date(one.at).getHours()) ?? []), one.stats.views]);
	return [...by].map(([hour, all]) => ({ hour, views: median(all), many: all.length })).sort((a, b) => a.hour - b.hour);
}
export function bestSeries(all: Outcome[], series: Series[]) {
	return series
		.map((one) => ({ ...one, all: all.filter((it) => it.piece.series === one.name) }))
		.filter((one) => one.all.length > 1)
		.map((one) => ({ name: one.name, many: one.all.length, times: one.all.reduce((sum, it) => sum + it.times, 0) / one.all.length, last: one.all[0] }))
		.filter((one) => one.times > 1)
		.sort((a, b) => b.times - a.times)[0];
}
/** El comienzo que más retiene, si hay unos cuantos entre los que elegir. */
export function bestOpening(all: Outcome[]) {
	const some = all.filter((one) => one.kept !== undefined && one.piece.hook);
	return some.length < 3 ? undefined : some.sort((a, b) => b.kept! - a.kept!)[0];
}
/** La red donde más se ve el canal, de las que ya dicen a qué hora funciona mejor. */
export function strongest(posts: Post[]) {
	const by = new Map<Net, number>();
	for (const one of posts) if (one.stats) by.set(one.net, (by.get(one.net) ?? 0) + one.stats.views);
	for (const [net] of [...by].sort((a, b) => b[1] - a[1])) {
		const hour = ownHour(net, posts);
		if (hour !== undefined) return { net, hour };
	}
}
