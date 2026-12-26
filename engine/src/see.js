(() => {
	// Lo que un bot ve de la página: su texto, y lo que en ella se puede pulsar o rellenar, numerado. Los números se
	// guardan en la página (bajo un símbolo, sin tocar lo que ella pinta) para que `act.js` halle luego cada cosa.
	const cap = (text, most) => {
		text = String(text ?? '')
			.replace(/[ \t ]+/g, ' ')
			.replace(/\s*\n\s*/g, '\n')
			.trim();
		return text.length > most ? `${text.slice(0, most)}…` : text;
	};
	const seen = (one) => {
		const box = one.getBoundingClientRect();
		if (box.width < 4 || box.height < 4) return false;
		const style = getComputedStyle(one);
		return style.visibility !== 'hidden' && style.display !== 'none' && style.opacity !== '0';
	};
	const labelled = (one) => cap(one.getAttribute('aria-label') || (one.labels && one.labels[0]?.innerText) || one.getAttribute('aria-placeholder') || one.getAttribute('placeholder') || one.getAttribute('data-placeholder') || one.getAttribute('name') || one.id || '', 90);
	// Lo que se lee y lo que dice ser, las dos cosas: una sola podría callar lo que hace.
	const named = (one) => {
		const [read, told] = [cap(one.innerText || one.value || '', 160), cap(one.getAttribute('aria-label') || one.getAttribute('title') || '', 160)];
		if (read && told && !read.toLowerCase().includes(told.toLowerCase()) && !told.toLowerCase().includes(read.toLowerCase())) return cap(`${told} · ${read}`, 200);
		return (told.length > read.length ? told : read) || cap(one.getAttribute('name') || one.querySelector?.('img[alt]')?.getAttribute('alt') || one.querySelector?.('[aria-label]')?.getAttribute('aria-label') || one.querySelector?.('svg title')?.textContent || '', 90);
	};
	const typed = (one) => one.isContentEditable || one.tagName === 'TEXTAREA' || ['textbox', 'searchbox'].includes(one.getAttribute('role'));
	const describe = (one) => {
		const tag = one.tagName.toLowerCase();
		const role = one.getAttribute('role') ?? '';
		const type = tag === 'input' ? (one.getAttribute('type') || 'text').toLowerCase() : '';
		if (type === 'hidden' || type === 'file') return;
		if (tag === 'input' && /^(checkbox|radio)$/.test(type)) return { kind: 'casilla', role, label: labelled(one), value: one.checked ? 'marcada' : 'sin marcar' };
		if ((tag === 'input' && !/^(submit|button|reset|image)$/.test(type)) || typed(one)) {
			const label = labelled(one);
			const secret = type === 'password' || /one-time-code|cc-|password/.test(one.getAttribute('autocomplete') ?? '') || /contrase|password|c[oó]digo|verificaci|\bcode\b|\bcvv\b|\bcvc\b|tarjeta|card number|\bpin\b/i.test(`${label} ${one.name ?? ''}`);
			const search = type === 'search' || role === 'searchbox' || /^(buscar|busca|search)\b/i.test(label);
			return { kind: 'campo', role, label, ...(search && { search }), ...(secret && { secret }), value: secret ? '' : cap(one.value ?? one.innerText, 200) };
		}
		if (tag === 'select') return { kind: 'lista', role, label: labelled(one), value: cap(one.selectedOptions[0]?.innerText, 80), options: [...one.options].slice(0, 30).map((option) => cap(option.innerText, 60)) };
		if (role === 'checkbox' || role === 'switch' || role === 'radio') return { kind: 'casilla', role, label: named(one), value: one.getAttribute('aria-checked') === 'true' ? 'marcada' : 'sin marcar' };
		if (tag === 'a' && one.getAttribute('href')) {
			let href;
			try {
				href = new URL(one.getAttribute('href'), location.href).href;
			} catch {}
			// Uno que no lleva a ningún sitio hace algo: es un botón.
			const here = !href || !/^https?:/.test(href) || href.split('#')[0] === location.href.split('#')[0];
			return here ? { kind: 'botón', role: 'button', label: named(one) } : { kind: 'enlace', role, label: cap(named(one), 90), href };
		}
		return { kind: 'botón', role, label: named(one) };
	};
	const which = 'a[href], button, input, select, textarea, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="checkbox"], [role="switch"], [role="radio"], [role="combobox"], [role="searchbox"], [role="textbox"], [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"], summary';
	const all = [];
	const gather = (root) => {
		for (const one of root.querySelectorAll('*')) {
			if (one.matches(which)) all.push(one);
			if (one.shadowRoot) gather(one.shadowRoot);
		}
	};
	gather(document);
	const kept = [];
	const items = [];
	// Primero lo que está a la vista en la ventana, y luego lo demás, hasta donde cabe.
	const near = [];
	const far = [];
	for (const one of all) {
		if (one.disabled || one.getAttribute('aria-disabled') === 'true' || !seen(one)) continue;
		const box = one.getBoundingClientRect();
		(box.bottom > 0 && box.top < innerHeight ? near : far).push(one);
	}
	for (const one of [...near, ...far]) {
		if (items.length >= 90) break;
		const said = describe(one);
		if (!said) continue;
		if (said.kind === 'enlace' && !said.label) continue;
		kept.push(new WeakRef(one));
		items.push({ n: kept.length, ...said, ...(said.href?.length > 160 && { href: `${said.href.slice(0, 160)}…` }) });
	}
	/** Lo escrito en la página que aún no ha salido: lo que hay en sus campos. */
	const drafts = () => all.filter((one) => one.isConnected && seen(one)).flatMap((one) => {
		const said = describe(one);
		const text = said?.kind === 'campo' && !said.search && !said.secret ? cap(one.value ?? one.innerText, 5000) : '';
		return text ? [text] : [];
	});
	window[Symbol.for('redes.cosas')] = { kept, describe };
	return { url: location.href, title: cap(document.title, 200), text: cap(document.body?.innerText, 7000), items, more: near.length + far.length > items.length, drafts: [...new Set(drafts())].slice(0, 12) };
})()
