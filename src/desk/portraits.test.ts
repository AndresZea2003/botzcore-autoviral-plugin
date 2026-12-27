import { expect, test } from 'bun:test';
import { handleIn, paired, playerOf, tubeOf, tubeShots } from './figures.ts';
import type { Piece, Post } from './types.ts';

test('el video de YouTube se reconoce se escriba como se escriba', () => {
	for (const link of ['https://www.youtube.com/shorts/abcDEF_-123', 'https://www.youtube.com/watch?v=abcDEF_-123', 'https://youtu.be/abcDEF_-123', 'https://studio.youtube.com/video/abcDEF_-123/edit']) expect(tubeOf(link)).toBe('abcDEF_-123');
	expect(tubeOf('https://www.youtube.com/@canal/shorts')).toBeUndefined();
	expect(tubeOf('https://www.youtube.com/shorts/..%2F..%2Fx')).toBeUndefined();
	expect(tubeShots('abcDEF_-123')[0]).toBe('https://i.ytimg.com/vi/abcDEF_-123/oardefault.jpg');
});
test('la cuenta sale del enlace si va escrita', () => {
	expect(handleIn('https://www.tiktok.com/@prueba.uno/video/7')).toBe('@prueba.uno');
	expect(handleIn('https://www.youtube.com/shorts/abcDEF_-123')).toBeUndefined();
});
test('cada red se ve en su reproductor, y lo que no es un video no se reproduce', () => {
	expect(playerOf({ net: 'YouTube', link: 'https://www.youtube.com/shorts/abcDEF_-123' })?.src).toStartWith('https://www.youtube-nocookie.com/embed/abcDEF_-123?');
	expect(playerOf({ net: 'TikTok', link: 'https://www.tiktok.com/@prueba/video/7123456789' })?.src).toStartWith('https://www.tiktok.com/player/v1/7123456789?');
	expect(playerOf({ net: 'Instagram', link: 'https://www.instagram.com/prueba/reel/Dabc_-12' })).toEqual({ src: 'https://www.instagram.com/reel/Dabc_-12/embed/', page: true });
	expect(playerOf({ net: 'Facebook', link: 'https://www.facebook.com/reel/149228' })?.src).toContain('href=https%3A%2F%2Fwww.facebook.com%2Freel%2F149228&');
	for (const [net, link] of [['Facebook', 'https://www.facebook.com/photo/12'], ['X', 'https://x.com/prueba/status/1'], ['Instagram', 'https://www.instagram.com/p/Dabc_-12'], ['YouTube', 'https://otra.com/shorts/abcDEF_-123'], ['TikTok', undefined]] as const) expect(playerOf({ net, link })).toBeUndefined();
});
test('lo apuntado sin enlace lo encuentra por su título, y si hay duda se queda sin él', () => {
	const pieces = [['a', 'Un 1 % al día parece nada. En un año es ×37,8'], ['b', 'Nadie está pensando en ti: el efecto foco'], ['c', 'Repetido para probar'], ['d', 'Corto'], ['e', 'Ya lo tenía de antes']].map(([id, title]) => ({ id, title }) as Piece);
	const posts = pieces.map(({ id }) => ({ id: `s${id}`, piece: id, net: 'YouTube', at: 1, by: 'yo', done: true, ...(id === 'e' && { link: 'https://www.youtube.com/shorts/eeeeeeeeeee' }) }) as Post);
	const at = (id: string, title: string) => ({ link: `https://www.youtube.com/shorts/${id.repeat(11)}`, title });
	const videos = [at('1', 'Un 1 % al día parece nada. En un año es ×37,8'), at('2', 'Nadie está pensando en ti: el efecto foco #psicologia #shorts'), at('3', 'Repetido para probar'), at('4', 'Repetido para probar'), at('5', 'Corto y con más cosas'), at('e', 'Ya lo tenía de antes')];
	expect(paired(videos, 'YouTube', { posts, pieces }).map(({ post, link }) => [post.id, link.at(-1)])).toEqual([['sa', '1'], ['sb', '2']]);
	expect(paired(videos, 'TikTok', { posts, pieces })).toEqual([]);
});
