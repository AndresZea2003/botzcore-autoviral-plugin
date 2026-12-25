<script lang="ts">
	import { fade } from 'svelte/transition';
	import FlipHorizontal from '@lucide/svelte/icons/flip-horizontal-2';
	import Minus from '@lucide/svelte/icons/minus';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import Plus from '@lucide/svelte/icons/plus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import X from '@lucide/svelte/icons/x';
	import type { Beat } from '../desk/types';

	// El guion en grande, para leerlo mirando a la cámara: corre solo, a la velocidad que se le ponga, y se puede ver en espejo. Siempre
	// oscuro, para que no alumbre la cara. La barra espaciadora lo para y lo sigue.
	let { beats, onshut }: { beats: Beat[]; onshut: () => void } = $props();
	let on = $state(false);
	let pace = $state(3);
	let mirror = $state(false);
	let box = $state<HTMLElement>();
	let here = $state(0);
	const spoken = $derived(beats.filter((one) => one.say.trim()));

	$effect(() => {
		if (!on || !box) return;
		const it = box;
		let [at, last, frame] = [it.scrollTop, performance.now(), 0];
		const step = (now: number) => {
			at += ((now - last) / 1000) * pace * 20;
			last = now;
			it.scrollTop = at;
			if (it.scrollTop + it.clientHeight >= it.scrollHeight - 1) return void (on = false);
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
	$effect(() => {
		box?.focus();
		// Que no se apague la pantalla mientras se lee, donde se puede.
		let lock: WakeLockSentinel | undefined;
		void navigator.wakeLock?.request('screen').then((one) => (lock = one), () => undefined);
		return () => void lock?.release();
	});
	function look() {
		if (!box) return;
		const line = box.getBoundingClientRect().top + box.clientHeight * 0.4;
		const all = [...box.querySelectorAll('p')];
		here = Math.max(0, all.findLastIndex((one) => one.getBoundingClientRect().top <= line));
	}
	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') onshut();
		else if (event.key === ' ') on = !on;
		else if (event.key === 'ArrowRight') pace = Math.min(8, pace + 1);
		else if (event.key === 'ArrowLeft') pace = Math.max(1, pace - 1);
		else return;
		event.preventDefault();
	}
</script>

<div class="prompter" role="dialog" aria-modal="true" aria-label="Teleprónter" tabindex="-1" transition:fade={{ duration: 180 }} {onkeydown}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class={['text', { mirror }]} bind:this={box} tabindex="0" onscroll={look} onclick={() => (on = !on)}>
		{#each spoken as beat, at (beat.id)}<p class={{ here: at === here, read: at < here }}>{beat.say}</p>{/each}
	</div>
	<div class="tools">
		<button type="button" aria-label="Volver al principio" title="Volver al principio" onclick={() => ((on = false), box?.scrollTo({ top: 0, behavior: 'smooth' }))}><RotateCcw size={20} strokeWidth={1.75} /></button>
		<span class="pace"><button type="button" aria-label="Más despacio" onclick={() => (pace = Math.max(1, pace - 1))}><Minus size={18} strokeWidth={2} /></button><span class="figures" role="status">Velocidad {pace}</span><button type="button" aria-label="Más deprisa" onclick={() => (pace = Math.min(8, pace + 1))}><Plus size={18} strokeWidth={2} /></button></span>
		<button type="button" class="go" aria-label={on ? 'Parar' : 'Empezar'} onclick={() => (on = !on)}>{#if on}<Pause size={26} fill="currentColor" strokeWidth={0} />{:else}<Play size={26} fill="currentColor" strokeWidth={0} />{/if}</button>
		<button type="button" aria-label="Ver en espejo" title="Ver en espejo" aria-pressed={mirror} onclick={() => (mirror = !mirror)}><FlipHorizontal size={20} strokeWidth={1.75} /></button>
		<button type="button" aria-label="Cerrar" title="Cerrar" onclick={onshut}><X size={22} strokeWidth={1.75} /></button>
	</div>
</div>

<style>
	.prompter {
		position: fixed;
		inset: 0;
		z-index: 60;
		color-scheme: dark;
		background-color: #0b0b0b;
		color: #f5f4f1;
		outline: none;
	}
	.text {
		height: 100%;
		padding: 38dvh max(1.25rem, 50vw - 26rem) 62dvh;
		overflow-y: auto;
		outline: none;
		cursor: pointer;
		scrollbar-width: none;

		&.mirror {
			transform: scaleX(-1);
		}
	}
	p {
		margin-bottom: 1.75rem;
		color: #a3a19c;
		font-size: clamp(2rem, 6.4vw, 3.5rem);
		font-weight: 650;
		letter-spacing: -0.015em;
		line-height: 1.18;
		text-wrap: pretty;
		transition: color 240ms var(--ease-fluid);

		&.here {
			color: #fff;
		}
		&.read {
			color: #74726e;
		}
	}
	.tools {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 2.5rem 1rem max(1rem, env(safe-area-inset-bottom));
		background: linear-gradient(transparent, #0b0b0b 45%);
	}
	button {
		display: grid;
		flex: none;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		cursor: pointer;

		&:hover,
		&[aria-pressed='true'] {
			background-color: rgb(255 255 255 / 0.14);
		}
		&:focus-visible {
			outline: 2px solid #fff;
		}
	}
	.go {
		width: 3.75rem;
		height: 3.75rem;
		background-color: #fff !important;
		color: #0b0b0b;
	}
	.pace {
		display: flex;
		align-items: center;
		font-size: 0.875rem;
		white-space: nowrap;
	}
</style>
