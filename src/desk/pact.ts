import { cut, median } from './craft';
import { crowdOf, figuresIn, green, honest, reading, toldOf, type Figures } from './figures';
import { daysTo } from './said';
import { inks, motifs, nets, stages, type About, type Beat, type Bot, type Cover, type Data, type Deed, type Ink, type Net, type Permit, type Pose, type Proposal, type Stage, type Version } from './types';

// Lo que Autoviral y un bot se dicen además de lo que se lee. Con cada mensaje de la persona va, aparte, cómo está el canal; y el bot, si quiere
// dejar algo hecho, acaba lo que dice con un bloque que Autoviral entiende. Ni lo uno ni lo otro se enseña en la conversación. Lo que un bot
// manda se mira con lupa: lo que no cuadra, sobra.

const fence = '```';
const around = 'autoviral-contexto';
const inside = new RegExp(`\\s*${fence}${around}[\\s\\S]*?(?:${fence}|$)`, 'g');
const blocks = /```autoviral\s*\n([\s\S]*?)```/g;

export type Mark = { about?: About; /** Pedido desde el estudio, para una pieza. */ studio?: string; /** Pedido por una automatización. */ auto?: boolean; /** Dicho en una llamada. */ spoken?: boolean; /** Quiere ver cada idea en una imagen. */ pictured?: boolean; /** Lo manda Autoviral con archivos de la carpeta de recursos, y cuántas veces van seguidas. */ handed?: number; /** Una nota de voz, que va adjunta. */ note?: boolean; /** En un grupo, lo que la persona dijo de una vez a varios: el mismo para todos. */ turn?: string };
export const short = (id: string) => id.slice(0, 8);
export const stamp = (at: number) => {
	const day = new Date(at);
	const pad = (one: number) => String(one).padStart(2, '0');
	return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${pad(day.getHours())}:${pad(day.getMinutes())}`;
};

/** Los formatos en que un bot puede dejar algo, con el permiso que piden. */
export const shapes: [Deed, string][] = [
	['guion', '{"hace":"guion","pieza":"id","gancho":"primera frase","guion":[{"dice":"lo que se dice","ve":"lo que se ve"}]}'],
	['guion', `{"hace":"textos","pieza":"id","textos":[{"red":"${nets.map((one) => one.value).join('|')}","titulo":"solo YouTube","texto":"…","etiquetas":["sin","almohadilla"]}]}`],
	['portada', `{"hace":"portada","pieza":"id","portadas":[{"texto":"pocas palabras\\nen renglones","tinta":"${Object.keys(inks).join('|')}","dibujo":"${motifs.join('|')}","letra":"arriba|abajo|cerca"}]} (tres distintas)`],
	['idea', `{"hace":"idea","titulo":"…","porque":"…","gancho":"…"} y, solo si te pide verlas en imagen, además "portada":{"texto":"pocas palabras","tinta":"…","dibujo":"…","letra":"…"}, con los valores de las portadas, y "imagen":1, que es la primera imagen que adjuntas en esta respuesta`],
	['tarea', '{"hace":"tarea","tarea":"…","fecha":"AAAA-MM-DD","pieza":"id, si es de una"}'],
	['mover', `{"hace":"mover","pieza":"id","a":"${stages.map((one) => one.value).join('|')}"}`],
	['publicar', '{"hace":"programar","pieza":"id","salidas":[{"red":"…","cuando":"AAAA-MM-DDTHH:MM"}]}'],
	['responder', '{"hace":"responder","comentario":"id","respuesta":"…"}'],
	['plan', '{"hace":"plan","seguidores":500,"hasta":"AAAA-MM-DD","pasos":[{"tarea":"…","fecha":"AAAA-MM-DD"}]}'],
	['marca', '{"hace":"marca","regla":"una regla de tono"}'],
	['red', '{"hace":"red","red":"…","encargo":"qué hacer dentro de esa red, con todo lo necesario"} (solo si te lo pide; allí entrarás con su sesión cuando ella lo apruebe)']
];

const kindName = (kind: string) => (kind.startsWith('image/') ? 'imagen' : kind.startsWith('video/') ? 'video' : kind.startsWith('audio/') ? 'audio' : 'archivo');
/** La carpeta de recursos que ve un bot: la suya y la de todos. */
function folder(data: Pick<Data, 'assets'>, bot?: string): string[] {
	const seen = data.assets.filter((one) => !one.for || one.for === bot).sort((a, b) => Number(b.for === bot) - Number(a.for === bot) || b.at - a.at).slice(0, 30);
	const save = '{"hace":"recurso","archivo":1,"nombre":"…","para":"para qué sirve"} guarda en tu carpeta de recursos el primer archivo que adjuntes en esta respuesta. Úsalo con lo que hagas y pueda servir después. No pide permiso.';
	if (!seen.length) return ['Tu carpeta de recursos está vacía. Si te piden seguir un estilo que no conoces, pide una referencia.', save];
	return [
		'Tu carpeta de recursos (id, tipo, nombre, para qué). Si te piden un estilo, una referencia o algo que pueda estar aquí, búscalo primero:',
		...seen.map((one) => `${one.id.slice(0, 12)} ${one.link ? 'enlace' : kindName(one.kind)} «${cut(one.name, 60)}»${one.about ? ` ${cut(one.about, 90)}` : ''}${one.link ? ` ${cut(one.link, 160)}` : ''}`),
		'{"hace":"mirar","recursos":["id"]} te los manda, y sigues cuando lleguen: acaba ahí tu respuesta, sin inventar cómo son.', save
	];
}

/** La marca del canal, en líneas. */
export function brandOf(kit: Data['kit']): string[] {
	const list = (all: string[], most = 6) => all.slice(0, most).map((one) => cut(one, 160)).join(' / ');
	return [
		kit.promise && `Promete: ${cut(kit.promise, 240)}`, kit.audience && `Le habla a: ${cut(kit.audience, 240)}`, kit.voice.length && `Suena así: ${list(kit.voice)}`, kit.avoid.length && `Nunca dice: ${list(kit.avoid)}`,
		kit.closings.length && `Se despide: ${list(kit.closings, 3)}`, kit.series.length && `Series: ${list(kit.series.map((one) => one.name))}`, kit.tags.length && `Etiquetas: ${list(kit.tags.map((one) => one.tags.join(' ')), 3)}`
	].filter((one): one is string => !!one);
}
/** Lo que se está haciendo y cuándo sale. */
export function boardOf(data: Pick<Data, 'pieces' | 'posts'>, most = 20): string[] {
	const making = data.pieces.filter((one) => !one.out).slice(0, most);
	return making.length ? ['Tablero (id, etapa, título, redes, sale):', ...making.map((one) => {
		const next = data.posts.filter((it) => it.piece === one.id && !it.done).sort((a, b) => a.at - b.at)[0];
		return `${short(one.id)} ${one.stage} «${cut(one.title, 70)}» ${one.versions.map((it) => it.net).join('+') || '-'} ${next ? stamp(next.at) : 'sin fecha'}`;
	})] : [];
}
/** Cómo le fue a lo último que salió, con todo lo que se sabe de ello, y qué fue lo mejor y lo peor: de ahí salen las ideas. */
export function resultsOf(data: Pick<Data, 'pieces' | 'posts' | 'crowd'>, most = 10): string[] {
	const out = data.pieces.filter((one) => one.out).map((one) => {
		const all = data.posts.filter((it) => it.piece === one.id && it.done);
		const seen = all.filter((it) => it.stats);
		return { one, all, seen, views: seen.reduce((sum, it) => sum + it.stats!.views, 0), at: Math.max(one.since, ...all.map((it) => it.at)) };
	}).sort((a, b) => b.at - a.at);
	const results = out.filter((it) => it.seen.length);
	const blind = out.filter((it) => !it.seen.length).slice(0, 5);
	const crowd = crowdOf(data);
	const lines = results.length ? ['Publicado, con sus cifras (id, título, cuándo). Lo que no se dice no se sabe:', ...results.slice(0, most).map(({ one, seen, at }) => `${short(one.id)} «${cut(one.title, 60)}» ${stamp(at)} ${seen.map(toldOf).join('; ')}`)] : ['Todavía no hay cifras de lo publicado: no te las inventes.'];
	const ripe = results.filter((it) => !green(it.at));
	if (ripe.length > 2) {
		const normal = median(ripe.map((it) => it.views)) || 1;
		const ranked = [...ripe].sort((a, b) => b.views - a.views);
		const say = ({ one, views }: (typeof results)[number]) => `«${cut(one.title, 60)}»${one.hook ? `, que empieza «${cut(one.hook, 80)}»,` : ''} con ${(views / normal).toFixed(1).replace('.', ',')} veces lo normal`;
		lines.push(`Lo que mejor fue: ${say(ranked[0])}. Lo que peor: ${say(ranked.at(-1)!)}. Si propones algo, apóyate en estas cifras y di en cuáles.`);
	}
	if (blind.length) lines.push(`Publicado, sin cifras aún: ${blind.map(({ one }) => `${short(one.id)} «${cut(one.title, 40)}»`).join(', ')}`);
	if (crowd.length) lines.push(`Siguen al canal: ${crowd.map((it) => `${it.net} ${it.many}${it.gained ? ` (${it.gained > 0 ? '+' : ''}${it.gained} en los últimos días)` : ''}`).join(', ')}`);
	return lines;
}

/** Lo que se le manda a un bot: lo que dice la persona y, aparte, cómo está el canal. */
export function compose(text: string, data: Data, bot: Pick<Bot, 'does'> & { id?: string }, can: (deed: Deed) => Permit, mark: Mark = {}, more: string[] = []): string {
	const now = Date.now();
	const { kit } = data;
	const lines: string[] = [JSON.stringify(mark), 'Esto lo añade Autoviral, el estudio de contenido de esta persona; ella no lo ve. Contesta a lo de arriba con naturalidad y en corto, sin mencionar este bloque ni los ids.'];
	lines.push(`Ahora: ${stamp(now)}. Canal: ${data.name || 'sin nombre'}.${bot.does ? ` Aquí te dedicas a esto: ${bot.does}.` : ''}`);
	const may = shapes.filter(([deed]) => can(deed) !== 'no').map(([, shape]) => shape);
	if (mark.about?.kind === 'idea') may.unshift('{"hace":"imagen","idea":"id","portada":{…},"imagen":1} (para que esa idea se entienda de un vistazo)');
	if (mark.studio) may.unshift('{"hace":"ganchos","ganchos":["…","…","…"]}');
	if (mark.note) may.unshift('{"hace":"oido","dice":"lo que dice la nota de voz, tal cual"}');
	if (may.length) lines.push(`Si procede dejar algo en Autoviral, acaba tu respuesta con un único bloque que empiece por ${fence}autoviral y lleve una lista JSON con estos formatos, y no repitas en el texto lo que va dentro. Es una propuesta: no digas que ya está hecho ni publicado. Si solo hay que contestar, no pongas bloque.`, ...may);
	if (mark.note) lines.push('La persona te mandó una nota de voz, que va adjunta: óyela y contesta a lo que dice, sin contarle que la oíste. Aunque solo contestes, deja siempre en ese bloque lo que dice: ella no lo ve. Si no puedes oírla, dilo y pídele que lo escriba.');
	if (mark.pictured) lines.push('Quiere ver cada idea en una imagen. Pon «portada» en todas. Y si tienes una herramienta para generar imágenes, genera además una por idea, vertical, sin letras y en el mismo orden, y pon en «imagen» su número; si no la tienes, no pongas «imagen» ni lo comentes.');
	lines.push(...more);
	lines.push(`Si miraste en las redes cómo va lo publicado, déjalo apuntado en ese mismo bloque, también lo que no salió de aquí; no pide permiso: ${reading}. ${honest} En «cuentas», los que siguen al canal en total, en cada red donde publica. El «enlace» de cada publicación hace falta siempre: sin él no se ve su miniatura ni se puede reproducir.`);
	lines.push(...folder(data, bot.id));
	if (mark.spoken) lines.push('Esto es una llamada: lo que contestes se dice en voz alta. Contesta en una o dos frases, hablando, sin listas, símbolos ni enlaces.');
	const brand = brandOf(kit);
	if (brand.length) lines.push('Marca:', ...brand);

	const idea = mark.about?.kind === 'idea' ? data.ideas.find((one) => one.id === mark.about!.id) : undefined;
	if (idea) lines.push(`Idea de la que se habla: ${short(idea.id)} «${idea.title}».${idea.why ? ` ${cut(idea.why, 300)}` : ''}${idea.hook ? ` Empezaría: ${cut(idea.hook, 160)}` : ''}`);
	const inside = data.logins.filter((one) => one.state === 'in').map((one) => one.id);
	if (inside.length) lines.push(`Redes en las que la persona entró aquí: ${inside.join(', ')}.`);
	const focus = mark.studio ?? (mark.about?.kind === 'pieza' || mark.about?.kind === 'salida' ? mark.about.id : undefined);
	const piece = data.pieces.find((one) => one.id === focus);
	if (piece) {
		lines.push(`Pieza de la que se habla: ${short(piece.id)} «${piece.title}», en ${piece.stage}. Redes: ${piece.versions.map((one) => one.net).join(', ') || 'sin elegir'}.`);
		if (piece.hook) lines.push(`Gancho: ${cut(piece.hook, 200)}`);
		if (piece.script.length) lines.push('Guion:', ...piece.script.slice(0, 14).map((one) => `- ${cut(one.say, 180)}${one.show ? ` [${cut(one.show, 80)}]` : ''}`));
		const base = piece.versions.find((one) => one.text);
		if (base) lines.push(`Texto en ${base.net}: ${cut(base.text, 400)}`);
		lines.push(`Portada: «${piece.cover.words.replace(/\n/g, ' ')}», tinta ${piece.cover.ink}, dibujo ${piece.cover.motif}.`);
		if (piece.note) lines.push(`Nota: ${cut(piece.note, 200)}`);
	}
	lines.push(...boardOf(data), ...resultsOf(data));
	const waiting = data.comments.filter((one) => !one.done || one.id === mark.about?.id).sort((a, b) => Number(b.id === mark.about?.id) - Number(a.id === mark.about?.id)).slice(0, 8);
	if (waiting.length) lines.push('Comentarios por atender (id, red, quién):', ...waiting.map((one) => `${short(one.id)} ${one.net} ${one.who}: ${cut(one.text.replace(/\s+/g, ' '), 200)}`));
	const tasks = data.tasks.filter((one) => !one.done && daysTo(one.due) < 8).slice(0, 8);
	if (tasks.length) lines.push(`Tareas de la persona: ${tasks.map((one) => cut(one.text, 60)).join(' / ')}`);

	return `${text}\n\n${fence}${around}\n${cut(lines.join('\n').replaceAll(fence, "'''").replace(`'''autoviral y`, `${"`".repeat(3)}autoviral y`), 9000)}\n${fence}`;
}

/** Lo que un bot contesta en un grupo cuando no tiene nada que añadir: no se enseña. */
export const passed = (text: string) => /^[\s"«(*_]*paso[\s.!»")*_]*$/i.test(text);
/** Lo que necesita saber un bot para hablar en un grupo: quién está y lo que se ha dicho desde que habló. */
export function among(name: string, others: { name: string; does: string }[], said: { who: string; text: string }[], must: boolean): string[] {
	return [
		`Hablas en un grupo, «${cut(name, 60)}», con la persona y con estos bots: ${others.map((one) => `${one.name}${one.does ? ` (${cut(one.does, 60)})` : ''}`).join(', ')}. Habla solo por ti, sin poner tu nombre delante, y aporta lo de tu oficio sin repetir lo que ya se dijo.`,
		...(said.length ? ['Lo último que se dijo en el grupo:', ...said.slice(-10).map((one) => `${one.who}: ${cut(one.text.replace(/\s+/g, ' '), 500)}`)] : []),
		...(must ? [] : ['Si no tienes nada que añadir, contesta solo: PASO'])
	];
}

/** Lo que dijo la persona, sin lo que se le añadió, y de qué iba. */
export function heardFrom(text: string): { text: string; mark: Mark } {
	const at = text.indexOf(`${fence}${around}`);
	if (at < 0) return { text, mark: {} };
	let mark: Mark = {};
	try {
		const said = JSON.parse(text.slice(at).split('\n')[1] ?? '') as Mark;
		if (said && typeof said === 'object') mark = said;
	} catch {
		// Sin esa línea se lee igual; solo no se sabe de qué iba.
	}
	return { text: text.slice(0, at).trim(), mark };
}
/** Lo que los bots de botzcore escriben para su app y no para leerse. */
const signs = /^[ \t]*<!--botz:[\w:-]+-->[ \t]*$/gm;
/** Si termina pidiendo que se le active su pantalla: así lo dicen los bots de botzcore, y solo la persona se la da. */
export const wantsScreen = (text: string): boolean => /(^|\n)[ \t]*<!--botz:desktop-->\s*$/.test(text.replace(blocks, ''));
/** Lo que se le dice cuando ya la tiene, como lo dice botzcore. */
export const given = 'He activado tu escritorio privado. Continúa la tarea pendiente.';
/** Lo que dijo un bot, sin el bloque; también mientras lo está escribiendo. */
export function plainly(text: string, live = false): string {
	const bare = text.replace(blocks, '').replace(/```autoviral(?![-\w])[\s\S]*$/, '').replace(inside, '').replace(signs, '');
	return (live ? bare.replace(/(^|\n)[ \t]*<(!(-(-[^\n]*)?)?)?$/, '').replace(/\n*`{1,3}(a(u(t(o(v(i(r(al?)?)?)?)?)?)?)?)?$/, '') : bare).trim();
}

// Lo que trae el bloque.
type Loose = Record<string, unknown>;
const text = (value: unknown, most: number) => (typeof value === 'string' ? cut(value.trim(), most) : '');
const all = (value: unknown): Loose[] => (Array.isArray(value) ? value.filter((one): one is Loose => !!one && typeof one === 'object') : []);
const when = (value: unknown, hour = 17): number | undefined => {
	if (typeof value !== 'string') return;
	const at = new Date(/T/.test(value) ? value : `${value.slice(0, 10)}T${String(hour).padStart(2, '0')}:00`).getTime();
	return Number.isFinite(at) ? at : undefined;
};
const netIn = (value: unknown): Net | undefined => nets.find((one) => one.value.toLowerCase() === String(value).toLowerCase())?.value;
const beats = (value: unknown): Beat[] => all(value).slice(0, 40).flatMap((one) => (text(one.dice, 600) || text(one.ve, 400) ? [{ id: crypto.randomUUID(), say: text(one.dice, 600), show: text(one.ve, 400) }] : []));

/** Lo que dice una nota de voz, como lo dejó escrito el bot que la oyó. */
export function noted(said: string): string | undefined {
	for (const [, block] of said.matchAll(blocks)) {
		try {
			const list: unknown = JSON.parse(block);
			for (const one of all(Array.isArray(list) ? list : [list])) if (one.hace === 'oido' && text(one.dice, 6000)) return text(one.dice, 6000);
		} catch {
			// Ese bloque no se entiende: puede haber otro.
		}
	}
}

/** `looks` son los recursos que quiere mirar; `saves`, los archivos de su respuesta que guarda, contando desde uno; `pictures`, qué imagen es de qué idea. */
export type Offered = { hooks: string[]; proposals: Proposal[]; looks: string[]; saves: { file: number; name: string; about: string }[]; pictures: { idea: string; title: string; picture: number }[]; covers: { idea: string; cover: Cover }[]; /** Lo publicado y sus cifras, leído por él en las redes. */ figures: Figures };
/** Lo que un bot deja en lo que dice, ya comprobado. `from` da a cada cosa siempre el mismo id: leído dos veces, sigue siendo una. */
export function offered(said: string, from: { id: string; bot: string; at: number }, data: Pick<Data, 'pieces' | 'comments' | 'kit'> & Partial<Pick<Data, 'ideas'>>, focus?: string): Offered {
	const out: Offered = { hooks: [], proposals: [], looks: [], saves: [], pictures: [], covers: [], figures: { posts: [], crowd: [] } };
	const nth = (value: unknown) => (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 20 ? Number(value) : undefined);
	const covered = (it: Loose, had?: Cover): Cover | undefined => {
		const pose = it.letra === 'abajo' || it.letra === 'cerca' ? (it.letra as Pose) : undefined;
		const motif = motifs.find((name) => name === it.dibujo) ?? had?.motif ?? 'bandas';
		return text(it.texto, 60) ? { words: text(it.texto, 60), ink: (String(it.tinta) in inks ? it.tinta : (had?.ink ?? 'maiz')) as Ink, motif, ...(pose && { pose }) } : undefined;
	};
	const words = cut(plainly(said).split('\n').find((one) => one.trim()) ?? '', 200);
	const find = <One extends { id: string }>(those: One[], id: unknown) => (typeof id === 'string' && id.length >= 6 ? those.find((one) => one.id.startsWith(id.slice(0, 36))) : undefined);
	for (const [, block] of said.matchAll(blocks)) {
		let list: unknown;
		try {
			list = JSON.parse(block);
		} catch {
			continue;
		}
		for (const one of all(Array.isArray(list) ? list : [list]).slice(0, 12)) {
			const base = { id: `${from.id}-${out.proposals.length}`, bot: from.bot, at: from.at, said: words };
			const piece = find(data.pieces.filter((it) => !it.out), one.pieza) ?? (one.pieza === undefined ? data.pieces.find((it) => it.id === focus) : undefined);
			if (one.hace === 'ganchos') out.hooks.push(...(Array.isArray(one.ganchos) ? one.ganchos.map((it) => text(it, 200)).filter(Boolean).slice(0, 6) : []));
			if (one.hace === 'guion' && piece) {
				const script = beats(one.guion);
				if (script.length) out.proposals.push({ ...base, does: 'guion', piece: piece.id, hook: text(one.gancho, 200) || piece.hook || script[0].say, script });
			}
			if (one.hace === 'textos' && piece) {
				const versions = all(one.textos).flatMap((it): Version[] => {
					const net = netIn(it.red);
					const tags = Array.isArray(it.etiquetas) ? it.etiquetas.map((tag) => text(tag, 60).replace(/[#\s]/g, '')).filter(Boolean).slice(0, 12) : [];
					return net && text(it.texto, 5000) ? [{ net, ...(text(it.titulo, 120) && { title: text(it.titulo, 120) }), text: text(it.texto, 5000), tags }] : [];
				});
				if (versions.length) out.proposals.push({ ...base, does: 'textos', piece: piece.id, versions });
			}
			if (one.hace === 'portada' && piece) {
				const covers = all(one.portadas).slice(0, 6).flatMap((it) => covered(it, piece.cover) ?? []);
				if (covers.length) out.proposals.push({ ...base, does: 'portada', piece: piece.id, covers, pick: 0 });
			}
			if (one.hace === 'idea' && text(one.titulo, 140)) {
				const [cover, picture] = [covered(all([one.portada])[0] ?? {}), nth(one.imagen)];
				if (picture) out.pictures.push({ idea: base.id, title: text(one.titulo, 140), picture });
				out.proposals.push({ ...base, does: 'idea', idea: { title: text(one.titulo, 140), why: text(one.porque, 400), ...(text(one.gancho, 160) && { hook: text(one.gancho, 160) }), ...(cover && { cover }) } });
			}
			if (one.hace === 'imagen') {
				const idea = find(data.ideas ?? [], one.idea);
				const [cover, picture] = [covered(all([one.portada])[0] ?? {}), nth(one.imagen)];
				if (idea && cover) out.covers.push({ idea: idea.id, cover });
				if (idea && picture) out.pictures.push({ idea: idea.id, title: idea.title, picture });
			}
			if (one.hace === 'red' && netIn(one.red) && text(one.encargo, 1500)) out.proposals.push({ ...base, does: 'red', net: netIn(one.red)!, ask: text(one.encargo, 1500) });
			if (one.hace === 'cifras') {
				const { posts, crowd } = figuresIn(one);
				out.figures.posts.push(...posts);
				out.figures.crowd.push(...crowd);
			}
			if (one.hace === 'mirar' && Array.isArray(one.recursos)) out.looks.push(...one.recursos.flatMap((id) => (typeof id === 'string' && id.length >= 8 ? [id.slice(0, 40)] : [])).slice(0, 8));
			if (one.hace === 'recurso') out.saves.push({ file: nth(one.archivo) ?? 1, name: text(one.nombre, 80), about: text(one.para, 200) });
			if (one.hace === 'tarea' && text(one.tarea, 140)) out.proposals.push({ ...base, does: 'tarea', task: text(one.tarea, 140), due: when(one.fecha) ?? new Date().setHours(17, 0, 0, 0), ...(piece && one.pieza !== undefined && { piece: piece.id }) });
			if (one.hace === 'mover' && piece && stages.some((it) => it.value === one.a) && piece.stage !== one.a) out.proposals.push({ ...base, does: 'mover', piece: piece.id, to: one.a as Stage });
			if (one.hace === 'programar' && piece) {
				const posts = all(one.salidas).flatMap((it) => {
					const [net, at] = [netIn(it.red), when(it.cuando, 19)];
					return net && at && at > Date.now() ? [{ net, at }] : [];
				}).filter((it, at, those) => those.findIndex((other) => other.net === it.net) === at);
				if (posts.length) out.proposals.push({ ...base, does: 'publicar', piece: piece.id, posts });
			}
			if (one.hace === 'responder') {
				const comment = find(data.comments, one.comentario);
				if (comment && !comment.done && text(one.respuesta, 2000)) out.proposals.push({ ...base, does: 'responder', comment: comment.id, draft: text(one.respuesta, 2000) });
			}
			if (one.hace === 'plan') {
				const follows = Math.round(Number(one.seguidores));
				const until = when(one.hasta);
				const steps = all(one.pasos).slice(0, 12).flatMap((it) => (text(it.tarea, 140) ? [{ text: text(it.tarea, 140), due: when(it.fecha) ?? until ?? Date.now() }] : []));
				if (follows > 0 && follows < 1e9 && until && until > Date.now() && steps.length) out.proposals.push({ ...base, does: 'plan', follows, until, steps });
			}
			if (one.hace === 'marca' && text(one.regla, 160) && !data.kit.voice.includes(text(one.regla, 160))) out.proposals.push({ ...base, does: 'marca', rule: text(one.regla, 160) });
		}
	}
	return out;
}
