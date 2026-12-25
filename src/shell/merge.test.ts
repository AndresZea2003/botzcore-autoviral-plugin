import { expect, test } from 'bun:test';
import { merge } from './merge.ts';
import { mark, split } from './parts.ts';

const base = { id: 'x', name: 'Uno', tasks: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }] };

test('junta lo que cada lado añadió, cambió y quitó', () => {
	const ours = { ...base, tasks: [{ id: 'a', text: 'A mía' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }] };
	const theirs = { ...base, name: 'Dos', tasks: [{ id: 'a', text: 'A' }, { id: 'd', text: 'D' }] };
	expect(merge(base, ours, theirs)).toEqual({ id: 'x', name: 'Dos', tasks: [{ id: 'a', text: 'A mía' }, { id: 'c', text: 'C' }, { id: 'd', text: 'D' }] });
});
test('lo quitado aquí no vuelve, salvo que allí lo cambiaran', () => {
	const ours = { ...base, tasks: [] as typeof base.tasks };
	expect(merge(base, ours, { ...base, name: 'Z' }).tasks).toEqual([]);
	expect(merge(base, ours, { ...base, tasks: [base.tasks[0], { id: 'b', text: 'B suya' }] }).tasks).toEqual([{ id: 'b', text: 'B suya' }]);
});
test('sin cambios aquí, vale lo de allí', () => expect(merge(base, structuredClone(base), { ...base, name: 'Otro' })).toEqual({ ...base, name: 'Otro' }));
test('partido y vuelto a juntar es lo mismo, sin romper emojis', () => {
	const text = 'añó🎬'.repeat(9000);
	const parts = split(text);
	expect(parts.every((one) => one.length <= 15_500 && one.isWellFormed())).toBe(true);
	expect(parts.join('')).toBe(text);
	expect(mark(parts.join(''))).toBe(mark(text));
	expect(mark(`${text.slice(0, -2)}xx`)).not.toBe(mark(text));
	expect(split('')).toEqual([]);
});
