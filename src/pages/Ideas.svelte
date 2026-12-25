<script lang="ts">
	import { Blank, Button } from '@botzcore/ui';
	import { eased } from '@botzcore/ui/look';
	import Clapperboard from '@lucide/svelte/icons/clapperboard';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Team from '@lucide/svelte/icons/bot-message-square';
	import Trash from '@lucide/svelte/icons/trash-2';
	import { slide } from 'svelte/transition';
	import { desk } from '../desk/desk.svelte';
	import type { Idea } from '../desk/types';
	import Face from '../ui/Face.svelte';
	import Head from '../ui/Head.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import Options from '../ui/Options.svelte';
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
		if (value === 'fuera') desk.forget(one.id);
	}
	const optionsOf = (one: Idea) => [[{ value: 'editar', label: 'Editar', icon: Pencil }, { value: 'equipo', label: 'Comentar con un bot', icon: Team }], [{ value: 'fuera', label: 'Quitar', icon: Trash, danger: true }]];
</script>

{#snippet more(one: Idea)}<Options label="Opciones de «{one.title}»" groups={optionsOf(one)} onact={(value) => act(value, one)}>{#snippet trigger()}<EllipsisVertical size={16} strokeWidth={1.75} />{/snippet}</Options>{/snippet}

<div class="scroll">
	<div class="page">
		<Head title="Ideas" group="Crear" />

		<section aria-labelledby="tuyas">
			<div class="kept">
				<h2 class="part-title" id="tuyas">Guardadas <span class="quiet figures">{desk.ideas.length}</span></h2>
				<form onsubmit={jot}>
					<input class="settings-input" aria-label="Apunta una idea" placeholder="Apunta una idea antes de que se vaya…" maxlength="140" autocomplete="off" bind:value={jotted} />
					<Button type="submit" look="bordered" icon={Plus} label="Guardar" disabled={!jotted.trim()} />
				</form>
			</div>
			{#if desk.ideas.length}
				<ul class="sheet mine">
					{#each desk.ideas as one (one.id)}
						<li transition:slide={eased(220)}>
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
			{:else}<div class="sheet"><Blank title="Ninguna idea guardada">Apúntala arriba, o pídele ideas a un bot.</Blank></div>{/if}
		</section>
	</div>
</div>

<style>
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
		& input {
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
