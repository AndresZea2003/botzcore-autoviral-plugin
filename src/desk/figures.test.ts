import { describe, expect, test } from 'bun:test';
import { counted, crowdOf, figuresIn, keyOf, linkOf, matching, measure, pieceOf, pulseOf, statsIn, steady, toldOf } from './figures';
import { compose, offered, resultsOf } from './pact';
import { noteOf } from './plans';
import { blank, type Data, type Post } from './types';

const hour = 3_600_000;
const now = new Date(2026, 5, 10, 12).getTime();
const piece = (id: string, title: string) => ({ id, title, out: true, since: now, hook: '' }) as unknown as Data['pieces'][number];
const post = (more: Partial<Post>) => ({ id: 'salida01', piece: 'pieza001', net: 'TikTok', at: now, by: 'yo', done: true, ...more }) as Post;
const block = (one: unknown) => 'Listo.\n```autoviral\n' + JSON.stringify([one]) + '\n```';

describe('lo que lee un bot en las redes', () => {
	test('lo que no leyó no es un cero', () => {
		expect(statsIn({ vistas: 120, megusta: 7, guardados: -1, comentarios: '3', visto: 37.7, segundos: 10.06 })).toEqual({ views: 120, likes: 7, kept: 0.377, seconds: 10.1 });
		expect(statsIn({ megusta: 7 })).toBeUndefined();
		expect(statsIn({ vistas: 0 })).toEqual({ views: 0 });
	});
	test('solo vale un enlace de esa red, y sin lo que lleva detrás', () => {
		expect(linkOf('TikTok', 'https://www.tiktok.com/@canal/video/123?lang=es')).toBe('https://www.tiktok.com/@canal/video/123');
		expect(linkOf('YouTube', 'https://www.youtube.com/watch?v=abc&t=3')).toBe('https://www.youtube.com/watch?v=abc');
		for (const bad of ['javascript:alert(1)', 'http://tiktok.com/1', 'https://tiktok.com.malo.co/1', 'https://a:b@tiktok.com/1', 7]) expect(linkOf('TikTok', bad)).toBeUndefined();
		expect(keyOf('https://www.youtube.com/watch?v=abc')).toBe(keyOf('https://www.youtube.com/shorts/abc'));
	});
	test('deja fuera lo que no se sabe de dónde es', () => {
		const got = figuresIn({ publicado: [{ red: 'tiktok', titulo: 'Uno', vistas: 5, salio: '2026-06-09T19:00' }, { red: 'otra', titulo: 'Dos', vistas: 5 }, { titulo: 'Tres', vistas: 5 }, { red: 'X', vistas: 5 }], cuentas: [{ red: 'X', seguidores: 12 }, { red: 'X', seguidores: 'muchos' }] });
		expect(got.posts).toEqual([{ net: 'TikTok', title: 'Uno', at: new Date(2026, 5, 9, 19).getTime(), stats: { views: 5 } }]);
		expect(got.crowd).toEqual([{ net: 'X', many: 12 }]);
	});
	test('reconoce lo que ya se tenía por su id, su enlace o su título', () => {
		const data = { pieces: [piece('pieza001', '¿Casualidad? Nº 1')], posts: [post({ link: 'https://www.tiktok.com/@canal/video/123' }), post({ id: 'salida02', net: 'YouTube' })] };
		const find = (one: object) => matching({ title: '', stats: { views: 1 }, ...one }, data)?.id;
		expect(find({ post: 'salida01' })).toBe('salida01');
		expect(find({ post: 'pieza001', net: 'YouTube' })).toBe('salida02');
		expect(find({ post: 'pieza001' })).toBeUndefined();
		expect(find({ net: 'TikTok', link: 'https://m.tiktok.com/v/123' })).toBe('salida01');
		expect(find({ net: 'YouTube', title: 'casualidad nº 1' })).toBe('salida02');
		expect(find({ net: 'TikTok', title: 'casualidad nº 1', link: 'https://www.tiktok.com/@canal/video/999' })).toBeUndefined();
		expect(pieceOf({ net: 'Facebook', title: 'Casualidad nº 1', stats: { views: 1 } }, data)?.id).toBe('pieza001');
	});
	test('leer menos no borra, y lo viejo no pisa lo nuevo', () => {
		const one = post({ stats: { views: 10, likes: 3, saves: 2, at: now } });
		expect(measure(one, { views: 30, likes: 5 }, now + hour)).toBe(true);
		expect(one.stats).toEqual({ views: 30, likes: 5, saves: 2, at: now + hour });
		expect(measure(one, { views: 20 }, now + 1)).toBe(false);
		expect(one.stats!.views).toBe(30);
		for (let nth = 0; nth < 60; nth++) measure(one, { views: 40 + nth }, now + (2 + nth) * hour);
		expect(one.trail!.length).toBe(24);
	});
	test('dice cuándo pasó lo mejor, y con pocas lecturas no', () => {
		const trail = (all: number[]) => ({ trail: all.map((views, nth) => ({ id: String(nth), at: now + nth * 3 * hour, views })) });
		expect(pulseOf(trail([5]))).toBeUndefined();
		expect(pulseOf(trail([0, 300, 303]))).toEqual({ hourly: 1, past: false });
		expect(pulseOf(trail([0, 300, 330, 336]))).toEqual({ hourly: 2, past: true });
		expect(pulseOf(trail([0, 300, 330, 900]))!.past).toBe(false);
	});
	test('cuenta a los que siguen una vez al día', () => {
		let all = counted([], 'TikTok', 100, now - 24 * hour);
		all = counted(all, 'TikTok', 110, now);
		all = counted(all, 'TikTok', 112, now + hour);
		expect(all.length).toBe(2);
		expect(crowdOf({ crowd: all }, now + hour)).toEqual([{ net: 'TikTok', many: 112, at: now + hour, gained: 12 }]);
	});
	test('lo mismo da siempre el mismo id, y cada cosa el suyo', () => {
		expect(steady('a pieza 0')).toBe(steady('a pieza 0'));
		expect(steady('a pieza 0').slice(0, 8)).not.toBe(steady('a pieza 1').slice(0, 8));
	});
});

describe('lo que se le cuenta', () => {
	const data = (): Data => ({ ...blank(), pieces: [piece('pieza001', 'Uno')], posts: [post({ stats: { views: 500, likes: 40, kept: 0.377, seconds: 10.1 } })] });
	test('van todas las cifras que se saben, y solo esas', () => {
		expect(toldOf(data().posts[0])).toBe('TikTok: 500 vistas, 40 me gusta, se ve el 37,7 %, 10,1 s de media');
		expect(resultsOf(data()).join('\n')).not.toContain('guardados');
	});
	test('el formato que se le da es el que se entiende', () => {
		const shape = compose('Hola', data(), { does: '' }, () => 'pide').match(/\{"hace":"cifras".*?\]\}(?=\.)/)![0];
		expect(JSON.parse(shape).hace).toBe('cifras');
		const got = offered(block({ hace: 'cifras', publicado: [{ red: 'TikTok', titulo: 'Dos', vistas: 9 }], cuentas: [{ red: 'TikTok', seguidores: 3 }] }), { id: 'm', bot: 'b', at: now }, data());
		expect(got.figures.posts.length).toBe(1);
		expect(got.figures.crowd.length).toBe(1);
		expect(got.proposals).toEqual([]);
	});
	test('en una tarea a una hora también lo sabe, y no se corta', () => {
		const note = noteOf({ ...data(), name: 'Canal' }, 'Mira cifras', () => 'pide', true);
		expect(note).toContain('"hace":"cifras"');
		expect(note).toContain('500 vistas');
		expect(note.length).toBeLessThan(3700);
	});
	test('lo recién salido no es lo peor', () => {
		const day = 24 * hour;
		const all = [[1, 5], [3, 900], [5, 100], [7, 300]].map(([ago, views], nth) => ({ piece: { ...piece(`pieza00${nth}`, `Pieza ${nth}`), since: Date.now() - ago * day }, post: post({ id: `salida0${nth}`, piece: `pieza00${nth}`, at: Date.now() - ago * day, stats: { views } }) }));
		const said = resultsOf({ pieces: all.map((one) => one.piece), posts: all.map((one) => one.post), crowd: [] }).join('\n');
		expect(said).toContain('Lo que mejor fue: «Pieza 1» con 3,0 veces lo normal. Lo que peor: «Pieza 2»');
	});
});
