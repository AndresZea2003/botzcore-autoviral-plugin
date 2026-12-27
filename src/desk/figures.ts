import { cut } from './craft';
import { nets, type Data, type Net, type Post, type Stats } from './types';

// Cómo le va a lo que ya está publicado, leído por un bot en cada red: también lo que se publicó sin pasar por Autoviral. Lo que un bot no
// leyó no se sabe, y no es un cero.

type Loose = Record<string, unknown>;
/** Algo publicado, como lo cuenta un bot: cuál es, si ya se tenía (`post`) o por su enlace y su título, y sus cifras. */
export type Figure = { post?: string; net?: Net; link?: string; title: string; at?: number; stats: Partial<Stats> & { views: number } };
export type Figures = { posts: Figure[]; crowd: { net: Net; many: number }[] };

const hosts: Record<Net, RegExp> = {
	TikTok: /(^|\.)tiktok\.com$/, Instagram: /(^|\.)instagram\.com$/, YouTube: /(^|\.)(youtube\.com|youtu\.be)$/, Facebook: /(^|\.)(facebook\.com|fb\.watch)$/, Threads: /(^|\.)threads\.(net|com)$/, X: /(^|\.)(x|twitter)\.com$/
};
/** Un enlace de esa red, sin lo que se le cuelga detrás. Nada, si no es de ella. */
export function linkOf(net: Net, value: unknown): string | undefined {
	if (typeof value !== 'string' || value.length > 400) return;
	try {
		const url = new URL(value.trim());
		if (url.protocol !== 'https:' || url.username || url.password || !hosts[net].test(url.hostname)) return;
		const video = url.searchParams.get('v') ?? url.searchParams.get('story_fbid');
		return `https://${url.hostname}${url.pathname.replace(/\/+$/, '')}${video ? `?${url.searchParams.has('v') ? 'v' : 'story_fbid'}=${encodeURIComponent(video)}` : ''}`;
	} catch {
		return;
	}
}
/** Lo que distingue a una publicación en su enlace: el mismo video se llega a escribir de varias formas. */
export function keyOf(link: string): string {
	const url = new URL(link);
	return url.searchParams.get('v') ?? url.searchParams.get('story_fbid') ?? url.pathname.split('/').filter(Boolean).at(-1) ?? '';
}
/** El video de YouTube de un enlace, se escriba como se escriba. */
export function tubeOf(link: string): string | undefined {
	const url = new URL(link);
	const id = url.searchParams.get('v') ?? (url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.pathname.match(/^\/(?:shorts|live|embed|v|video)\/([^/]+)/)?.[1]);
	return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}
/** Las imágenes de un video de YouTube: primero la vertical, que es como sale un Short. */
export const tubeShots = (id: string) => ['oardefault', 'oar2', 'maxresdefault', 'hqdefault'].map((name) => `https://i.ytimg.com/vi/${id}/${name}.jpg`);
/** La cuenta que va escrita en un enlace, si va. */
export const handleIn = (link: string) => new URL(link).pathname.match(/^\/(@[\w.-]{2,40})(?:\/|$)/)?.[1];

/**
 * Dónde se ve un video sin salir de Autoviral: en el reproductor que su red da para otras páginas. X y Threads no dan uno, y de una foto no
 * hay nada que reproducir. `page`, si lo que da es la publicación entera, que pide más sitio.
 */
export function playerOf({ net, link }: Pick<Post, 'net' | 'link'>): { src: string; page?: boolean } | undefined {
	if (!link || !linkOf(net, link)) return;
	const path = new URL(link).pathname;
	if (net === 'YouTube') {
		const id = tubeOf(link);
		return id ? { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0` } : undefined;
	}
	if (net === 'TikTok') {
		const id = path.match(/\/video\/(\d{5,30})(?:\/|$)/)?.[1];
		return id ? { src: `https://www.tiktok.com/player/v1/${id}?autoplay=1&description=0&music_info=0&rel=0` } : undefined;
	}
	if (net === 'Instagram') {
		const code = path.match(/\/(?:reels?|tv)\/([\w-]{5,40})(?:\/|$)/)?.[1];
		return code ? { src: `https://www.instagram.com/reel/${code}/embed/`, page: true } : undefined;
	}
	if (net === 'Facebook' && (/\/(?:reel|videos)\/|^\/watch/.test(path) || link.startsWith('https://fb.watch/'))) return { src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(link)}&show_text=false&autoplay=true` };
}

const plain = (title: string) => title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const whole = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1e12 ? Math.round(value) : undefined);
const netIn = (value: unknown): Net | undefined => nets.find((one) => one.value.toLowerCase() === String(value).toLowerCase())?.value;
/** Las cifras que trae algo, con las palabras en que se le piden a un bot. Sin vistas no dicen nada. */
export function statsIn(one: Loose): Figure['stats'] | undefined {
	const views = whole(one.vistas);
	if (views === undefined) return;
	const part = typeof one.visto === 'number' && one.visto > 0 && one.visto <= 100 ? one.visto / 100 : undefined;
	const seconds = typeof one.segundos === 'number' && one.segundos > 0 && one.segundos < 86_400 ? Math.round(one.segundos * 10) / 10 : undefined;
	const [likes, comments, shares, saves, follows] = [one.megusta, one.comentarios, one.compartidos, one.guardados, one.seguidores].map(whole);
	return { views, ...(likes !== undefined && { likes }), ...(comments !== undefined && { comments }), ...(shares !== undefined && { shares }), ...(saves !== undefined && { saves }), ...(follows !== undefined && { follows }), ...(part && { kept: part }), ...(seconds && { seconds }) };
}
/** Cómo se le piden a un bot, para que las escriba igual en todas partes. */
export const numbers = '"vistas":0,"megusta":0,"comentarios":0,"compartidos":0,"guardados":0,"seguidores":0,"visto":37.5,"segundos":10.2';
export const honest = '«seguidores» son los nuevos que trajo, «visto» el % medio del video que se ve y «segundos» lo que se ve de media. Pon solo las cifras que hayas leído tú en la red y quita las que no veas: nunca las inventes ni las redondees.';

/** El formato en que un bot apunta lo que leyó. */
export const reading = `{"hace":"cifras","publicado":[{"id":"solo si está en la lista de lo publicado","red":"…","enlace":"https://…","titulo":"el mismo en todas las redes","salio":"AAAA-MM-DDTHH:MM",${numbers}}],"cuentas":[{"red":"…","seguidores":0}]}`;
export function figuresIn(one: Loose): Figures {
	const list = (value: unknown) => (Array.isArray(value) ? value.filter((it): it is Loose => !!it && typeof it === 'object') : []);
	return {
		posts: list(one.publicado).slice(0, 60).flatMap((it): Figure[] => {
			const [net, stats] = [netIn(it.red), statsIn(it)];
			const post = typeof it.id === 'string' && it.id.length >= 6 ? it.id.slice(0, 36) : undefined;
			const title = typeof it.titulo === 'string' ? cut(it.titulo.trim(), 140) : '';
			const link = net && linkOf(net, it.enlace);
			if (!stats || !(post || (net && (link || title)))) return [];
			const at = typeof it.salio === 'string' ? new Date(/T/.test(it.salio) ? it.salio : `${it.salio.slice(0, 10)}T12:00`).getTime() : NaN;
			return [{ ...(post && { post }), ...(net && { net }), ...(link && { link }), title, ...(Number.isFinite(at) && { at }), stats }];
		}),
		crowd: list(one.cuentas).slice(0, 12).flatMap((it) => {
			const [net, many] = [netIn(it.red), whole(it.seguidores)];
			return net && many !== undefined ? [{ net, many }] : [];
		})
	};
}

/** Lo que ya se tenía de lo que cuenta un bot: por su id, que es el de la pieza o el de la salida, por su enlace o, en esa red, por su título. */
export function matching(one: Figure, data: Pick<Data, 'posts' | 'pieces'>): Post | undefined {
	if (one.post) {
		const all = data.posts.filter((it) => it.id.startsWith(one.post!) || it.piece.startsWith(one.post!));
		const same = one.net ? all.find((it) => it.net === one.net) : all.length === 1 ? all[0] : undefined;
		if (same) return same;
	}
	const there = data.posts.filter((it) => it.net === one.net);
	const key = one.link && keyOf(one.link);
	const linked = key ? there.find((it) => it.link && keyOf(it.link) === key) : undefined;
	if (linked || !one.title) return linked;
	const title = plain(one.title);
	// Con otro enlace es otra, aunque se llame igual.
	return there.find((it) => !(it.link && key) && plain(data.pieces.find((two) => two.id === it.piece)?.title ?? '') === title);
}
/** La pieza de la que es algo que aún no se tenía en esa red. */
export const pieceOf = (one: Figure, data: Pick<Data, 'pieces'>) => (one.post && data.pieces.find((it) => it.id.startsWith(one.post!))) || (one.title ? data.pieces.find((it) => plain(it.title) === plain(one.title)) : undefined);
/**
 * El enlace de lo que se publicó y se apuntó sin él, buscado en la lista de videos que la red enseña del canal: por su título, entero o con lo
 * que la red le cuelgue detrás (etiquetas, sobre todo). Si dos se parecen igual, ninguno: mejor sin enlace que con el de otro.
 */
export function paired(videos: { link: string; title: string }[], net: Net, data: Pick<Data, 'posts' | 'pieces'>): { post: Post; link: string }[] {
	const taken = new Set(data.posts.flatMap((one) => (one.net === net && one.link ? keyOf(one.link) : [])));
	const free = videos.flatMap((one) => {
		const link = linkOf(net, one.link);
		return link && !taken.has(keyOf(link)) ? [{ link, words: plain(one.title) }] : [];
	});
	return data.posts.filter((one) => one.done && one.net === net && !one.link).flatMap((post) => {
		const title = plain(data.pieces.find((one) => one.id === post.piece)?.title ?? '');
		if (!title) return [];
		const same = free.filter((one) => one.words === title);
		const found = same.length ? same : title.length >= 12 ? free.filter((one) => one.words.startsWith(`${title} `) || (one.words.length >= 12 && title.startsWith(`${one.words} `))) : [];
		return found.length === 1 ? [{ post, link: found[0].link }] : [];
	});
}
/** Un id que sale siempre igual de lo mismo, y distinto desde el principio: leído en dos equipos, sigue siendo una sola cosa. */
export function steady(from: string): string {
	const spin = (seed: number) => [...from].reduce((all, one) => Math.imul(all ^ one.codePointAt(0)!, 16777619) >>> 0, seed).toString(16).padStart(8, '0');
	return `${spin(2166136261)}-${spin(40389)}`;
}

/** Recién salido no se juzga: hasta los dos días, lo que se ve no dice cómo le fue. */
export const green = (at: number, now = Date.now()) => now - at < 2 * 86_400_000;

const hourly = 3_600_000;
/** Pone al día lo de una publicación con lo que se leyó a una hora. Lo leído antes que lo que ya hay no cuenta, y lo que no se leyó sigue como estaba. */
export function measure(post: Post, stats: Partial<Stats> & { views: number }, at: number): boolean {
	const old = post.stats?.at !== undefined && post.stats.at > at;
	if (!old) post.stats = { ...post.stats, ...stats, at };
	const id = String(Math.floor(at / hourly));
	post.trail = [...(post.trail ?? []).filter((one) => one.id !== id), { id, at, views: stats.views }].sort((a, b) => a.at - b.at).slice(at - post.at > 14 * 86_400_000 ? -4 : -24);
	return !old;
}

/**
 * Cómo van las vistas: a cuántas por hora, y si ya pasó lo mejor. Pasó si en las dos últimas lecturas gana al 30 % o menos de su mejor ritmo.
 * Hacen falta cuatro lecturas separadas; con menos no se puede decir.
 */
export function pulseOf(post: Pick<Post, 'trail'>): { hourly: number; past: boolean } | undefined {
	const trail = (post.trail ?? []).reduce<{ at: number; views: number }[]>((all, one) => (!all.length || one.at - all.at(-1)!.at >= hourly / 2 ? [...all, one] : all), []);
	if (trail.length < 2) return;
	const paces = trail.slice(1).map((one, at) => Math.max(0, one.views - trail[at].views) / ((one.at - trail[at].at) / hourly));
	const best = Math.max(...paces);
	return { hourly: paces.at(-1)!, past: paces.length >= 3 && best > 0 && paces.slice(-2).every((one) => one <= best * 0.3) };
}

/** Cuántos siguen al canal en cada red, según lo último que se leyó, y cuánto cambió en una semana si se sabe. */
export function crowdOf(data: Pick<Data, 'crowd'>, now = Date.now()): { net: Net; many: number; at: number; gained?: number }[] {
	return nets.flatMap(({ value }) => {
		const all = (data.crowd ?? []).filter((one) => one.net === value).sort((a, b) => a.at - b.at);
		const last = all.at(-1);
		if (!last) return [];
		const before = all.filter((one) => one !== last && one.at >= now - 8 * 86_400_000)[0];
		return [{ net: value, many: last.many, at: last.at, ...(before && { gained: last.many - before.many }) }];
	});
}
/** Apunta cuántos siguen, una vez al día por red. */
export function counted(had: NonNullable<Data['crowd']>, net: Net, many: number, at: number): NonNullable<Data['crowd']> {
	const day = new Date(at);
	const id = `${net}-${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`;
	const same = had.find((one) => one.id === id);
	if (same && same.at > at) return had;
	const rest = had.filter((one) => one.id !== id);
	const mine = [...rest.filter((one) => one.net === net), { id, net, at, many }].sort((a, b) => a.at - b.at).slice(-120);
	return [...rest.filter((one) => one.net !== net), ...mine];
}

const one1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1, useGrouping: false });
/** Las cifras de una publicación, dichas para un bot: solo las que se saben. */
export function toldOf(post: Pick<Post, 'net' | 'stats' | 'trail'>): string {
	const { views, likes, comments, shares, saves, follows, kept, seconds } = post.stats!;
	const pulse = pulseOf(post);
	const some = ([[likes, 'me gusta'], [comments, 'comentarios'], [shares, 'compartidos'], [saves, 'guardados'], [follows, 'seguidores nuevos']] as const).flatMap(([much, name]) => (much === undefined ? [] : [`${much} ${name}`]));
	return [`${post.net}: ${views} vistas`, ...some, ...(kept === undefined ? [] : [`se ve el ${one1.format(kept * 100)} %`]), ...(seconds === undefined ? [] : [`${one1.format(seconds)} s de media`]), ...(pulse ? [pulse.past ? 'ya pasó su mejor momento' : `${Math.round(pulse.hourly)} vistas por hora`] : [])].join(', ');
}
