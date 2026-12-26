/** Un aviso que sale en un formulario más alto que la pantalla se trae a la vista. */
export const inview = (node: Element): void => node.scrollIntoView({ block: 'nearest' });
/** El primer aviso de un campo, con su campo: se despliega poco a poco, y se mira otra vez cuando acaba. */
export async function reveal(form: HTMLElement): Promise<void> {
	for (const wait of [0, 220]) {
		await new Promise((done) => setTimeout(done, wait));
		const said = form.querySelector('[role="alert"]');
		if (!said) return;
		inview(said.parentElement!);
		inview(said);
	}
}
