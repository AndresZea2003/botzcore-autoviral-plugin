<script lang="ts">
	import { desk } from '../desk/desk.svelte';
	import { monthOf } from '../desk/lessons';
	import { brief, count } from '../desk/said';

	// Cómo va el mes, dicho para cualquiera: si mejor o peor que el pasado, cuánto se ha visto y cuántos se quedan.
	const month = $derived(monthOf(desk.data.posts, new Date(desk.now)));
	const name = (back: number) => new Date(new Date(desk.now).getFullYear(), new Date(desk.now).getMonth() - back, 1).toLocaleDateString('es', { month: 'long' });
	const title = $derived(month.going === 'mejor' ? `Vas mejor que en ${name(1)}` : month.going === 'peor' ? `Vas por debajo de ${name(1)}` : month.going === 'igual' ? `Vas igual que en ${name(1)}` : `Así va ${name(0)}`);
	const most = $derived(Math.max(1, month.now, month.before));
	const stay = $derived(month.now ? Math.round((month.follows / month.now) * 1000) : 0);
</script>

{#if month.now}
	<section class="sheet" aria-labelledby="el-mes">
		<div>
			<h2 id="el-mes">{title}</h2>
			<p>Lo que publicaste este mes se ha visto <strong class="figures" title="{count(month.now)} vistas">{brief(month.now)}</strong> veces.{#if stay}{' '}De cada mil, <strong class="figures">{stay}</strong> {stay === 1 ? 'se queda y te sigue' : 'se quedan y te siguen'}.{/if}</p>
		</div>
		{#if month.before}
			<dl>
				{#each [{ is: name(0), views: month.now, now: true }, { is: `${name(1)}, hasta el mismo día`, views: month.before, now: false }] as one (one.is)}
					<div><dt class="quiet">{one.is}</dt><dd><span class={['bar', { now: one.now }]} style:width="{(one.views / most) * 100}%"></span><span class="figures">{brief(one.views)}</span></dd></div>
				{/each}
			</dl>
		{/if}
	</section>
{/if}

<style>
	section {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
		align-items: center;
		gap: 1rem 2.5rem;
		margin-bottom: 1rem;
		padding: 1.25rem;
	}
	h2 {
		font-size: 1.75rem;
		font-stretch: 80%;
		font-weight: 750;
		letter-spacing: -0.015em;
		line-height: 1.9375rem;
		text-wrap: balance;
	}
	p {
		margin-top: 0.375rem;
		font-size: 0.9375rem;
		line-height: 1.4375rem;
		text-wrap: pretty;
	}
	dl {
		display: grid;
		gap: 0.625rem;
	}
	dt {
		font-size: 0.8125rem;

		&::first-letter {
			text-transform: uppercase;
		}
	}
	dd {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding-right: 4rem;
		font-size: 0.875rem;
		font-weight: 600;

		& .figures {
			flex: none;
			margin-right: -4rem;
		}
	}
	.bar {
		height: 0.75rem;
		min-width: 2px;
		border-radius: 0 4px 4px 0;
		background-color: color-mix(in oklab, var(--color-ink) 45%, var(--color-card));

		&.now {
			background-color: var(--accent);
		}
	}
</style>
