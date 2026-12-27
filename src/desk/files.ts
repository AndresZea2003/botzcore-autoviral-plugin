import { SvelteMap } from 'svelte/reactivity';
import { kept } from '../shell/kept.svelte';
import { desk } from './desk.svelte';

// Las fotos de las portadas y la del canal. Pesan, así que no van con los demás datos sino cada una aparte en botzcore, que admite 16.000 letras en cada
// cosa: se encogen hasta que quepan. En los datos solo queda por qué nombre se piden (`foto-…`).

/** Cuántas caben, contando que botzcore guarda cien cosas de cada plugin. */
const most = 48;
const urls = new SvelteMap<string, string>();
const asking = new Set<string>();

/** Una foto, lo más grande que quepa: con lo que se ve de ella en una portada, basta. */
async function shrunk(file: Blob): Promise<string> {
	const picture = await createImageBitmap(file);
	for (const [side, fine] of [[720, 0.6], [640, 0.5], [540, 0.45], [480, 0.4], [400, 0.35], [320, 0.3], [240, 0.3]]) {
		const scale = Math.min(1, side / Math.max(picture.width, picture.height));
		const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(picture.width * scale)), height: Math.max(1, Math.round(picture.height * scale)) });
		canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
		const url = canvas.toDataURL('image/webp', fine);
		if (url.length <= 15_900) return url;
	}
	throw new Error('No se pudo encoger esa imagen.');
}
/** Guarda una foto en botzcore. El nombre por el que pedirla; falla, dicho para la persona, si no se puede. */
export async function keep(file: Blob): Promise<string> {
	await sweep();
	if (desk.data.photos.length >= most) throw new Error(`Caben ${most} fotos: quita alguna de una portada vieja.`);
	const url = await shrunk(file).catch(() => Promise.reject(new Error('No se pudo abrir esa imagen.')));
	const id = `foto-${crypto.randomUUID().slice(0, 18)}`;
	if (!(await kept.keepPhoto(id, url))) throw new Error('botzcore no contesta ahora, y la foto no se guardó.');
	urls.set(id, url);
	desk.data.photos.push({ id, at: Date.now() });
	return id;
}
/** De dónde se saca una foto, en cuanto se lea. */
export function urlOf(src: string | undefined): string | undefined {
	if (!src?.startsWith('foto-')) return src;
	const had = urls.get(src);
	if (!had && !asking.has(src)) {
		asking.add(src);
		void Promise.resolve(kept.photo(src)).then((url) => (url?.startsWith('data:image/') ? urls.set(src, url) : asking.delete(src)), () => asking.delete(src));
	}
	return had;
}
/** Quita las que ya no están en ninguna portada ni idea. Solo las de hace más de un día: algo que se acaba de deshacer puede volver. */
export async function sweep() {
	if (!kept.near) return;
	const said = JSON.stringify([desk.data.pieces, desk.data.proposals, desk.data.ideas, desk.data.face]);
	const loose = desk.data.photos.filter((one) => Date.now() - one.at > 86_400_000 && !said.includes(one.id));
	for (const { id } of loose) await kept.dropPhoto(id);
	if (loose.length) desk.data.photos = desk.data.photos.filter((one) => !loose.includes(one));
}
