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
