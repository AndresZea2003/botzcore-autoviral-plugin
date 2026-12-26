// Esperar, sin que el navegador lo frene. A una pestaña que no se ve, Chrome le deja un temporizador por minuto; a un trabajador (Worker) no.
// Con Autoviral en segundo plano, lo que espera un encargo, un guardado o una tarea a su hora sigue a su ritmo.

let worker: Worker | undefined;
let last = 0;
const waits = new Map<number, () => void>();

function helper(): Worker | undefined {
	if (worker) return worker;
	try {
		const url = URL.createObjectURL(new Blob(['onmessage = ({ data: [id, ms] }) => setTimeout(() => postMessage(id), ms)'], { type: 'text/javascript' }));
		worker = new Worker(url);
		URL.revokeObjectURL(url);
		worker.onmessage = ({ data }: MessageEvent<number>) => waits.get(data)?.();
	} catch {
		// Donde no se deje, queda el temporizador de siempre.
	}
	return worker;
}
/** Hace algo dentro de un rato. Devuelve cómo dejarlo. */
export function later(run: () => void, ms: number): () => void {
	const id = ++last;
	const until = Date.now() + ms;
	const hand = () => {
		if (document.hidden) {
			waits.set(id, go);
			helper()?.postMessage([id, Math.max(0, until - Date.now())]);
		} else if (worker) {
			// A la vista no hace falta.
			worker.terminate();
			worker = undefined;
		}
	};
	const stop = () => {
		clearTimeout(slow);
		waits.delete(id);
		if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', hand);
	};
	const go = () => (stop(), run());
	const slow = setTimeout(go, ms);
	if (typeof document !== 'undefined') {
		document.addEventListener('visibilitychange', hand);
		if (document.hidden) hand();
	}
	return stop;
}
export const pause = (ms: number): Promise<void> => new Promise((done) => void later(done, ms));
/** Hace algo cada tanto. Devuelve cómo dejarlo. */
export function every(run: () => void, ms: number): () => void {
	let stop = later(function beat() {
		stop = later(beat, ms);
		run();
	}, ms);
	return () => stop();
}
