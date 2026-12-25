/**
 * En el teléfono, que se porte como una aplicación y no como una página: que no se acerque ni se aleje con dos dedos o con dos toques, y
 * que no se mueva entera al llegar a un borde. Es de la página de fuera, a la que no llegan los estilos de la sombra: se pone mientras
 * Autoviral está en ella, y al irse queda como estaba. La letra sigue la medida que se eligió en el teléfono.
 */
export function still(): () => void {
	const view = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
	const was = view?.content;
	if (view) view.content = `${was!.replace(/,?\s*(maximum-scale|user-scalable)\s*=[^,]*/g, '')}, maximum-scale=1, user-scalable=no`;
	const style = document.createElement('style');
	style.textContent = ':root, body { overflow: hidden; overscroll-behavior: none; } :root { touch-action: pan-x pan-y; }';
	document.head.append(style);
	// Safari no hace caso de la medida máxima: ahí se para el gesto.
	const halt = (event: Event) => event.preventDefault();
	const gestures = ['gesturestart', 'gesturechange'];
	for (const one of gestures) document.addEventListener(one, halt, { passive: false });
	return () => {
		if (view) view.content = was!;
		style.remove();
		for (const one of gestures) document.removeEventListener(one, halt);
	};
}
