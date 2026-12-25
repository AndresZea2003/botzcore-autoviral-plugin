import { expect, test } from 'bun:test';
import { monthOf } from './lessons.ts';
import type { Post } from './types.ts';

const post = (at: Date, views: number, follows = 0) => ({ id: String(+at), piece: 'p', net: 'TikTok', at: +at, by: 'yo', stats: { views, saves: 0, follows } }) as unknown as Post;
const today = new Date(2026, 11, 10, 12);

test('compara con el mes pasado solo hasta el mismo día', () => {
	const month = monthOf([post(new Date(2026, 11, 3), 1500, 30), post(new Date(2026, 10, 10, 23), 1000), post(new Date(2026, 10, 11), 9000)], today);
	expect(month).toMatchObject({ now: 1500, before: 1000, follows: 30, many: 1, going: 'mejor' });
	expect(month.by).toBeCloseTo(0.5);
});
test('una diferencia pequeña es ir igual, y sin nada antes no se compara', () => {
	expect(monthOf([post(new Date(2026, 11, 3), 1030), post(new Date(2026, 10, 3), 1000)], today).going).toBe('igual');
	expect(monthOf([post(new Date(2026, 11, 3), 1030)], today).going).toBeUndefined();
});
test('un mes largo se compara con uno corto entero, sin contar nada del de ahora', () => {
	const month = monthOf([post(new Date(2026, 1, 28, 20), 100), post(new Date(2026, 2, 1), 50)], new Date(2026, 2, 31, 23));
	expect(month).toMatchObject({ now: 50, before: 100, going: 'peor' });
});
