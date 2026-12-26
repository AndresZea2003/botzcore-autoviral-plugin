// Componer con letra de madera: en qué tamaño y con qué anchura va cada renglón para llenar el ancho. Archivo se estira de 62 a 125, y
// aquí está lo que avanza cada letra, en milésimas del cuerpo, en sus dos extremos y en medio (medido en el navegador, con peso 850).
const axis = [62, 100, 125] as const;
const advances: Record<string, readonly [number, number, number]> = {
	'0': [435, 646, 799], '1': [366, 646, 717], '2': [422, 646, 796], '3': [432, 646, 801], '4': [425, 646, 800], '5': [432, 646, 801], '6': [436, 646, 803],
	'7': [388, 646, 740], '8': [424, 646, 816], '9': [436, 646, 803], 'A': [515, 762, 943], 'B': [490, 762, 922], 'C': [509, 765, 941], 'D': [506, 767, 933],
	'E': [457, 711, 861], 'F': [399, 654, 803], 'G': [538, 824, 1012], 'H': [509, 810, 999], 'I': [253, 349, 384], 'J': [440, 648, 749], 'K': [506, 801, 970],
	'L': [422, 645, 770], 'M': [691, 943, 1163], 'N': [513, 810, 997], 'O': [549, 821, 1010], 'P': [479, 710, 863], 'Q': [549, 821, 1010], 'R': [503, 764, 938],
	'S': [461, 709, 875], 'T': [466, 698, 863], 'U': [499, 808, 979], 'V': [481, 754, 921], 'W': [716, 989, 1221], 'X': [493, 757, 950], 'Y': [480, 755, 942],
	'Z': [469, 702, 867], 'Á': [515, 762, 943], 'É': [457, 711, 861], 'Í': [253, 349, 384], 'Ó': [549, 821, 1010], 'Ú': [499, 808, 979], 'Ü': [499, 808, 979],
	'Ñ': [513, 810, 997], ' ': [113, 185, 297], '.': [217, 325, 365], ',': [217, 325, 365], ':': [222, 334, 358], ';': [222, 334, 365], '¿': [417, 611, 729],
	'?': [417, 611, 729], '¡': [262, 324, 374], '!': [262, 324, 374], '-': [240, 333, 416], '«': [469, 590, 632], '»': [469, 590, 632], '%': [723, 992, 1149],
	'&': [550, 852, 1033], '/': [275, 304, 308], '+': [518, 655, 743], "'": [206, 271, 301], '(': [377, 382, 380], ')': [377, 382, 380], '#': [490, 642, 765],
	'$': [388, 595, 729], '…': [651, 992, 1092]
};
const usual = [490, 760, 930] as const;
const cap = 0.7;

export function widthOf(text: string, stretch: number): number {
	const at = stretch < axis[1] ? 0 : 1;
	const part = (stretch - axis[at]) / (axis[at + 1] - axis[at]);
	return [...text].reduce((sum, one) => {
		const each = advances[one] ?? usual;
		return sum + each[at] + (each[at + 1] - each[at]) * part;
	}, 0) / 1000;
}

type Set = { text: string; size: number; stretch: number; high: number; base: number; fit: boolean };
/** Los renglones de unas palabras, para llenar un ancho sin pasarse de un alto. */
export function setting(words: string, width: number, height: number): Set[] {
	const lines = words.toUpperCase().split('\n').map((one) => one.trim()).filter(Boolean).slice(0, 5);
	const gap = 9;
	const each = (height - gap * (lines.length - 1)) / Math.max(1, lines.length);
	const sized = lines.map((text) => {
		const wants = width / (each / cap);
		const [slim, wide] = [widthOf(text, 62), widthOf(text, 125)];
		let low = 62;
		let high = 125;
		if (wants <= slim) high = 62;
		else if (wants >= wide) low = 125;
		else
			for (let at = 0; at < 12; at++) {
				const mid = (low + high) / 2;
				if (widthOf(text, mid) < wants) low = mid;
				else high = mid;
			}
		// De tres en tres: cada anchura distinta es una letra que el navegador tiene que preparar, y la diferencia no se ve.
		const stretch = 62 + Math.floor(((wants >= wide ? 125 : high) - 62) / 3) * 3;
		const size = Math.min(width / widthOf(text, stretch), (each / cap) * 1.25);
		return { text, stretch, size, fit: size * widthOf(text, stretch) > width * 0.9 };
	});
	/** Lo que sube una tilde por encima de la letra: en el primer renglón se saldría del afiche, y en los demás taparía el de arriba. */
	const rise = (text: string) => (/[ÁÉÍÓÚÜÑ]/.test(text) ? 0.17 : 0);
	const total = sized.reduce((sum, one) => sum + one.size * (cap + rise(one.text)), 0) + gap * (lines.length - 1);
	const shrink = Math.min(1, height / total);
	let y = 0;
	return sized.map((one) => {
		const size = one.size * shrink;
		const high = size * cap;
		const base = y + size * rise(one.text) + high;
		y = base + gap;
		return { ...one, size, high, base };
	});
}
