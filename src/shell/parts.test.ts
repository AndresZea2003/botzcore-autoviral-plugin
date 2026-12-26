import { expect, test } from 'bun:test';
import { most, press, roomy, split, unpress } from './parts.ts';

test('lo comprimido se vuelve a leer igual, con acentos y emojis', async () => {
	for (const text of ['', 'a', '¿Qué? ¡Ñandú! 🍞🔥', JSON.stringify(Array.from({ length: 5000 }, (_, i) => ({ id: i * 7919, dice: `Línea ${i} con «comillas» 🥐` })))]) {
		const { text: small, bytes } = await press(text);
		expect(await unpress(small, bytes)).toBe(text);
		// Ninguna es media letra: partirlo por donde sea no lo estropea, y llega igual por JSON.
		expect(/[\uD800-\uDFFF]/.test(small)).toBe(false);
		expect(JSON.parse(JSON.stringify(small))).toBe(small);
		expect(split(small).join('')).toBe(small);
	}
});

test('un canal de años cabe', async () => {
	const words = 'pan ayer tostada receta fácil minuto sartén huevo canela leche mezcla corte plano luz mesa rápido gancho serie'.split(' ');
	let seed = 7;
	const say = (n: number) => Array.from({ length: n }, () => words[(seed = (seed * 48271) % 2147483647) % words.length]).join(' ');
	const text = JSON.stringify(Array.from({ length: 900 }, () => ({ id: crypto.randomUUID().slice(0, 8), title: say(6), script: [say(20), say(20), say(20)], versions: [say(30), say(30)] })));
	expect(split(text).length).toBeGreaterThan(most);
	expect(split((await press(text)).text).length).toBeLessThan(most);
	expect(roomy).toBeLessThan(16_000);
});
