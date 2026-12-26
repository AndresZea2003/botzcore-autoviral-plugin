import BarChart from '@lucide/svelte/icons/chart-column';
import Bot from '@lucide/svelte/icons/bot';
import CalendarDays from '@lucide/svelte/icons/calendar-days';
import CircleCheck from '@lucide/svelte/icons/circle-check';
import Clapperboard from '@lucide/svelte/icons/clapperboard';
import FolderOpen from '@lucide/svelte/icons/folder-open';
import Fingerprint from '@lucide/svelte/icons/fingerprint';
import Kanban from '@lucide/svelte/icons/square-kanban';
import Lightbulb from '@lucide/svelte/icons/lightbulb';
import Messages from '@lucide/svelte/icons/messages-square';
import Plug from '@lucide/svelte/icons/plug';
import Team from '@lucide/svelte/icons/bot-message-square';
import Tv from '@lucide/svelte/icons/tv';
import Workflow from '@lucide/svelte/icons/workflow';
import type { desk as Desk } from '../desk/desk.svelte';
import { errands } from '../desk/errands.svelte';
import { agenda } from '../desk/agenda.svelte';
import { nets } from '../desk/nets.svelte';

// Las pantallas y cómo se agrupan: hacer, publicar y lo que es del canal. Las leen el lateral, la barra del teléfono y las cabeceras.
export type Way = { href: string; name: string; icon: typeof Bot; many: number; /** Si lo que cuenta espera a la persona. */ badge?: boolean };
export const groups = (desk: typeof Desk): { name: string; ways: Way[] }[] => [
	{ name: '', ways: [{ href: '/', name: 'Hoy', icon: CircleCheck, many: desk.soon.length + desk.overdue.length + desk.data.proposals.length + (errands.asked ? 1 : 0), badge: true }] },
	{
		name: 'Crear',
		ways: [
			{ href: '/tablero', name: 'Tablero', icon: Kanban, many: desk.making.length },
			{ href: '/ideas', name: 'Ideas', icon: Lightbulb, many: desk.ideas.length },
			{ href: '/estudio', name: 'Estudio', icon: Clapperboard, many: 0 }
		]
	},
	{
		name: 'Publicar',
		ways: [
			{ href: '/calendario', name: 'Calendario', icon: CalendarDays, many: desk.coming.length },
			{ href: '/comentarios', name: 'Comentarios', icon: Messages, many: desk.waiting.length, badge: true },
			{ href: '/resultados', name: 'Resultados', icon: BarChart, many: 0 }
		]
	},
	{
		name: 'Canal',
		ways: [
			{ href: '/canal', name: 'Tu canal', icon: Tv, many: 0 },
			{ href: '/marca', name: 'Tu marca', icon: Fingerprint, many: 0 },
			{ href: '/redes', name: 'Tus redes', icon: Plug, many: nets.lost.length, badge: true },
			{ href: '/recursos', name: 'Recursos', icon: FolderOpen, many: desk.data.assets.length },
			{ href: '/automatizaciones', name: 'Automatizaciones', icon: Workflow, many: desk.data.recipes.filter((one) => one.on).length + agenda.jobs.filter((one) => one.state !== 'pausa').length },
			{ href: '/equipo', name: 'Equipo', icon: Team, many: desk.rooms.filter((one) => one.unread).length, badge: true },
			{ href: '/bots', name: 'Bots', icon: Bot, many: desk.bots.length }
		]
	}
];
