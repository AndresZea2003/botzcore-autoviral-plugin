import { heart } from '../shell/heart.svelte';
import { motor } from '../shell/motor.svelte';
import { desk } from './desk.svelte';
import { handleIn, paired, tubeOf, tubeShots } from './figures';
import { keep } from './files';
import type { Net, Piece, Post } from './types';

// Lo publicado se enseña con su miniatura de verdad, y el canal con su foto y su banner: los que ve quien lo sigue. YouTube y TikTok los
// dan a cualquiera; los demás los mira el programa de Autoviral en un navegador aparte, sin la sesión de nadie. Lo que no se halle sigue
// con su afiche, y no se vuelve a buscar hasta pasados unos días.

const days = (many: number) => many * 86_400_000;
/** Las fotos que se dejan a esto: el resto del sitio es para las que ponga la persona. */
const most = 36;
/** Cuántas veces se le pide al programa de una pasada: cada una abre una página. */
const visits = 6;
const first: Net[] = ['YouTube', 'TikTok', 'Instagram', 'Facebook', 'Threads', 'X'];

type Told = { title?: string; author_name?: string; author_url?: string; thumbnail_url?: string };
const asked = (url: string) => fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15_000) });
async function image(url: string | undefined): Promise<Blob | undefined> {
	if (!url?.startsWith('https://')) return;
	try {
		const got = await asked(url);
		const file = got.ok ? await got.blob() : undefined;
		return file?.type.startsWith('image/') && file.size > 1200 ? file : undefined;
	} catch {
		return;
	}
}
/** Lo que YouTube y TikTok cuentan de un video a quien pregunte. */
async function told(net: Net, link: string): Promise<Told> {
	const from = net === 'YouTube' ? 'https://www.youtube.com/oembed?format=json&url=' : net === 'TikTok' ? 'https://www.tiktok.com/oembed?url=' : undefined;
	if (!from) return {};
	try {
		const got = await asked(from + encodeURIComponent(link));
		return got.ok ? ((await got.json()) as Told) : {};
	} catch {
		return {};
	}
}
type Sight = { name?: string; image?: string; banner?: string; videos?: { link: string; title: string }[] };
/** Lo que cualquiera ve en una página. `list`, si se buscan los videos de un canal. */
const sight = (net: Net, link: string, list = false) => motor.ask<Sight>('sight', { net, link, ...(list && { list }) }, 60_000).catch((): Sight => ({}));

/** La miniatura con que salió en una red. La de YouTube no caduca: se queda su dirección, que no ocupa. Las otras sí, y se guardan. `left` son las visitas que quedan. */
async function shotOf(post: Post, left: { visits: number }): Promise<Blob | string | undefined> {
	const link = post.link!;
	const tube = post.net === 'YouTube' ? tubeOf(link) : undefined;
	for (const url of tube ? tubeShots(tube) : []) {
		if (await image(url)) return url;
	}
	const open = post.net === 'TikTok' ? await image((await told('TikTok', link)).thumbnail_url) : undefined;
	if (open || tube || left.visits < 1) return open;
	left.visits--;
	return image((await sight(post.net, link)).image);
}
const linked = (piece: string) => desk.postsOf(piece).filter((one) => one.done && one.link).sort((a, b) => first.indexOf(a.net) - first.indexOf(b.net));
/** Si a lo publicado le falta su miniatura, y toca buscarla. Con `real: false`, la persona dijo que no. */
const bare = (one: Piece) => !!one.out && !one.cover.photo && one.cover.real !== false && Date.now() - (one.sought ?? 0) > days(3) && linked(one.id).length > 0;

async function pieces(left: { visits: number }) {
	for (const { piece } of desk.out.filter((one) => bare(one.piece)).slice(0, most)) {
		let got: string | undefined;
		for (const post of linked(piece.id)) {
			const file = await shotOf(post, left);
			if (typeof file === 'string') got = file;
			else if (file && desk.data.photos.length < most) got = await keep(file).catch(() => undefined);
			if (got) break;
		}
		const now = desk.piece(piece.id);
		if (!now) continue;
		if (got && !now.cover.photo) now.cover = { ...now.cover, photo: got, real: true };
		else if (!got) now.sought = Date.now();
	}
}

/** Los sitios donde cada red enseña a cualquiera los videos de un canal. Las demás piden entrar. */
const shelves: Partial<Record<Net, (handle: string) => string[]>> = {
	YouTube: (handle) => [`https://www.youtube.com/${handle}/shorts`, `https://www.youtube.com/${handle}/videos`],
	TikTok: (handle) => [`https://www.tiktok.com/${handle}`]
};
const looked = 'autoviral:enlaces';
/** Busca el enlace de lo que se apuntó sin él: hace falta para su miniatura y para reproducirlo. Lo que no salga, cada tantas horas. */
async function links(left: { visits: number }) {
	for (const net of Object.keys(shelves) as Net[]) {
		const loose = () => desk.data.posts.filter((one) => one.done && one.net === net && !one.link);
		const handle = desk.accountOf(net)?.replace(/^@?/, '@');
		if (!loose().length || !handle || !/^@[\w.-]{2,40}$/.test(handle)) continue;
		const key = `${looked}:${desk.data.id}:${net}`;
		// Si se apuntó algo más desde la última vez, no se espera.
		const [many, at] = (localStorage.getItem(key) ?? '').split(' ').map(Number);
		if (at && many >= loose().length && Date.now() - at < 6 * 3_600_000) continue;
		for (const home of shelves[net]!(handle)) {
			if (left.visits < 1 || !loose().length) break;
			left.visits--;
			const { videos = [] } = await sight(net, home, true);
			for (const { post, link } of paired(videos, net, desk.data)) desk.linkTo(post.id, link);
		}
		localStorage.setItem(key, `${loose().length} ${Date.now()}`);
	}
}

/** Quién es el canal, por sus publicaciones: su nombre y sus cuentas si no los puso la persona, su foto y su banner. */
async function channel(left: { visits: number }) {
	const had = desk.data.face;
	if (had && Date.now() - had.at < days(had.photo ? 30 : 3)) return;
	const posts = desk.data.posts.filter((one) => one.done && one.link).sort((a, b) => b.at - a.at);
	const [tube, tik] = (['YouTube', 'TikTok'] as const).map((net) => posts.find((one) => one.net === net));
	if (!tube && !tik) return;
	const who = tube ? await told('YouTube', tube.link!) : {};
	const homes: [Net, string][] = [];
	if (who.author_url?.startsWith('https://www.youtube.com/')) homes.push(['YouTube', who.author_url]);
	const gram = posts.find((one) => one.net === 'Instagram' && !desk.accountOf('Instagram'))?.link?.match(/^https:\/\/www\.instagram\.com\/([\w.]{2,30})\/reel\//)?.[1];
	if (gram) desk.setAccount('Instagram', `@${gram}`);
	const tok = tik && handleIn(tik.link!);
	if (tok) homes.push(['TikTok', `https://www.tiktok.com/${tok}`]);
	for (const [net, home] of homes) {
		const handle = handleIn(home);
		if (handle && !desk.accountOf(net)) desk.setAccount(net, handle);
	}
	if (!desk.data.name.trim() && who.author_name) desk.data.name = who.author_name.slice(0, 60);
	let [photo, wall]: (string | undefined)[] = [];
	for (const [net, home] of homes) {
		if (photo || left.visits < 1) break;
		left.visits--;
		const seen = await sight(net, home);
		const file = await image(seen.image);
		photo = file && (await keep(file).catch(() => undefined));
		// El banner es ancho: encogido hasta caber en botzcore se vería mal. El de YouTube no caduca, y se pide a YouTube.
		if (seen.banner && /^https:\/\/[\w-]+\.(googleusercontent|ggpht)\.com\//.test(seen.banner)) wall = seen.banner;
	}
	const now = { photo: photo ?? had?.photo, wall: wall ?? (photo ? undefined : had?.wall) };
	desk.data.face = { at: Date.now(), ...(now.photo && { photo: now.photo }), ...(now.wall && { wall: now.wall }) };
}

let busy = false;
/** Busca lo que falte. De una en una, y en una sola ventana. */
export async function portray() {
	if (busy || desk.phase !== 'ready' || heart.link !== 'open' || document.visibilityState !== 'visible') return;
	busy = true;
	const left = { visits };
	const all = async () => (await channel(left), await links(left), await pieces(left));
	try {
		await (navigator.locks ? navigator.locks.request('autoviral:retratos', { ifAvailable: true }, (mine) => (mine ? all() : undefined)) : all());
	} finally {
		busy = false;
	}
}
/** Lo que hace que valga la pena mirar otra vez: cuánto hay publicado, y cuánto de ello con enlace. */
export const missing = () => desk.data.posts.reduce((all, one) => all + (one.done ? (one.link ? 1001 : 1) : 0), 0);
