import { describe, expect, test } from 'bun:test';
import { heard, opening, unseen } from './errand';
import { offered } from './pact';
import { blank } from './types';

const said = (...list: object[]) => `Va.\n\`\`\`autoviral\n${JSON.stringify(list)}\n\`\`\``;

describe('lo que contesta un bot dentro de una red', () => {
	test('pasos, y no más de seis', () => {
		const got = heard(said(...Array.from({ length: 9 }, () => ({ paso: 'ver' }))));
		expect('steps' in got && got.steps.length).toBe(6);
	});
	test('si dice pasos y que acabó a la vez, primero los pasos', () => {
		expect('steps' in heard(said({ paso: 'clic', n: 3 }, { fin: 'Publicado' }))).toBe(true);
	});
	test('al acabar trae comentarios y cifras, y deja fuera lo que no vale', () => {
		const got = heard(said({ fin: 'Listo', comentarios: [{ quien: 'ana', texto: '¿Cuánto?', tipo: 'raro' }, { quien: '', texto: 'x' }], cifras: [{ publicacion: 'abcdef12', vistas: 120, guardados: -4 }, { publicacion: 'abcdef12', vistas: '12' }] }));
		if (!('end' in got)) throw new Error('no acabó');
		expect(got.end.comments).toEqual([{ who: 'ana', text: '¿Cuánto?', kind: 'elogio', private: false }]);
		expect(got.end.stats).toEqual([{ post: 'abcdef12', stats: { views: 120, saves: 0, follows: 0 } }]);
	});
	test('sin un bloque que se entienda, lo que dijo', () => {
		expect(heard('Hola')).toEqual({ lost: 'Hola' });
		expect('lost' in heard('```autoviral\n{mal\n```')).toBe(true);
	});
	test('un comentario que ya estaba no entra dos veces', () => {
		const one = { who: '@Ana', text: 'Hola  a todos', kind: 'elogio' as const, private: false };
		expect(unseen('X', [one, one], []).length).toBe(1);
		expect(unseen('X', [one], [{ net: 'X', who: 'ana', text: 'hola a todos' }])).toEqual([]);
		expect(unseen('X', [one], [{ net: 'TikTok', who: 'ana', text: 'hola a todos' }]).length).toBe(1);
	});
	test('el encargo dice hasta dónde llega', () => {
		const data = blank();
		expect(opening({ net: 'X', way: 'mira', ask: 'Mira' }, data, '<pagina></pagina>')).toContain('solo miras');
		expect(opening({ net: 'X', way: 'prepara', ask: 'Publica', file: 'a.mp4' }, data, '')).toContain('«a.mp4»');
	});
});

describe('recursos e imágenes en lo que dice un bot', () => {
	const read = (...list: object[]) => offered(said(...list), { id: 'dicho', bot: 'bot', at: 1 }, blank());
	test('mirar y guardar', () => {
		const got = read({ hace: 'mirar', recursos: ['rec-12345678', 3, 'x'] }, { hace: 'recurso', archivo: 2, nombre: 'Intro', para: 'Abrir' });
		expect(got.looks).toEqual(['rec-12345678']);
		expect(got.saves).toEqual([{ file: 2, name: 'Intro', about: 'Abrir' }]);
	});
	test('una idea con su portada y su imagen', () => {
		const got = read({ hace: 'idea', titulo: 'Pan', porque: 'Porque sí', portada: { texto: 'Pan', tinta: 'cielo', dibujo: 'sol' }, imagen: 1 });
		const [one] = got.proposals;
		expect(one.does === 'idea' && one.idea.cover?.words).toBe('Pan');
		expect(got.pictures).toEqual([{ idea: one.id, title: 'Pan', picture: 1 }]);
	});
	test('un encargo solo en una red que existe', () => {
		expect(read({ hace: 'red', red: 'Instagram', encargo: 'Mira' }).proposals.length).toBe(1);
		expect(read({ hace: 'red', red: 'Otra', encargo: 'Mira' }).proposals.length).toBe(0);
	});
});
