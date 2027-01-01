<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { page } from '$app/state';
	import { dayText } from '#lib/taproom/date-text.js';
	import { drawPoster, POSTER_SIZE, posterText, type DayBox } from '#lib/taproom/draw-poster.js';
	import { loadLogo } from '#lib/taproom/logo.js';
	import { loadPosterFonts } from '#lib/taproom/poster-fonts.js';
	import { getDayInfo, hoursText } from '#lib/taproom/schedule.js';
	import type { TaproomData } from '#lib/taproom/storage.js';

	let {
		data,
		selectedDay,
		onselect
	}: {
		data: TaproomData;
		selectedDay: number | null;
		onselect: (day: number) => void;
	} = $props();

	let boxes = $state.raw<DayBox[]>([]);

	const size = $derived(POSTER_SIZE[data.format]);

	// Runs again on each change of the data. A newer change cancels a draw that still waits.
	const draw: Attachment<HTMLCanvasElement> = (canvas) => {
		const poster = $state.snapshot(data);
		let stale = false;
		Promise.all([loadLogo(poster.logo), loadPosterFonts(posterText(poster))]).then(([logo]) => {
			if (!stale) boxes = drawPoster(canvas.getContext('2d')!, poster, logo);
		});
		return () => {
			stale = true;
		};
	};

	const dayLabel = (day: number): string => {
		const info = getDayInfo(data, data.year, data.month, day);
		const date = dayText(page.data.locale, data.year, data.month, day);
		const openHours = info.from && info.to ? hoursText(info, data.clock) : 'Open';
		const hours = info.open ? openHours : 'Closed';
		const events = info.events.map((e) => e.title).join(', ');
		return events ? `Edit ${date}, ${hours}, ${events}` : `Edit ${date}, ${hours}`;
	};
</script>

<div
	class="relative w-full max-w-xl lg:w-[min(100cqw,calc(100cqh*var(--ratio)))] lg:max-w-none"
	style:--ratio={size.width / size.height}
	style:aspect-ratio="var(--ratio)"
>
	<canvas {@attach draw} class="block size-full" aria-hidden="true"></canvas>
	{#each boxes as box (box.day)}
		<button
			type="button"
			aria-label={dayLabel(box.day)}
			aria-pressed={selectedDay === box.day}
			onclick={() => onselect(box.day)}
			class="absolute cursor-pointer rounded-md outline-offset-2 outline-white hover:ring-2 hover:ring-white focus-visible:outline-3 aria-pressed:ring-4 aria-pressed:ring-white"
			style:left="{box.x * 100}%"
			style:top="{box.y * 100}%"
			style:width="{box.w * 100}%"
			style:height="{box.h * 100}%"
		></button>
	{/each}
</div>
