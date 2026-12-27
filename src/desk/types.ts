import type { Choices } from '../shell/asked';
import type { Look, Mood } from '@botzcore/ui';
import type { Attached, Pointed } from '../shell/heart.svelte';
import type { Own } from './plans';

// Lo que hay en el taller de un canal: ideas, piezas, publicaciones, comentarios, resultados, la marca y los bots.

/** Las redes donde se publica: dónde se abre cada una, qué admite y en qué sitio del teléfono se ve. `limit` son las letras que caben. */
export const nets = [
	{ value: 'TikTok', url: 'https://www.tiktok.com/tiktokstudio', limit: 4000, format: 'Video vertical', note: 'El texto apoya al video: una frase y pocas etiquetas.' },
	{ value: 'Instagram', url: 'https://www.instagram.com', limit: 2200, format: 'Reel', note: 'Lo primero que se lee son unas 125 letras.' },
	{ value: 'YouTube', url: 'https://studio.youtube.com', limit: 5000, titled: 100, format: 'Short', note: 'El título es lo que más se lee: dilo claro.' },
	{ value: 'Facebook', url: 'https://business.facebook.com', limit: 5000, format: 'Reel', note: 'Una pregunta al final invita a comentar.' },
	{ value: 'Threads', url: 'https://www.threads.net', limit: 500, format: 'Hilo corto', note: 'Mejor como si hablaras: sin etiquetas.' },
	{ value: 'X', url: 'https://x.com', limit: 280, format: 'Publicación', note: 'Caben 280 letras, contando los espacios.' }
] as const satisfies readonly { value: string; url: string; limit: number; titled?: number; format: string; note: string }[];
export type Net = (typeof nets)[number]['value'];
export const netOf = (value: Net): { value: Net; url: string; limit: number; titled?: number; format: string; note: string } => nets.find((one) => one.value === value)!;

/** Por dónde va una pieza hasta estar lista. Al publicarse sale del tablero. */
export const stages = [
	{ value: 'idea', label: 'Idea', next: 'Escribir el guion' },
	{ value: 'guion', label: 'Guion', next: 'Pasar a grabar' },
	{ value: 'grabacion', label: 'Grabación', next: 'Pasar a edición' },
	{ value: 'edicion', label: 'Edición', next: 'Dar por lista' },
	{ value: 'lista', label: 'Lista', next: 'Programar' }
] as const;
export type Stage = (typeof stages)[number]['value'];
export const stageName = (stage: Stage) => stages.find((one) => one.value === stage)!.label;

/** Las tintas de una portada: el papel, la letra y el dibujo. */
export const inks = {
	tomate: ['#dd3a1b', '#fff3d9', '#ffc91f'],
	maiz: ['#ffc91f', '#17130d', '#dd3a1b'],
	cielo: ['#1d63bd', '#ffffff', '#ffc91f'],
	mata: ['#0f7550', '#fdf1cf', '#ff9fb6'],
	rosa: ['#ff9fb6', '#1f1015', '#c92a16'],
	noche: ['#17140f', '#ffc91f', '#ee5230'],
	papel: ['#f3eee3', '#17130d', '#1d63bd']
} as const;
export type Ink = keyof typeof inks;
export const inkNames: Record<Ink, string> = { tomate: 'Tomate', maiz: 'Maíz', cielo: 'Cielo', mata: 'Mata', rosa: 'Rosa', noche: 'Noche', papel: 'Papel' };
/** Lo que se dibuja en una portada. */
export const motifs = ['huevo', 'olla', 'platano', 'limon', 'taza', 'reloj', 'bombillo', 'bici', 'mapa', 'sol', 'bandas', 'puntos', 'nada'] as const;
export type Motif = (typeof motifs)[number];
/** Una portada: lo que dice, en qué tinta y con qué dibujo, o con una foto. */
export type Cover = { words: string; ink: Ink; motif: Motif; photo?: string; pose?: Pose; /** Si la foto es la miniatura con que salió, que ya lleva su letra. `false`, si la persona no la quiere. */ real?: boolean };
/** Cómo se compone: la letra arriba, si no se dice; abajo, o con el dibujo enorme, que se sale. */
export type Pose = 'abajo' | 'cerca';

/** Un trozo del guion: lo que se dice y lo que se ve. `shot`, si ya se grabó. */
export type Beat = { id: string; say: string; show: string; shot?: boolean };
/** Lo que se lee en una red. `title` solo donde lo hay. */
export type Version = { net: Net; title?: string; text: string; tags: string[] };
/** Una pieza de contenido, de la idea a estar lista. `versions` son las redes donde saldrá, cada una con lo suyo. */
export type Piece = { id: string; title: string; stage: Stage; owner: Owner; series?: string; hook: string; hooks: string[]; script: Beat[]; versions: Version[]; cover: Cover; since: number; due?: number; note?: string; /** Si ya salió: entonces no está en el tablero. */ out?: boolean; /** Cuándo se buscó su miniatura en las redes sin hallarla. */ sought?: number };

/**
 * Cómo le va a algo publicado, anotado por la persona o leído por un bot (`at`, cuándo). Lo que no se sabe, no está. `follows` son los
 * seguidores que trajo; `kept`, qué parte del video se ve de media, de 0 a 1, y `seconds`, cuánto.
 */
export type Stats = { views: number; saves?: number; follows?: number; kept?: number; likes?: number; comments?: number; shares?: number; seconds?: number; at?: number };
/** Una pieza en una red, a una hora. */
export type Post = { id: string; piece: string; net: Net; at: number; by: Owner; done?: boolean; stats?: Stats; link?: string; /** Las vistas que tenía cada vez que se miró. */ trail?: { id: string; at: number; views: number }[] };

/** Algo de lo que se podría hacer una pieza: propio, o de un bot. `cover`, si la tiene, es para entenderla de un vistazo, y será su primera portada. */
export type Idea = { id: string; title: string; why: string; hook?: string; net?: Net; by: Owner; at: number; cover?: Cover };

/**
 * Algo de la carpeta de recursos: una referencia que dejó la persona, o lo que hizo un bot. El archivo lo guarda el programa de Autoviral
 * (engine/src/shelf.rs) por su id, y al lado, con `-m`, su imagen pequeña, si la tiene (`mini`). `link` es de fuera, sin archivo. `about`, para
 * qué sirve, y `for`, de qué bot es: sin él, de todos.
 */
export type Asset = { id: string; name: string; kind: string; size: number; at: number; by: Owner; about?: string; for?: string; link?: string; mini?: boolean };

/** Hasta dónde llega un bot dentro de una red. Lo hace cumplir el programa, no el bot. */
export const ways = [
	{ value: 'mira', label: 'Solo mira', said: 'Lee y te cuenta. No toca nada.' },
	{ value: 'prepara', label: 'Prepara y te pregunta', said: 'Lo deja listo y espera tu visto bueno.' },
	{ value: 'solo', label: 'Lo hace solo', said: 'Publica o contesta lo que le encargues, sin preguntar.' }
] as const;
export type Way = (typeof ways)[number]['value'];
/** Una red en la que se entró: sigue dentro, o la red cerró la sesión. Las que no están, sin entrar. */
export type Login = { id: Net; state: 'in' | 'lost'; way: Way; at: number };
/** El navegador de este proyecto en la máquina que guarda los datos: uno para todas sus redes y todos sus bots. `place`, de qué proyecto es; `machine`, en cuál está. */
export type Seat = { profile: string; place?: string; machine?: string };
/** Un encargo que un bot hizo en una red, y cómo acabó. `duda`: algo se mandó y no se supo si salió. */
export type Errand = { id: string; net: Net; bot: string; at: number; asked: string; end: 'hecho' | 'parado' | 'fallo' | 'duda'; said: string };

/** De qué va lo que alguien escribe. */
export const kinds = [
	{ value: 'pregunta', label: 'Pregunta' },
	{ value: 'colaboracion', label: 'Colaboración' },
	{ value: 'idea', label: 'Te da una idea' },
	{ value: 'elogio', label: 'Elogio' },
	{ value: 'critica', label: 'Crítica' }
] as const;
export type Kind = (typeof kinds)[number]['value'];
export const kindName = (kind: Kind) => kinds.find((one) => one.value === kind)!.label;
/** Un comentario en una publicación, o un mensaje privado, que la persona pega aquí. `done` si ya está atendido. */
export type Comment = { id: string; net: Net; who: string; piece?: string; private?: boolean; at: number; text: string; kind: Kind; done?: boolean; answers: { id: string; by: Owner; at: number; text: string }[] };

export type Series = { name: string; said: string; ink: Ink };
/** Lo que hace que una pieza se reconozca como de este canal. Lo leen todos los bots. */
export type Kit = { promise: string; audience: string; voice: string[]; avoid: string[]; colors: { name: string; value: string }[]; tags: { name: string; tags: string[] }[]; closings: string[]; series: Series[] };

export type Task = { id: string; piece?: string; text: string; due: number; done: boolean; doneAt?: number; /** Si va antes que nada, aunque no toque hoy. */ urgent?: boolean; /** Si es un paso del plan de crecimiento. */ goal?: string };
/** A dónde se quiere llegar: cuántos seguidores nuevos, desde cuándo y hasta cuándo. Sus pasos son tareas. */
export type Goal = { id: string; bot: string; follows: number; since: number; until: number };

/** Lo que un bot puede hacer, y que hace solo, pidiendo permiso o nunca. */
export const deeds = [
	{ value: 'publicar', label: 'Programar', said: 'En qué redes sale una pieza y a qué hora.' },
	{ value: 'responder', label: 'Preparar respuestas', said: 'A comentarios y mensajes, con tu tono.' },
	{ value: 'guion', label: 'Escribir guiones', said: 'Ganchos, guiones y textos de cada red.' },
	{ value: 'portada', label: 'Hacer miniaturas', said: 'Las pone en la pieza.' },
	{ value: 'idea', label: 'Guardar ideas', said: 'Temas que encajan contigo.' },
	{ value: 'mover', label: 'Mover piezas', said: 'De una etapa a otra del tablero.' },
	{ value: 'tarea', label: 'Crear tareas', said: 'Para ti, con su fecha.' },
	{ value: 'plan', label: 'Fijar el plan', said: 'La meta de crecimiento y sus pasos.' },
	{ value: 'marca', label: 'Cambiar la marca', said: 'El tono, las etiquetas y las despedidas.' },
	{ value: 'red', label: 'Entrar en tus redes', said: 'Empezar un encargo allí. Hasta dónde llega lo eliges en «Tus redes».' }
] as const;
export type Deed = (typeof deeds)[number]['value'];
export const permits = [
	{ value: 'no', label: 'No puede' },
	{ value: 'pide', label: 'Pide permiso' },
	{ value: 'solo', label: 'Lo hace solo' }
] as const;
export type Permit = (typeof permits)[number]['value'];

export const areas = [
	{ value: 'ideas', label: 'Ideas y guion' },
	{ value: 'produccion', label: 'Producción' },
	{ value: 'publicacion', label: 'Publicación' },
	{ value: 'comunidad', label: 'Comunidad' },
	{ value: 'resultados', label: 'Resultados' }
] as const;
export type Area = (typeof areas)[number]['value'];
export const areaOf = (bot: { area?: Area }): Area => bot.area ?? 'ideas';
export const areaName = (area: Area) => areas.find((one) => one.value === area)!.label;
export type Craft = 'guionista' | 'miniaturas' | 'animador' | 'productor' | 'publicador' | 'community' | 'marcas' | 'estratega' | 'analista';
/**
 * Un bot de botzcore en el equipo de este canal: `id` es el suyo allí. Lo que es (su nombre, su cara, sus reglas,
 * a qué se dedica) lo guarda botzcore: `does` es su descripción de allí, y `described`, cómo estaba la última vez que se miró. `alone`, lo que hace sin pedir permiso; `never`, lo que no puede ni proponer, y `paused`, si está en pausa.
 * `session` es la conversación que Autoviral tiene con él, `heard` y `seen`, cuándo se dijo lo último suyo que ya se atendió y lo último que la persona leyó.
 * `voice` es la voz con que habla en las llamadas, y `calls`, las últimas que hubo.
 */
export type Member = { id: string; name: string; does: string; described?: string; area?: Area; craft?: Craft; alone?: Deed[]; never?: Deed[]; paused?: boolean; voice?: string; session?: string; heard?: number; seen?: number; calls?: Called[]; /** Hasta cuándo se vació su chat: de lo que dejó antes a su hora ya no se enseña nada. */ emptied?: number; /** Lo que se paró en la agenda porque está en pausa, para seguirlo después. */ rested?: string[] };
/** Una llamada que hubo: cuándo acabó y cuánto duró. */
export type Called = { id: string; at: number; seconds: number };
/** Varios bots que hablan de algo a la vez, con la persona. `sessions` es la conversación que cada uno tiene para eso en botzcore. */
export type Group = { id: string; name: string; bots: string[]; since: number; sessions: Record<string, string>; seen?: number; calls?: Called[] };
/** Un miembro del equipo con lo que botzcore sabe de él. `here`, si sigue existiendo allí. */
export type Bot = Omit<Member, 'session' | 'heard' | 'seen' | 'calls' | 'emptied' | 'rested' | 'described'> & { look: Look; rules: string[]; here: boolean };
/** Cuántas letras caben en el nombre de un bot: las mismas que en botzcore. */
export const nameLength = 32;
/** Y en su descripción. */
export const doesLength = 600;
/** Quien lleva algo: la persona (`yo`) o uno de sus bots, por su id. */
export type Owner = string;

/** Algo de lo que se habla con un bot sin salir de donde se está: qué es, y lo que se le señala de ello. Una copia, por si se borra. */
export type About = { kind: 'pieza' | 'comentario' | 'idea' | 'salida'; id: string; title: string; said: string[] };
/**
 * `offers` son las propuestas que un bot trae con lo que dice, para decidirlas ahí mismo; `pointed`, los archivos que señala, y `files`, los que
 * van con ello. `session` es la conversación de botzcore en que se dijo; `spoken`, si fue en una llamada, y `call`, si es una llamada, lo que duró.
 */
export type Line = { id: string; at: number; by: Owner; text: string; /** Entre qué da a elegir, si pregunta algo. */ choices?: Choices; /** Lo mandó Autoviral, de la carpeta de recursos. */ handed?: boolean; about?: About; offers?: string[]; pointed?: Pointed[]; files?: Attached[]; auto?: boolean; /** Lo hizo a una hora: de qué tarea, o vacío si ya no se sabe. */ task?: string; session?: string; spoken?: boolean; /** Una nota de voz. Lo que dice, si ya la oyó un bot, es su texto. */ note?: boolean; call?: number; /** Un bot que se quedó esperando a que se le active su pantalla. */ screen?: boolean };
/** Con qué se reacciona a un mensaje, de entrada. */
export const reactions = ['👍', '❤️', '😂', '😮', '🙏', '🔥'] as const;
export type Doing = { mood: Mood; words: string };
/** La conversación con un bot, que lleva su id, o la de un grupo, que tiene nombre. */
export type Room = { id: string; name?: string; bots: string[]; said: Line[]; unread?: number };

/** Lo que pone en marcha una automatización. */
export const triggers = [
	{ value: 'lista', label: 'una pieza queda lista' },
	{ value: 'edicion', label: 'una pieza pasa a edición' },
	{ value: 'pregunta', label: 'alguien hace una pregunta' },
	{ value: 'colaboracion', label: 'llega una propuesta de colaboración' },
	{ value: 'hueco', label: 'mañana no sale nada' }
] as const;
export type Trigger = (typeof triggers)[number]['value'];
/** Lo que hace un bot entonces, y con qué permiso va. */
export const actions = [
	{ value: 'programar', label: 'busca cuándo sacarla', for: ['lista'], deed: 'publicar' },
	{ value: 'adaptar', label: 'escribe el texto de cada red', for: ['lista'], deed: 'guion' },
	{ value: 'miniatura', label: 'hace tres miniaturas para elegir', for: ['edicion', 'lista'], deed: 'portada' },
	{ value: 'responder', label: 'prepara la respuesta', for: ['pregunta', 'colaboracion'], deed: 'responder' },
	{ value: 'guardar', label: 'saca una idea de ahí', for: ['pregunta'], deed: 'idea' },
	{ value: 'llenar', label: 'busca algo listo para llenar el hueco', for: ['hueco'], deed: 'publicar' },
	{ value: 'tarea', label: 'te deja una tarea', for: ['edicion', 'lista', 'pregunta', 'colaboracion', 'hueco'], deed: 'tarea' }
] as const satisfies readonly { value: string; label: string; for: readonly Trigger[]; deed: Deed }[];
export type Action = (typeof actions)[number]['value'];
export type Recipe = { id: string; bot: string; when: Trigger; does: Action; on: boolean; runs: { at: number; text: string }[] };

/** Lo que un bot quiere hacer y espera el visto bueno. */
export type Proposal = { id: string; bot: string; at: number; said: string } & (
	| { does: 'publicar'; piece: string; posts: { net: Net; at: number }[] }
	| { does: 'responder'; comment: string; draft: string }
	| { does: 'guion'; piece: string; hook: string; script: Beat[] }
	| { does: 'textos'; piece: string; versions: Version[] }
	| { does: 'portada'; piece: string; covers: Cover[]; pick: number }
	| { does: 'plan'; follows: number; until: number; steps: { text: string; due: number; piece?: string }[] }
	| { does: 'idea'; idea: Pick<Idea, 'title' | 'why' | 'hook' | 'net' | 'cover'>; piece?: string }
	| { does: 'red'; net: Net; ask: string }
	| { does: 'mover'; piece: string; to: Stage }
	| { does: 'tarea'; task: string; due: number; piece?: string }
	| { does: 'marca'; rule: string }
);

/** Algo que pasó, para contarlo todo seguido. */
export type Happening = { id: string; at: number; by: Owner; text: string; piece?: string };

/** Qué permiso hace falta para cada cosa que se propone. */
export const deedOf = (one: Pick<Proposal, 'does'>): Deed => (one.does === 'textos' ? 'guion' : one.does);

/**
 * Todo lo que Autoviral guarda. `id` dice de qué canal es; `past` son los bots que ya no están en el equipo, para saber de quién es lo que
 * hicieron, y `photos`, las que hay guardadas aparte.
 */
export type Data = { v: 1; id: string; name: string; accounts: { net: Net; account: string }[]; team: Member[]; groups: Group[]; /** Con qué reaccionó la persona a cada mensaje: `id` es el del mensaje. */ reacted: { id: string; emoji: string }[]; past: { id: string; name: string }[]; recipes: Recipe[]; ideas: Idea[]; pieces: Piece[]; posts: Post[]; comments: Comment[]; kit: Kit; tasks: Task[]; events: Happening[]; proposals: Proposal[]; goal?: Goal; photos: { id: string; at: number }[]; /** La foto y el banner que el canal tiene en sus redes, y cuándo se miraron. */ face?: { photo?: string; wall?: string; at: number }; seat?: Seat; /** El encargo que está en marcha, para poder pararlo desde otra ventana. */ running?: Pick<Errand, 'id' | 'net' | 'bot' | 'at'>; logins: Login[]; errands: Errand[]; assets: Asset[]; /** Las tareas a una hora de los bots a los que botzcore no se las acepta: las lleva Autoviral. */ jobs?: Own[]; /** Cuántos seguían al canal en cada red, cada día que se miró. */ crowd?: { id: string; net: Net; at: number; many: number }[] };
/** Un canal por estrenar. */
export const blank = (): Data => ({
	v: 1, id: crypto.randomUUID(), name: '', accounts: [], team: [], groups: [], reacted: [], past: [], recipes: [], ideas: [], pieces: [], posts: [], comments: [], tasks: [], events: [], proposals: [], photos: [], logins: [], errands: [], assets: [],
	kit: { promise: '', audience: '', voice: [], avoid: [], colors: [], tags: [], closings: [], series: [] }
});
