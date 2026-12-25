<script lang="ts">
	import { Button } from '@botzcore/ui';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { desk } from '../desk/desk.svelte';
	import { plural } from '../desk/said';
	import { inks, nets, type Ink } from '../desk/types';
	import Head from '../ui/Head.svelte';
	import NetMark from '../ui/NetMark.svelte';
	import Words from '../ui/Words.svelte';

	// La marca: lo que hace que una pieza se reconozca como de este canal, y que todos los bots leen antes de escribir.
	const kit = $derived(desk.data.kit);
	const tagsOf = (text: string) => [...new Set(text.split(/[\s,#]+/).filter(Boolean))];
	const free = $derived((Object.keys(inks) as Ink[]).find((ink) => !kit.series.some((one) => one.ink === ink)) ?? 'papel');
</script>

<div class="scroll">
	<div class="page">
		<Head title="Tu marca">{#snippet said()}Los bots la leen antes de escribir{/snippet}</Head>

			<div class="halves kit">
				<section class="sheet"><h2 class="part-title">Qué prometes</h2><textarea class="settings-input" rows="3" aria-label="Qué prometes" bind:value={kit.promise} placeholder="En una frase, por qué alguien te seguiría"></textarea></section>
				<section class="sheet"><h2 class="part-title">A quién le hablas</h2><textarea class="settings-input" rows="3" aria-label="A quién le hablas" bind:value={kit.audience} placeholder="Quién es, qué le cuesta, cuándo te ve"></textarea></section>
				<section class="sheet accounts">
					<h2 class="part-title">Tus cuentas</h2>
					<ul class="tags">{#each nets as { value } (value)}<li><NetMark net={value} size={22} /><input aria-label="Tu cuenta en {value}" value={desk.accountOf(value) ?? ''} placeholder="Tu @ en {value}" maxlength="80" autocomplete="off" spellcheck="false" onchange={(event) => desk.setAccount(value, event.currentTarget.value)} /></li>{/each}</ul>
				</section>
				<section class="sheet"><h2 class="part-title">Cómo suenas</h2><Words bind:all={kit.voice} label="Regla de tono" adds="Añadir una regla de tono" /></section>
				<section class="sheet"><h2 class="part-title">Lo que nunca dices</h2><Words bind:all={kit.avoid} label="Algo que no dices" adds="Añadir algo que evitar" /></section>
				<section class="sheet"><h2 class="part-title">Cómo te despides</h2><Words bind:all={kit.closings} label="Despedida" adds="Añadir una despedida" /></section>
				<section class="sheet">
					<h2 class="part-title">Etiquetas</h2>
					<ul class="tags">
						{#each kit.tags as set, at (set)}
							<li>
								<input class="name" aria-label="Nombre del grupo" bind:value={set.name} autocomplete="off" />
								<input aria-label="Etiquetas de {set.name}" value={set.tags.map((tag) => `#${tag}`).join(' ')} placeholder="#una #dos" onchange={(event) => (set.tags = tagsOf(event.currentTarget.value))} autocomplete="off" />
								<button type="button" class="tool" aria-label="Quitar el grupo {set.name}" title="Quitar" onclick={() => kit.tags.splice(at, 1)}><X size={15} strokeWidth={1.75} /></button>
							</li>
						{/each}
					</ul>
					<Button size="small" icon={Plus} label="Añadir un grupo" onclick={() => kit.tags.push({ name: 'Nuevo', tags: [] })} />
				</section>
				<section class="sheet">
					<h2 class="part-title">Colores</h2>
					<ul class="colors">
						{#each kit.colors as one, at (one)}
							<li><label class="swatch" style:background-color={one.value}><input type="color" bind:value={one.value} aria-label="Color {one.name}" /></label><input class="settings-input" bind:value={one.name} aria-label="Nombre del color" autocomplete="off" /><span class="quiet figures">{one.value}</span><button type="button" class="tool" aria-label="Quitar {one.name}" title="Quitar" onclick={() => kit.colors.splice(at, 1)}><X size={15} strokeWidth={1.75} /></button></li>
						{/each}
					</ul>
					<Button size="small" icon={Plus} label="Añadir un color" onclick={() => kit.colors.push({ name: 'Nuevo', value: '#dd3a1b' })} />
				</section>
				<section class="sheet">
					<h2 class="part-title">Series</h2>
					<ul class="colors">
						{#each kit.series as one, at (one)}
							{@const many = desk.data.pieces.filter((it) => it.series === one.name).length}
							<li class="serie"><span class="swatch" style:background-color={inks[one.ink][0]}></span><div class="two"><input class="name" bind:value={() => one.name, (to) => { for (const it of desk.data.pieces) if (it.series === one.name) it.series = to; one.name = to; }} aria-label="Nombre de la serie" autocomplete="off" /><input bind:value={one.said} aria-label="De qué va {one.name}" placeholder="De qué va" autocomplete="off" /></div><span class="quiet">{plural(many, 'pieza', 'piezas')}</span><button type="button" class="tool" aria-label="Quitar {one.name}" title="Quitar" onclick={() => kit.series.splice(at, 1)}><X size={15} strokeWidth={1.75} /></button></li>
						{/each}
					</ul>
					<Button size="small" icon={Plus} label="Añadir una serie" onclick={() => kit.series.push({ name: 'Nueva serie', said: '', ink: free })} />
				</section>
			</div>
	</div>
</div>

<style>
	.kit {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr));
	}
	section {
		padding: 1rem 1.125rem;

		& h2 {
			margin-bottom: 0.625rem;
		}
		& textarea {
			field-sizing: content;
			width: 100%;
			min-height: 4.5rem;
			resize: none;
		}
	}
	.tags li,
	.colors li {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 2.75rem;
		border-bottom: 1px solid var(--color-line);
		font-size: 0.875rem;
	}
	.tags,
	.colors {
		margin-bottom: 0.5rem;
	}
	input:not(.settings-input, [type='color'], [type='file']) {
		flex: 1;
		min-width: 0;
		min-height: 2rem;
		padding-inline: 0.25rem;
		border-radius: var(--round-xs);
		background: none;
		outline: none;
		text-overflow: ellipsis;

		&:focus {
			background-color: color-mix(in oklab, var(--color-ink) 6%, transparent);
		}
	}
	.name {
		font-weight: 600;
	}
	.tags .name {
		flex: 0 0 6.5rem !important;
	}
	.swatch {
		flex: none;
		width: 1.75rem;
		height: 1.75rem;
		overflow: hidden;
		border-radius: var(--round-sm);
		box-shadow: inset 0 0 0 1px var(--color-line);

		& input {
			width: 100%;
			height: 100%;
			opacity: 0;
			cursor: pointer;
		}
		&:has(:focus-visible) {
			outline: 2px solid var(--color-ink);
			outline-offset: 2px;
		}
	}
	.colors .settings-input {
		flex: 1;
		min-width: 0;
		border-color: transparent;
		background: none;
		box-shadow: none;
	}
	.two {
		display: grid;
		flex: 1;
		min-width: 0;
	}
	.serie {
		padding-block: 0.25rem;

		& .two input {
			min-height: 1.625rem;
		}
	}
</style>
