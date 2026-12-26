import type { Shape, Tint } from '@botzcore/ui';
import type { Area, Bot, Craft, Deed } from './types';

// Los oficios que puede tener un bot. Elegir uno al crearlo le da a la vez a qué se dedica, sus reglas y hasta dónde
// llega sin preguntar; después todo se cambia en lo suyo. `asks` es lo que se le puede pedir de entrada, con un toque.
export type Trade = { value: Craft; label: string; said: string; does: string; area: Area; face: [Shape, Tint]; rules: string[]; alone?: Deed[]; never?: Deed[]; asks: string[] };

export const crafts: readonly Trade[] = [
	{ value: 'guionista', label: 'Guionista', said: 'Ideas, ganchos y guiones', does: 'Busca ideas y escribe guiones', area: 'ideas', face: ['star', 'amber'], alone: ['idea'], rules: ['El gancho va en la primera frase, sin saludo.'], asks: ['Dame una idea', 'Dame ganchos'] },
	{ value: 'miniaturas', label: 'Miniaturas', said: 'Portadas que dan ganas de abrir', does: 'Hace las miniaturas', area: 'produccion', face: ['drop', 'orchid'], never: ['publicar', 'responder'], rules: ['Tres o cuatro palabras, que se lean en pequeño.', 'Siempre tres opciones distintas.'], asks: ['Haz miniaturas para lo próximo', '¿Cuál ha funcionado mejor?'] },
	{ value: 'animador', label: 'Animador', said: 'Animaciones con tu estilo', does: 'Hace animaciones e imágenes', area: 'produccion', face: ['ghost', 'iris'], never: ['publicar', 'responder'], rules: ['Antes de animar, mira en tu carpeta de recursos si hay una referencia de ese estilo, y síguela.', 'Entrega siempre un archivo que se pueda ver, y guárdalo en tu carpeta.'], asks: ['¿Qué estilos tienes en tu carpeta?', 'Haz una animación corta para lo próximo'] },
	{ value: 'productor', label: 'Productor', said: 'Lo que falta por grabar', does: 'Lleva las tomas y los pendientes', area: 'produccion', face: ['cube', 'ember'], alone: ['tarea'], never: ['publicar', 'responder'], rules: ['Junta en un mismo día lo que se graba en el mismo sitio.'], asks: ['¿Qué falta por grabar?'] },
	{ value: 'publicador', label: 'Publicador', said: 'Programa a la mejor hora', does: 'Busca cuándo sale cada pieza', area: 'publicacion', face: ['hex', 'cobalt'], rules: ['Nunca dos piezas de la misma serie el mismo día.'], asks: ['Programa lo que está listo'] },
	{ value: 'community', label: 'Community manager', said: 'Comentarios y mensajes', does: 'Cuida la comunidad', area: 'comunidad', face: ['bloom', 'rose'], never: ['publicar'], rules: ['Contesta con cariño y en una frase.'], asks: ['Prepara las respuestas pendientes', '¿Qué me están pidiendo?'] },
	{ value: 'marcas', label: 'Colaboraciones', said: 'Marcas que te escriben', does: 'Atiende a las marcas', area: 'comunidad', face: ['gem', 'moss'], never: ['publicar'], rules: ['Los precios los dice el creador, nunca tú.'], asks: ['¿Qué marcas han escrito?'] },
	{ value: 'estratega', label: 'Crecimiento', said: 'Una meta y cómo llegar', does: 'Estrategia de crecimiento', area: 'resultados', face: ['dome', 'lime'], never: ['publicar', 'responder'], rules: ['Cada paso sale de algo que ya funcionó en el canal.'], asks: ['Hazme un plan para crecer', '¿Cómo voy?'] },
	{ value: 'analista', label: 'Analista', said: 'Qué funciona y qué no', does: 'Mira qué funciona', area: 'resultados', face: ['orb', 'lagoon'], never: ['publicar', 'responder'], rules: ['Compara siempre con la media del canal, no con otros.'], asks: ['¿Qué está funcionando?'] }
];
export const craftOf = (bot?: Pick<Bot, 'craft'>) => crafts.find((one) => one.value === bot?.craft);
