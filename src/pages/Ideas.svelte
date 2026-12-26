<script lang="ts">
	import { ActionMenu, Blank, Button, TextInput } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Clapperboard from '@lucide/svelte/icons/clapperboard';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { slide } from 'svelte/transition';
	import { desk } from '../desk/desk.svelte';
	import type { Idea } from '../desk/types';
	import Cover from '../ui/Cover.svelte';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Face from '../ui/Face.svelte';
	import Head from '../ui/Head.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import { Few } from '../ui/few.svelte';
	import More from '../ui/More.svelte';
	import { shell } from '../ui/shell.svelte';
	import { goto } from '../shell/route.svelte';

	// De dónde salen las piezas: lo que apunta la persona y lo que le guardan sus bots. Una idea se vuelve pieza con un
	// toque, y pasa al estudio.
	let jotted = $state('');
	function jot(event: SubmitEvent) {
		event.preventDefault();
		if (!jotted.trim()) return;
		desk.jot({ title: jotted.trim(), why: '' });
		jotted = '';
	}
	function make(id: string) {
		const piece = desk.grow(id);
		if (piece) void goto(`/estudio?pieza=${piece}`);
	}
	function act(value: string, one: Idea) {
		if (value === 'editar') shell.idea = { id: one.id };
		if (value === 'equipo') shell.consult = desk.aboutOf('idea', one.id);
		if (value === 'imagen' && artist) {
			void desk.ask(artist.id, 'Hazle una imagen a esta idea, para entenderla de un vistazo.', desk.aboutOf('idea', one.id), { pictured: true });
			shell.tell(`${artist.name} está haciendo la imagen`, { href: `/equipo?con=${artist.id}`, label: 'Ver' });
		}
		if (value === 'fuera') desk.forget(one.id);
	}
	const offers = $derived(desk.data.proposals.flatMap((one) => (one.does === 'idea' ? [one] : [])));
	/** Las que ya tienen imagen se ven con ella; las demás, en lista. */
	const drawn = $derived(desk.ideas.filter((one) => one.cover));
	const plain = $derived(desk.ideas.filter((one) => !one.cover));
	const [toPick, withArt, listed] = [new Few(() => offers), new Few(() => drawn), new Few(() => plain, 30)];
	const artist = $derived(desk.who('miniaturas') ?? desk.bots.find((one) => one.here));
	/** Los que se está esperando por ideas. */
	const thinking = $derived(desk.bots.filter((one) => shell.wished.has(one.id) && desk.doingOf(one.id)));
	const optionsOf = (one: Idea) => [[...(artist ? [{ value: 'imagen', label: one.cover ? 'Hacerle otra imagen' : 'Hacerle una imagen', icon: ImagePlus }] : []), { value: 'editar', label: 'Editar', icon: Pencil }, { value: 'equipo', label: 'Comentar con un bot', icon: Team }], [{ value: 'fuera', label: 'Quitar', icon: Trash, danger: true }]];
</script>

{#snippet more(one: Idea)}<ActionMenu label="Opciones de «{one.title}»" acts={optionsOf(one).flat()} onact={(value) => act(value, one)} />{/snippet}

<div class="scroll">
	<div class="page">
		<Head title="Ideas" group="Crear">{#if desk.bots.some((one) => one.here)}<Button look="primary" icon={Sparkles} label="Pedir ideas" onclick={() => (shell.wishing = true)} />{/if}</Head>

		{#if thinking.length || offers.length}
			<section class="offers" aria-label="Ideas de tus bots">
				{#each thinking as one (one.id)}<p class="busy" role="status"><Face who={one.id} size={30} live />{one.name} está con tus ideas…</p>{/each}
				{#if offers.length}
					<h2 class="part-title">Para elegir <span class="quiet figures">{offers.length}</span></h2>
					<ul class="cards">
						{#each toPick.list as one (one.id)}
							<li class="sheet" transition:slide={eased(toPick.growing ? 0 : 220)}>
								{#if one.idea.cover}<span class="art"><Cover cover={one.idea.cover} /></span>{/if}
								<div class="said"><strong>{one.idea.title}</strong><p class="quiet">{one.idea.why || (one.idea.hook ? `«${one.idea.hook}»` : '')}</p></div>
								<div class="ends"><Face who={one.bot} size={22} /><Button size="small" label="Descartar" onclick={() => desk.dismiss(one.id)} /><Button size="small" look="primary" label="Guardar" onclick={() => desk.approve(one.id)} /></div>
							</li>
						{/each}
					</ul>
					<More of={toPick} />
				{/if}
			</section>
		{/if}

		<section aria-labelledby="tuyas">
			<div class="kept">
				<h2 class="part-title" id="tuyas">Guardadas <span class="quiet figures">{desk.ideas.length}</span></h2>
				<form onsubmit={jot}>
					<TextInput label="Apunta una idea" inline placeholder="Apunta una idea antes de que se vaya…" maxlength={140} autocomplete="off" bind:value={jotted} />
					<Button type="submit" look="bordered" icon={Plus} label="Guardar" disabled={!jotted.trim()} />
				</form>
			</div>
			{#if desk.ideas.length}
				{#if drawn.length}
					<ul class="cards">
						{#each withArt.list as one (one.id)}
							<li class="sheet" transition:slide={eased(withArt.growing ? 0 : 220)}>
								<span class="art"><Cover cover={one.cover!} /></span>
								<div class="said"><strong>{one.title}</strong>{#if one.why || one.hook}<p class="quiet clamp2">{one.why || `«${one.hook}»`}</p>{/if}</div>
								<div class="ends"><Face who={one.by} size={22} /><Button size="small" label="Hacerla" onclick={() => make(one.id)} />{@render more(one)}</div>
							</li>
						{/each}
					</ul>
					<More of={withArt} />
				{/if}
				{#if plain.length && !withArt.more}
				<ul class="sheet mine">
					{#each listed.list as one (one.id)}
						<li transition:slide={eased(listed.growing ? 0 : 220)}>
							<Face who={one.by} size={30} />
							<div class="lines-of">
								<strong>{one.title}</strong>
								{#if one.why || one.hook}<span class="quiet cut">{one.why || `«${one.hook}»`}</span>{/if}
							</div>
							<Button size="small" label="Hacerla" onclick={() => make(one.id)} />
							{@render more(one)}
						</li>
					{/each}
				</ul>
				<More of={listed} />
				{/if}
			{:else}<div class="sheet"><Blank title="Ninguna idea guardada">Apúntala arriba, o pídele unas cuantas a un bot.</Blank></div>{/if}
		</section>
	</div>
</div>

<style>
	.offers {
		margin-bottom: 2rem;
	}
	.busy {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		margin-bottom: 1rem;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr));
		gap: 1rem;
		margin-block: 0.75rem 1rem;

		& li {
			display: flex;
			flex-direction: column;
			overflow: hidden;
		}
		& .art {
			display: block;
		}
		& .said {
			display: grid;
			flex: 1;
			align-content: start;
			gap: 0.25rem;
			padding: 0.875rem 1rem 0.5rem;
			text-wrap: pretty;
		}
		& .ends {
			display: flex;
			align-items: center;
			gap: 0.25rem;
			padding: 0.5rem 0.75rem 0.75rem 1rem;

			& > :global(:first-child) {
				margin-right: auto;
			}
		}
	}
	.kept {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
		margin-bottom: 0.75rem;

		& form {
			display: flex;
			flex: 0 1 30rem;
			gap: 0.5rem;
			min-width: min(100%, 18rem);
		}
		& :global(input) {
			flex: 1;
			min-width: 0;
		}
	}
	.mine li {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		min-height: 4rem;
		padding: 0.625rem 0.75rem 0.625rem 1rem;

		& + li {
			border-top: 1px solid var(--color-line);
		}
	}
	@media (width < 48rem) {
		.cards {
			grid-template-columns: 1fr 1fr;
			gap: 0.75rem;

			& .said {
				padding-inline: 0.75rem;
			}
			& .ends {
				padding: 0.25rem 0.375rem 0.5rem;
			}
		}
		/* Sin la cara de quien la trae: los dos botones caben justos. */
		.offers .ends {
			justify-content: space-between;

			& > :global(:first-child) {
				display: none;
			}
		}
		.kept form {
			flex-basis: 100%;
		}
		.mine {
			& li {
				gap: 0.625rem;
				padding: 0.75rem 0.375rem 0.75rem 0.875rem;
			}
			& .lines-of {
				flex: 1;
				min-width: 0;
			}
		}
	}
</style>
