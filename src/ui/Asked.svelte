<script lang="ts">
	import { desk } from '../desk/desk.svelte';
	import Choices from './Choices.svelte';
	import Face from './Face.svelte';
	import { simple } from './rooms';

	// Lo que un bot pregunta a mitad de lo que hace, donde se le pidió: se contesta ahí mismo.
	let { bot }: { bot: string } = $props();
	/** Al contestarla se va deslizando, y aún se le pregunta por ella. */
	let was: ReturnType<typeof find>;
	const find = () => desk.room(bot)?.said.find((one) => one.id === desk.askedIn(bot)?.id);
	const line = $derived((was = find() ?? was));
</script>

{#if line}
	<div class="asked" role="status"><Face who={bot} size={24} /><p>{simple(line.text)}</p></div>
	{#if line.choices}<Choices choices={line.choices} open onpick={(text) => void desk.answer(bot, text)} />{/if}
{/if}

<style>
	.asked {
		display: flex;
		align-items: center;
		gap: 0.625rem;

		& p {
			min-width: 0;
			overflow-wrap: anywhere;
		}
	}
</style>
