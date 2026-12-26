(n, does, chosen) => {
	// Halla una de las cosas que `see.js` numeró, dice qué es ahora mismo y la deja lista: dónde está, para pulsarla con el ratón de
	// verdad; o con el cursor dentro y lo que tenía seleccionado, para escribirle encima. Con `n` a cero, lo que tenga el cursor.
	const here = window[Symbol.for('redes.cosas')];
	if (!here) return { wrong: 'La página cambió. Mírala otra vez.' };
	let one = n ? here.kept[n - 1]?.deref() : document.activeElement;
	while (!n && one?.shadowRoot?.activeElement) one = one.shadowRoot.activeElement;
	if (!n && (!one || one === document.body)) return { none: true };
	if (!one || !one.isConnected) return { wrong: 'Ese número ya no está en la página. Mírala otra vez.' };
	const said = here.describe(one) ?? { kind: 'botón', label: '' };
	if (does === 'say') return said;
	one.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
	if (does === 'focus') {
		one.focus();
		if (typeof one.select === 'function') one.select();
		else if (one.isContentEditable) {
			const range = document.createRange();
			range.selectNodeContents(one);
			const selection = getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
		}
		const active = one.getRootNode().activeElement;
		return active === one || one.contains(active) ? { ok: true } : { wrong: 'No se pudo poner el cursor ahí.' };
	}
	if (does === 'choose') {
		if (one.tagName !== 'SELECT') return { wrong: 'Eso no es una lista.' };
		const wanted = String(chosen).trim().toLowerCase();
		const option = [...one.options].find((each) => each.innerText.trim().toLowerCase() === wanted) ?? [...one.options].find((each) => each.innerText.toLowerCase().includes(wanted));
		if (!option) return { wrong: 'Esa opción no está en la lista.' };
		one.value = option.value;
		one.dispatchEvent(new Event('input', { bubbles: true }));
		one.dispatchEvent(new Event('change', { bubbles: true }));
		return { ok: true };
	}
	const box = one.getBoundingClientRect();
	const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
	// Lo que recibe el clic ha de ser eso, y no algo que se le haya puesto encima.
	let hit = document.elementFromPoint(x, y);
	while (hit?.shadowRoot?.elementFromPoint(x, y) && hit.shadowRoot.elementFromPoint(x, y) !== hit) hit = hit.shadowRoot.elementFromPoint(x, y);
	if (!hit || !(one.contains(hit) || hit.contains(one) || one.shadowRoot?.contains(hit))) return { wrong: 'Hay algo encima de eso, como un aviso. Ciérralo o mira la página otra vez.' };
	return { x, y };
}
