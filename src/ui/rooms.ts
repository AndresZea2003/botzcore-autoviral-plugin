import { desk } from '../desk/desk.svelte';
import type { Line, Room } from '../desk/types';

/** Cómo se llama una conversación del equipo: por el nombre del bot. */
export const titleOf = (room: Room) => desk.nameOf(room.id);
/** Lo dicho, sin los signos con que se le da forma, para una línea suelta o una regla. */
export const simple = (text: string) => text.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/^\s*(#{1,6}|[-*>]|\d+\.)\s+/gm, '').replace(/(\*\*|__|`)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
/** Un mensaje del equipo en una línea. */
export const lineOf = (one: Line) => simple(one.text).replace(/\s+/g, ' ') || (one.about ? `Sobre ${one.about.title}` : 'Archivo');
