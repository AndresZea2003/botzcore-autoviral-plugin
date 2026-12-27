<script lang="ts">
	import { EnvironmentProvider } from '@ark-ui/svelte/environment';
	import { Blank, Button, ConfirmButton } from '@botzcore/ui';
	import { rememberPress, scrollbars } from '@botzcore/ui/look';
	import { onMount, untrack } from 'svelte';
	import { fade } from 'svelte/transition';
	import { desk } from './desk/desk.svelte';
	import { agenda } from './desk/agenda.svelte';
	import { describe } from './desk/describe.svelte';
	import { errands } from './desk/errands.svelte';
	import './desk/shelf.svelte';
	import { sweep } from './desk/files';
	import { missing, portray } from './desk/portraits';
	import { every } from './shell/pace';
	import Automatizaciones from './pages/Automatizaciones.svelte';
	import Bots from './pages/Bots.svelte';
	import Calendario from './pages/Calendario.svelte';
	import Canal from './pages/Canal.svelte';
	import Comentarios from './pages/Comentarios.svelte';
	import Equipo from './pages/Equipo.svelte';
	import Estudio from './pages/Estudio.svelte';
	import Hoy from './pages/Hoy.svelte';
	import Ideas from './pages/Ideas.svelte';
	import Marca from './pages/Marca.svelte';
	import Recursos from './pages/Recursos.svelte';
	import Redes from './pages/Redes.svelte';
	import Resultados from './pages/Resultados.svelte';
	import Tablero from './pages/Tablero.svelte';
	import { given } from './shell/given.svelte';
	import { heart } from './shell/heart.svelte';
	import { install } from './shell/install.svelte';
	import { renew } from './shell/renew.svelte';
	import { still } from './shell/still';
	import { kept } from './shell/kept.svelte';
	import { places } from './shell/places.svelte';
	import { page } from './shell/route.svelte';
	import CommentForm from './ui/CommentForm.svelte';
	import Consult from './ui/Consult.svelte';
	import Dock from './ui/Dock.svelte';
	import Entering from './ui/Entering.svelte';
	import ErrandForm from './ui/ErrandForm.svelte';
	import AssetForm from './ui/AssetForm.svelte';
	import IdeasForm from './ui/IdeasForm.svelte';
	import JobForm from './ui/JobForm.svelte';
	import Join from './ui/Join.svelte';
	import Finder from './ui/Finder.svelte';
	import IdeaForm from './ui/IdeaForm.svelte';
	import NewBot from './ui/NewBot.svelte';
	import PieceForm from './ui/PieceForm.svelte';
	import PlanForm from './ui/PlanForm.svelte';
	import RecipeForm from './ui/RecipeForm.svelte';
	import CallMini from './ui/CallMini.svelte';
	import CallScreen from './ui/CallScreen.svelte';
	import Settings from './ui/Settings.svelte';
	import { shell } from './ui/shell.svelte';
	import Side from './ui/Side.svelte';
	import StatsForm from './ui/StatsForm.svelte';
	import TabBar from './ui/TabBar.svelte';
	import TopBar from './ui/TopBar.svelte';
	import Undo from './ui/Undo.svelte';

	let { host }: { host: HTMLElement } = $props();

	const pages = { '/': Hoy, '/tablero': Tablero, '/ideas': Ideas, '/estudio': Estudio, '/calendario': Calendario, '/comentarios': Comentarios, '/resultados': Resultados, '/canal': Canal, '/marca': Marca, '/redes': Redes, '/recursos': Recursos, '/automatizaciones': Automatizaciones, '/equipo': Equipo, '/bots': Bots };
	const Page = $derived(pages[page.url.pathname as keyof typeof pages] ?? Hoy);

	onMount(() => scrollbars.follow());
	onMount(() => install.offer(given.name));
	/** La versión que se acaba de poner: se dice cuando ya hay algo que ver. */
	let renewed = $state<string>();
	onMount(() => {
		const { id, version } = given.kit!.plugin;
		renewed = renew.begin(id, version);
	});
	$effect(() => {
		if (!renewed || desk.phase !== 'ready') return;
		const now = renewed;
		renewed = undefined;
		untrack(() => shell.tell(`${given.name} ya está en la versión ${now}`));
	});
	// Si salió otra mientras estaba abierto, se dice en Configuración. Sin prisa: lo que botzcore ya sabe.
	$effect(() => {
		if (desk.phase !== 'ready' || heart.link !== 'open') return;
		const look = () => document.visibilityState === 'visible' && void renew.look(false);
		const first = setTimeout(look, 20_000);
		const timer = setInterval(look, 30 * 60_000);
		return () => (clearTimeout(first), clearInterval(timer));
	});
	$effect(() => (shell.phone.current ? still() : undefined));

	// Lo guardado y los bots, de botzcore. La máquina que los tiene puede tardar en contestar: se le vuelve a preguntar hasta que lo haga.
	let since = $state(0);
	onMount(() => {
		void heart.start();
		const begun = Date.now();
		const timer = setInterval(() => {
			since = Date.now() - begun;
			if (desk.phase === 'ready' || desk.phase === 'broken') return clearInterval(timer);
			if (kept.near) void desk.load();
			else if (since > 9000) desk.phase = 'away';
		}, 400);
		return () => clearInterval(timer);
	});
	// Si otra pestaña pasa a otro proyecto, esta también: lo que tenía era del anterior, y ya no se escribe.
	onMount(() => places.watch(() => (desk.halt(), location.reload())));
	const again = () => (void heart.start(), void desk.load());

	// Lo que cambie se guarda solo; lo que cambie en otro sitio se trae al volver a esta página, y cada poco mientras está a la vista.
	$effect(() => desk.save());
	$effect(() => {
		const turned = () => (document.visibilityState === 'hidden' ? desk.leaving() : desk.look());
		const looking = setInterval(() => document.visibilityState === 'visible' && desk.look(), 20_000);
		addEventListener('pagehide', desk.leaving);
		document.addEventListener('visibilitychange', turned);
		return () => (clearInterval(looking), desk.leaving(), removeEventListener('pagehide', desk.leaving), document.removeEventListener('visibilitychange', turned));
	});

	// De los bots del equipo se sigue lo que se habla, y lo que dejan se atiende según llega.
	const team = $derived(desk.data.team.map((one) => one.id));
	$effect(() => heart.follow(team));
	$effect(() => {
		if (desk.phase !== 'ready') return;
		void [heart.bots.map((one) => one.name), [...team.map((id) => desk.talkOf(id)), ...desk.data.groups.flatMap((one) => one.bots.map((bot) => desk.talkOf(bot, one.id)))].map((talk) => [talk?.read, talk?.ended, talk?.spoken.length]), desk.troubles, desk.helping];
		untrack(() => desk.attend());
	});
	$effect(() => {
		if (desk.phase !== 'ready') return;
		untrack(() => desk.tick());
		const rest = every(() => desk.tick(), 15_000);
		const swept = setTimeout(() => void sweep().catch(() => undefined), 8000);
		return () => (rest(), clearTimeout(swept));
	});	// La miniatura de lo publicado y la foto del canal: al rato de abrir, para no estorbar, y cuando un bot apunta algo nuevo.
	const published = $derived(missing());
	$effect(() => {
		if (desk.phase !== 'ready' || !published) return;
		const soon = setTimeout(() => void portray().catch(() => undefined), 2500);
		return () => clearTimeout(soon);
	});


	// Lo que los bots hacen a una hora, que lo lleva la agenda de botzcore.
	onMount(() => agenda.begin());
	onMount(() => describe.begin());

	// Un encargo en las redes: se suelta lo que quedó a medias, y se dice cuando espera a la persona o acaba, si no lo está viendo.
	$effect(() => {
		if (desk.phase === 'ready' && heart.link === 'open') untrack(() => errands.begin());
	});
	$effect(() => {
		const [asked, last] = [errands.asked, errands.last];
		untrack(() => {
			if (['/redes', ...(asked ? ['/'] : [])].includes(page.url.pathname)) return;
			if (asked) shell.tell(`${desk.nameOf(errands.now!.bot)} espera tu visto bueno para ${errands.now!.net}`, { href: '/redes', label: 'Ver' });
			else if (last) shell.tell(last.said, { href: '/redes', label: 'Ver' });
		});
	});

	const aside = $derived(!!desk.piece(shell.out));

	function onkeydown(event: KeyboardEvent) {
		rememberPress(event);
		desk.typed = Date.now();
		if (desk.phase === 'ready' && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			shell.searching = !shell.searching;
		}
	}
</script>

<svelte:window onpointerdowncapture={rememberPress} onclickcapture={rememberPress} {onkeydown} />

<EnvironmentProvider value={() => host.shadowRoot ?? document}>
	{#if desk.phase !== 'ready'}
		<main class="alone">
			{#if desk.phase === 'broken'}
				<Blank title="No se pudo leer lo guardado">
					botzcore lo tiene, pero le falta una parte. Prueba otra vez antes de empezar de cero.
					{#snippet actions()}<Button look="primary" label="Volver a probar" onclick={again} /><ConfirmButton label="Empezar de cero" asked="¿Perder lo guardado?" tone="danger" onconfirm={() => desk.renew()} />{/snippet}
				</Blank>
			{:else if desk.phase === 'away'}
				<Blank title="botzcore no contesta">
					{given.name} guarda tu canal en la máquina que tiene tus datos. Enciéndela y aparecerá solo.
					{#snippet actions()}<Button look="primary" label="Volver a probar" onclick={again} />{/snippet}
				</Blank>
			{:else if since > 1200}<p class="quiet" role="status" in:fade={{ duration: 200 }}>Abriendo tu canal…</p>{/if}
		</main>
	{:else}
		<!-- Todo lo que es de un canal se hace de nuevo si pasa a ser otro, para que no quede nada del anterior. -->
		{#key desk.data.id}
			{#if !shell.phone.current}<Dock />{:else if !shell.deep}<TopBar /><TabBar />{/if}
			<main class:docked={shell.dock && shell.roomy.current} class:aside><Page /></main>
			<Side />
			<Finder />
			<PieceForm />
			<IdeaForm />
			<PlanForm />
			<RecipeForm />
			<JobForm />
			<CommentForm />
			<StatsForm />
			<Consult />
			<Join />
			<ErrandForm />
			<AssetForm />
			<IdeasForm />
			<NewBot bind:open={() => shell.making === 'bot', (to) => (shell.making = to ? 'bot' : undefined)} />
		{/key}
		<Settings />
		<Entering />
		<Undo />
		<CallMini />
		<CallScreen />
	{/if}
</EnvironmentProvider>

<style>
	/* La página entera, bajo la barra de botzcore, con sitio para lo que tenga a cada lado. */
	main {
		position: fixed;
		inset: 0;
		z-index: 2;
		transition: padding 320ms var(--ease-fluid);
	}
	.alone {
		display: grid;
		place-items: center;
	}
	/* En el teléfono cada pantalla llega hasta arriba, por debajo de lo que flota. */
	@media (width >= 48rem) {
		main {
			padding-top: var(--under);
		}
	}
	@media (width >= 48rem) {
		main:not(.alone) {
			padding-left: 3.75rem;
		}
		main.docked {
			padding-left: calc(var(--dock) + 0.75rem);
		}
	}
	@media (width >= 78rem) {
		main.aside {
			padding-right: 25.5rem;
		}
	}
</style>
