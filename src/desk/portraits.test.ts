import { expect, test } from 'bun:test';
import { handleIn, tubeOf, tubeShots } from './figures.ts';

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
