<script lang="ts">
	import { tick } from 'svelte';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import PointerIcon from '@lucide/svelte/icons/pointer';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { dayText, monthText } from '#lib/taproom/date-text.js';
	import { hiddenEventCount, MAX_LISTED_EVENTS } from '#lib/taproom/draw-poster.js';
	import type { TaproomData } from '#lib/taproom/storage.js';
	import CloseDays from './CloseDays.svelte';
	import DayEditor from './DayEditor.svelte';
	import Poster from './Poster.svelte';
	import Look from './Look.svelte';
	import PickOne from './PickOne.svelte';
	import UsualWeek from './UsualWeek.svelte';
	import { useTaproom } from './taproom.svelte';

	const taproom = useTaproom();
	const { data } = taproom;

	const hidden = $derived(hiddenEventCount(data));

	// Derived, so that the words follow the language.
	const formats = $derived<{ value: TaproomData['format']; label: string }[]>([
		{ value: 'post', label: 'Post, 1080 × 1350' },
		{ value: 'story', label: 'Story, 1080 × 1920' }
	]);

	let dayEditor = $state<HTMLElement>();

	const selectDay = async (day: number) => {
		taproom.selectDay(day);
		await tick();
		// On a phone the editor is below the picture, so it can be out of view.
		dayEditor?.scrollIntoView({ block: 'nearest' });
	};
</script>

<svelte:head>
	<title>Taproom Calendar - Roka</title>
	<meta name="description" content="Make a picture of your taproom's hours and events." />
</svelte:head>

<h1 class="sr-only">Taproom Calendar</h1>

<div
	data-phone-layout
	class="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden"
>
	<div class="flex shrink-0 flex-col items-center gap-3 p-4 lg:min-w-0 lg:flex-1 lg:shrink">
		<div class="flex flex-wrap items-center justify-center gap-2">
			<Button
				variant="outline"
				size="icon"
				aria-label="Previous month"
				onclick={() => taproom.moveMonth(-1)}
			>
				<ChevronLeftIcon />
			</Button>
			<output class="min-w-32 text-center text-sm font-semibold">
				{monthText(page.data.locale, data.year, data.month)}
			</output>
			<Button
				variant="outline"
				size="icon"
				aria-label="Next month"
				onclick={() => taproom.moveMonth(1)}
			>
				<ChevronRightIcon />
			</Button>
			<PickOne label="Picture size" class="w-44" options={formats} bind:value={data.format} />
			<Button onclick={taproom.savePicture} disabled={taproom.saving}>
				<DownloadIcon />
				{taproom.saving ? 'Saving…' : 'Save picture'}
			</Button>
		</div>

		<!-- Always one line high, so the picture does not move when a day is picked. -->
		<p
			class={[
				'flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs',
				taproom.selectedDay === null
					? 'border-primary bg-primary/10 font-medium'
					: 'border-transparent text-muted-foreground'
			]}
		>
			<PointerIcon class="size-3.5 shrink-0" />
			{#if taproom.selectedDay === null}
				Click a day to change its hours or add an event.
			{:else}
				Editing {dayText(page.data.locale, data.year, data.month, taproom.selectedDay)}
			{/if}
		</p>

		<p role="status" class="text-xs font-medium text-destructive empty:hidden">
			{#if hidden > 0}The list has room for {MAX_LISTED_EVENTS} events. {hidden} not shown.{/if}
		</p>

		<div
			class="flex w-full items-center justify-center lg:[container-type:size] lg:min-h-0 lg:flex-1"
		>
			<Poster {data} selectedDay={taproom.selectedDay} onselect={selectDay} />
		</div>
	</div>

	<aside
		class="shrink-0 border-t border-border lg:w-96 lg:overflow-y-auto lg:border-t-0 lg:border-l"
	>
		{#if taproom.selectedDay !== null}
			<div bind:this={dayEditor}>
				<DayEditor day={taproom.selectedDay} />
			</div>
		{/if}
		<UsualWeek />
		<CloseDays />
		<Look />
	</aside>
</div>
