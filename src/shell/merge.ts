// Juntar lo que cambió aquí con lo que cambió en otro sitio (otra pestaña, el teléfono) desde la última vez que se guardó. Las listas, por el
// id de cada cosa; cada cosa, por sus campos; lo demás, entero. Donde los dos tocaron lo mismo queda lo de aquí, que es lo último que hizo la persona.

type Known = Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const plain = (value: unknown): value is Known => !!value && typeof value === 'object' && !Array.isArray(value);
const listed = (value: unknown): value is { id: string }[] => Array.isArray(value) && value.every((one) => typeof (one as { id?: unknown } | null)?.id === 'string');

export function merge<T extends object>(base: T, ours: T, theirs: T): T {
	const out: Known = {};
	const [was, here, there] = [base as Known, ours as Known, theirs as Known];
	for (const key of new Set([...Object.keys(here), ...Object.keys(there)])) {
		if (same(here[key], was[key])) out[key] = there[key];
		else if (same(there[key], was[key])) out[key] = here[key];
		else {
			const [before, mine, other] = [was[key], here[key], there[key]];
			if (listed(mine) && listed(other)) out[key] = lists(listed(before) ? before : [], mine, other);
			else out[key] = plain(before) && plain(mine) && plain(other) ? merge(before, mine, other) : mine;
		}
		if (out[key] === undefined) delete out[key];
	}
	return out as T;
}

function lists(was: { id: string }[], here: { id: string }[], there: { id: string }[]) {
	const [old, away] = [new Map(was.map((one) => [one.id, one])), new Map(there.map((one) => [one.id, one]))];
	const ours = new Set(here.map((one) => one.id));
	const kept = here.flatMap((one) => {
		const [before, other] = [old.get(one.id), away.get(one.id)];
		// Lo que allí se quitó y aquí no se tocó, se quita.
		if (!other) return before && same(before, one) ? [] : [one];
		return [!before ? one : same(before, one) ? other : same(before, other) ? one : merge(before, one, other)];
	});
	// Lo que allí es nuevo entra; lo que aquí se quitó no vuelve, salvo que allí lo hayan cambiado.
	return [...kept, ...there.filter((one) => !ours.has(one.id) && (!old.has(one.id) || !same(old.get(one.id), one)))];
}
