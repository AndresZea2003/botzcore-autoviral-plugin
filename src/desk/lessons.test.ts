import { expect, test } from 'bun:test';
import { bestHour, ownHour } from './craft.ts';
import { strongest } from './lessons.ts';
import type { Post } from './types.ts';

const post = (hour: number, views: number) => ({ id: `${hour}-${views}`, piece: 'p', net: 'TikTok', done: true, at: new Date(2026, 0, 5, hour).getTime(), stats: { views, saves: 0, follows: 0 } }) as unknown as Post;

test('con una publicación no se dice cuál es tu mejor hora', () => {
	expect(ownHour('TikTok', [post(3, 1200)])).toBeUndefined();
	expect(ownHour('TikTok', [post(3, 1200), post(3, 900)])).toBeUndefined();
	expect(strongest([post(3, 1200)])).toBeUndefined();
	expect(bestHour('TikTok', [post(3, 1200)])).toBe(19);
	expect(ownHour('TikTok', [post(4, 60), post(4, 90), post(5, 17000)])).toBeUndefined();
});
test('con horas que comparar, manda lo propio', () => {
	const posts = [post(12, 3000), post(12, 2600), post(20, 500), post(20, 700)];
	expect(ownHour('TikTok', posts)).toBe(12);
	expect(strongest(posts)).toEqual({ net: 'TikTok', hour: 12 });
});
