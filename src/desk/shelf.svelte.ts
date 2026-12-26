import { SvelteMap } from 'svelte/reactivity';
import { heart, type Attached } from '../shell/heart.svelte';
import { motor } from '../shell/motor.svelte';
import { desk, type Brought } from './desk.svelte';
import { keep as small } from './files';
import type { Asset, Owner } from './types';

// La carpeta de recursos: referencias de la persona y lo que hacen sus bots. Un bot ve los nombres y para qué sirve cada cosa, y pide las
// que quiera mirar: se le mandan a su conversación. Lo que hace y adjunta, si dice que lo guarda, acaba también aquí.

/** Lo que cabe de un archivo en un mensaje a un bot, y cuántos (botzcore, attached). */
const largest = 50 * 1024 * 1024;
const together = 8;
const urls = new SvelteMap<string, string>();
const asking = new Set<string>();

export const kindOf = (one: Pick<Asset, 'kind' | 'link'>) => (one.link ? 'enlace' : one.kind.startsWith('image/') ? 'imagen' : one.kind.startsWith('video/') ? 'video' : one.kind.startsWith('audio/') ? 'audio' : 'archivo');

/** Lo que es un archivo por su nombre, cuando nadie lo dice o lo dicen a medias: un dibujo animado suele llegar como texto. */
const kinds: Record<string, string> = { svg: 'image/svg+xml', gif: 'image/gif', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', html: 'text/html', json: 'application/json', pdf: 'application/pdf' };
export const kindBy = (name: string, said = '') => kinds[name.split('.').at(-1)!.toLowerCase()] ?? (said || 'application/octet-stream');

/** Una imagen pequeña de una foto, o de un video a medio segundo. */
async function miniature(file: Blob): Promise<Blob | undefined> {
	const draw = async (from: CanvasImageSource, width: number, height: number) => {
		const scale = Math.min(1, 480 / Math.max(width, height, 1));
		const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) });
		canvas.getContext('2d')!.drawImage(from, 0, 0, canvas.width, canvas.height);
		return (await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.75))) ?? undefined;
	};
	if (file.type === 'image/svg+xml') {
		const src = URL.createObjectURL(file);
		try {
			const picture = Object.assign(new Image(), { src });
			await picture.decode();
			// Un dibujo no pierde al agrandarlo: siempre a buen tamaño, con su forma.
			const shape = (picture.naturalWidth || 4) / (picture.naturalHeight || 5);
			return await draw(picture, shape < 1 ? 480 * shape : 480, shape < 1 ? 480 : 480 / shape);
		} finally {
			URL.revokeObjectURL(src);
		}
	}
	if (file.type.startsWith('image/')) {
		const picture = await createImageBitmap(file);
		return draw(picture, picture.width, picture.height);
	}
	if (!file.type.startsWith('video/')) return;
	const src = URL.createObjectURL(file);
	try {
		const video = Object.assign(document.createElement('video'), { src, muted: true, playsInline: true, preload: 'auto' });
		await new Promise((done, fail) => ((video.onloadeddata = done), (video.onerror = fail), setTimeout(fail, 8000)));
		video.currentTime = Math.min(0.5, (video.duration || 1) / 2);
		await new Promise((done) => ((video.onseeked = done), setTimeout(done, 3000)));
		return await draw(video, video.videoWidth, video.videoHeight);
	} finally {
		URL.revokeObjectURL(src);
	}
}

class Shelf {
	/** Cuánto lleva lo que se está guardando, de 0 a 1. */
	keeping = $state<number>();
	/** Lo que hay, lo último primero. */
	get all(): Asset[] {
		return [...desk.data.assets].sort((a, b) => b.at - a.at);
	}
	get = (id: string) => desk.data.assets.find((one) => one.id === id);

	/** Guarda un archivo. Su id; falla, dicho para la persona, si no se puede. */
	async keep(given: Blob, what: { name: string; by: Owner; about?: string; for?: string }): Promise<string> {
		const id = `rec-${crypto.randomUUID().slice(0, 23)}`;
		const kind = kindBy(given instanceof File ? given.name : '', given.type);
		const file = kind === given.type ? given : new Blob([given], { type: kind });
		this.keeping = 0;
		try {
			const mini = await miniature(file).catch(() => undefined);
			await motor.send('keep', { id }, file, (part) => (this.keeping = part));
			if (mini) await motor.send('keep', { id: `${id}-m` }, mini);
			desk.data.assets.push({ id, kind, size: file.size, at: Date.now(), ...what, ...(mini && { mini: true }) });
			return id;
		} finally {
			this.keeping = undefined;
		}
	}
	/** Apunta algo de fuera, por su enlace. */
	link(link: string, what: { name: string; by: Owner; about?: string; for?: string }) {
		desk.data.assets.push({ id: `rec-${crypto.randomUUID().slice(0, 23)}`, kind: 'text/uri-list', size: 0, at: Date.now(), link, ...what });
	}
	async drop(id: string) {
		const one = this.get(id);
		if (!one) return;
		if (!one.link) for (const it of [id, ...(one.mini ? [`${id}-m`] : [])]) await motor.ask('drop', { id: it });
		desk.data.assets = desk.data.assets.filter((it) => it.id !== id);
	}
	/** Su imagen pequeña, en cuanto se lea. */
	mini = (id: string): string | undefined => (this.get(id)?.mini ? this.#url(`${id}-m`, 'image/webp') : undefined);
	#url(id: string, kind: string): string | undefined {
		const had = urls.get(id);
		if (!had && !asking.has(id)) {
			asking.add(id);
			void motor.fetch(id, kind).then((blob) => blob && urls.set(id, URL.createObjectURL(blob)), () => setTimeout(() => asking.delete(id), 15_000));
		}
		return had;
	}
	/** De dónde se ve entero. Falla si ya no está. */
	async whole(one: Asset): Promise<string> {
		const had = urls.get(one.id);
		if (had) return had;
		const blob = await motor.fetch(one.id, one.kind);
		if (!blob) throw new Error('Ese archivo ya no está en la máquina que guarda tu canal.');
		const url = URL.createObjectURL(blob);
		urls.set(one.id, url);
		return url;
	}
	async file(one: Asset): Promise<File> {
		const blob = await motor.fetch(one.id, one.kind);
		if (!blob) throw new Error(`«${one.name}» ya no está en la máquina que guarda tu canal.`);
		return new File([blob], named(one), { type: one.kind });
	}

	/** Lo que un bot dejó en lo que dijo que tiene que ver con archivos: lo que quiere mirar, lo que guarda y las imágenes de sus ideas. */
	async brought(it: Brought): Promise<void> {
		const files: [Attached | { name: string; kind: string; size: number }, () => Promise<Blob>][] = [
			...(it.said.files ?? []).map((one): [Attached, () => Promise<Blob>] => [one, async () => (await heart.bring(it.bot, one), (await fetch(heart.whole(one.id)!)).blob())]),
			...(it.said.pointed ?? []).map((one, nth): [typeof one, () => Promise<Blob>] => [one, () => heart.fetch(it.bot, it.session, it.said.id, nth, one)])
		];
		const typed = async (nth: number) => {
			const [one, bring] = files[nth];
			const blob = await bring();
			return new File([blob], one.name, { type: kindBy(one.name, one.kind) });
		};
		for (const one of it.saves) {
			if (!files[one.file - 1]) continue;
			const name = one.name || files[one.file - 1][0].name;
			// Leído dos veces, sigue siendo uno.
			if (desk.data.assets.some((had) => had.by === it.bot && had.name === name && had.at > it.said.at)) continue;
			await this.keep(await typed(one.file - 1), { name, by: it.bot, for: it.bot, ...(one.about && { about: one.about }) });
		}
		const pictures = files.map((one, nth) => ({ one, nth })).filter(({ one }) => one[0].kind.startsWith('image/'));
		for (const { idea, title, picture } of it.pictures) {
			const at = pictures[picture - 1];
			if (!at || desk.pictured(idea)) continue;
			const blob = await typed(at.nth);
			const photo = await small(blob);
			desk.picture(idea, photo);
			await this.keep(blob, { name: title, by: it.bot, about: 'Imagen de una idea' }).catch(() => undefined);
		}
		if (it.looks.length) {
			const wanted = it.looks.flatMap((id) => desk.data.assets.filter((one) => one.id.startsWith(id) && !one.link && (!one.for || one.for === it.bot))).slice(0, together);
			const put: Attached[] = [];
			const missed: string[] = [];
			for (const one of wanted) {
				try {
					if (one.size > largest) throw new Error('grande');
					put.push(await heart.put(it.bot, await this.file(one), () => undefined));
				} catch {
					missed.push(one.name);
				}
			}
			const told = [put.length ? 'Aquí tienes lo que pediste de tu carpeta. Sigue con el encargo.' : 'No se pudo traer nada de tu carpeta. Sigue sin ello, o dilo.', ...(missed.length ? [`No se pudo traer: ${missed.join(', ')}.`] : [])].join(' ');
			await desk.serve(it.bot, it.room, told, put, it.handed + 1);
		}
	}
}
/** Con qué nombre se da, con su terminación. */
export function named(one: Pick<Asset, 'name' | 'kind'>): string {
	if (/\.\w{2,5}$/.test(one.name)) return one.name;
	const end = one.kind.split(';')[0].split('/')[1]?.replace('jpeg', 'jpg').replace('quicktime', 'mov').replace('svg+xml', 'svg').replace('plain', 'txt').replace('mpeg', 'mp3');
	return end && /^\w{2,5}$/.test(end) ? `${one.name}.${end}` : one.name;
}

export const shelf = new Shelf();
desk.bringer = (it) => void shelf.brought(it).catch((wrong) => (desk.troubles[it.room] = wrong instanceof Error ? wrong.message : 'No se pudo guardar un archivo del bot.'));
