import { written } from '../desk/craft';
import { desk } from '../desk/desk.svelte';
import { nets } from '../desk/nets.svelte';
import type { Comment, Net, Post } from '../desk/types';
import { goto } from '../shell/route.svelte';
import { shell } from './shell.svelte';

// Los encargos para dentro de una red, dichos como se le dirán al bot. La persona los ve y los puede cambiar antes de mandarlos.

/** Los que se piden siempre. */
export const asks = [
	{ label: 'Traer comentarios nuevos', ask: 'Mira los comentarios de mis últimas publicaciones y trae los que nadie haya contestado, tal cual están.' },
	{ label: 'Traer mensajes', ask: 'Mira mis mensajes sin leer desde la lista, sin abrirlos, y trae de quién son y lo que se ve de cada uno.' },
	{ label: 'Traer las cifras', ask: 'Busca las vistas, guardados y seguidores nuevos de mis últimas publicaciones y tráeme las cifras.' }
];
/** Abre el encargo; sin estar dentro de la red, primero se entra. */
export function send(what: { net?: Net; ask?: string; post?: string; comment?: string }) {
	if (what.net ? nets.inside(what.net) : nets.open.length) return void (shell.sending = what);
	void goto('/redes');
	if (what.net) shell.joining = what.net;
	else shell.tell('Primero entra en una de tus redes');
}
export function publishing(post: Post): string {
	const piece = desk.piece(post.piece);
	const version = piece?.versions.find((one) => one.net === post.net);
	const text = [version?.title, version && written(version)].filter(Boolean).join('\n\n') || piece?.title || '';
	return `Publica ahora en ${post.net} el archivo adjunto con este texto, tal cual:\n\n${text}`;
}
export const answering = (one: Comment, text: string): string =>
	`Busca ${one.private ? 'el mensaje' : 'el comentario'} de ${one.who} que dice «${one.text}» y contéstale ${text ? `esto, tal cual:\n\n${text}` : 'como lo haría yo.'}`;
