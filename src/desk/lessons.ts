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
		.filter((one) => one.times >= 1.15)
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

/** Cómo va el mes: lo que se ha visto lo publicado en él, frente a lo del mes pasado hasta el mismo día. */
export type Month = { now: number; before: number; follows: number; many: number; /** Más, menos o igual; nada, si no hay con qué comparar. */ going?: 'mejor' | 'igual' | 'peor'; /** De cuántos en cuántos cambia, de 0 a 1. */ by: number };
export function monthOf(posts: Post[], today = new Date()): Month {
	const first = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
	const last = new Date(today.getFullYear(), today.getMonth() - 1, 1);
	// El mes pasado pudo ser más corto: hasta su último día.
	const days = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
	const until = new Date(last.getFullYear(), last.getMonth(), Math.min(today.getDate(), days) + 1).getTime();
	const seen = posts.filter((one) => one.stats);
	const mine = seen.filter((one) => one.at >= first && one.at <= today.getTime());
	const theirs = seen.filter((one) => one.at >= last.getTime() && one.at < until && one.at < first);
	const views = (all: Post[]) => all.reduce((sum, one) => sum + one.stats!.views, 0);
	const [now, before] = [views(mine), views(theirs)];
	const by = before ? now / before - 1 : 0;
	return { now, before, many: mine.length, follows: mine.reduce((sum, one) => sum + (one.stats!.follows ?? 0), 0), by: Math.abs(by), ...(before && now && { going: Math.abs(by) < 0.05 ? 'igual' : by > 0 ? 'mejor' : 'peor' }) };
}
