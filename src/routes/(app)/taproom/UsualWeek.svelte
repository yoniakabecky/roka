<script lang="ts">
	import { page } from '$app/state';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { weekdayText } from '#lib/taproom/date-text.js';
	import { useTaproom } from './taproom.svelte';

	const { data } = useTaproom();

	const weekdays = $derived(Array.from({ length: 7 }, (_, i) => (i + data.weekStart) % 7));
</script>

<section class="flex flex-col gap-3 border-b border-border px-6 py-4">
	<div>
		<h2 class="text-sm font-semibold">Usual week</h2>
		<p class="text-xs text-muted-foreground">
			These hours fill every month. A change to one day stays as you set it.
		</p>
	</div>

	<div class="grid grid-cols-[minmax(0,1fr)_6.5rem_6.5rem] items-center gap-2">
		{#each weekdays as weekday (weekday)}
			{@const name = weekdayText(page.data.locale, weekday)}
			<div class="flex h-7 items-center gap-2">
				<Checkbox id="week-{weekday}" bind:checked={data.week[weekday].open} />
				<Label for="week-{weekday}">{name}</Label>
			</div>
			{#if data.week[weekday].open}
				<Input type="time" aria-label="{name} opens" bind:value={data.week[weekday].from} />
				<Input type="time" aria-label="{name} closes" bind:value={data.week[weekday].to} />
			{:else}
				<span class="col-span-2 text-xs text-muted-foreground">Closed</span>
			{/if}
		{/each}
	</div>
</section>
