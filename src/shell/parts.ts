// En cuántos trozos se guarda algo: botzcore admite 16.000 letras en cada cosa que un plugin le da a guardar, y cien cosas.

export const roomy = 15_500;
/** Cuántos trozos como mucho: el doble cabe, porque lo nuevo se escribe al lado de lo viejo y solo entonces lo sustituye. */
export const most = 24;

export function split(text: string, size = roomy): string[] {
	const out: string[] = [];
	for (let at = 0; at < text.length; ) {
		let end = Math.min(text.length, at + size);
		// Sin partir por la mitad una letra que ocupa dos, como un emoji.
		if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
		out.push(text.slice(at, end));
		at = end;
	}
	return out;
}

/** Una huella de lo guardado, para saber al leerlo que está entero. */
export function mark(text: string): string {
	let [a, b] = [0x811c9dc5, 0x1000193];
	for (let at = 0; at < text.length; at++) {
		const code = text.charCodeAt(at);
		a = Math.imul(a ^ code, 0x01000193);
		b = Math.imul(b + code, 0x5bd1e995) ^ (b >>> 13);
	}
	return `${text.length.toString(36)}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

// Un canal con mucho hecho no cabe tal cual. A partir de aquí se guarda comprimido, en letras de quince bits: botzcore cuenta letras y no
// lo que pesan, y caben unas diez veces más. Lo pequeño sigue como siempre.
export const tight = 8;

const first = 0x1000;
const through = async (bytes: Uint8Array<ArrayBuffer>, how: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer());

export async function press(text: string): Promise<{ text: string; bytes: number }> {
	const bytes = await through(new TextEncoder().encode(text), new CompressionStream('gzip'));
	const codes = new Uint16Array(Math.ceil((bytes.length * 8) / 15));
	let [held, bits, to] = [0, 0, 0];
	for (const byte of bytes) {
		held = (held << 8) | byte;
		bits += 8;
		if (bits < 15) continue;
		bits -= 15;
		codes[to++] = first + (held >> bits);
		held &= (1 << bits) - 1;
	}
	if (bits) codes[to++] = first + (held << (15 - bits));
	let out = '';
	for (let at = 0; at < to; at += 8192) out += String.fromCharCode(...codes.subarray(at, Math.min(to, at + 8192)));
	return { text: out, bytes: bytes.length };
}
export async function unpress(text: string, size: number): Promise<string> {
	const bytes = new Uint8Array(size);
	let [held, bits, to] = [0, 0, 0];
	for (let at = 0; at < text.length; at++) {
		held = (held << 15) | (text.charCodeAt(at) - first);
		bits += 15;
		while (bits >= 8 && to < size) {
			bits -= 8;
			bytes[to++] = held >> bits;
			held &= (1 << bits) - 1;
		}
		if (to >= size) break;
	}
	return new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip')));
}
