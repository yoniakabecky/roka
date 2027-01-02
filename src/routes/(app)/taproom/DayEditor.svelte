<script lang="ts">
	import { tick } from 'svelte';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { DatePicker } from '#lib/components/ui/date-picker/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { RadioGroup, RadioGroupItem } from '#lib/components/ui/radio-group/index.js';
	import { dayText } from '#lib/taproom/date-text.js';
	import { DEFAULT_SHORT_NAME } from '#lib/taproom/draw-poster.js';
	import type { DayMode, TaproomEvent } from '#lib/taproom/schedule.js';
	import { useTaproom } from './taproom.svelte';
	import TimePicker from './TimePicker.svelte';

	let { day }: { day: number } = $props();

	const taproom = useTaproom();
	const entry = $derived(taproom.entry);
	const title = $derived(
		dayText(page.data.locale, taproom.data.year, taproom.data.month, day, 'long')
	);

	const startText = (key: string) => {
		const [year, month, date] = key.split('-').map(Number);
		return dayText(page.data.locale, year, month - 1, date);
	};

	let addButton = $state<HTMLElement | null>(null);

	const addEvent = async () => {
		taproom.addEvent();
		await tick();
		document.getElementById(`event-${taproom.entry!.events.length - 1}-title`)?.focus();
	};

	const removeEvent = async (event: TaproomEvent) => {
		taproom.removeEvent(event);
		await tick();
		addButton?.focus();
	};
</script>

<section class="flex flex-col gap-3 border-b border-border px-6 py-4">
	<h2 class="text-sm font-semibold">{title}</h2>

	<RadioGroup
		value={taproom.mode}
		onValueChange={(v) => taproom.setMode(v as DayMode)}
		aria-label="Hours for this day"
		class="flex flex-wrap gap-x-4 gap-y-2"
	>
		<div class="flex items-center gap-2">
			<RadioGroupItem value="usual" id="mode-usual" />
			<Label for="mode-usual">Usual hours</Label>
		</div>
		<div class="flex items-center gap-2">
			<RadioGroupItem value="custom" id="mode-custom" />
			<Label for="mode-custom">Different hours</Label>
		</div>
		<div class="flex items-center gap-2">
			<RadioGroupItem value="closed" id="mode-closed" />
			<Label for="mode-closed">Taproom closed</Label>
		</div>
	</RadioGroup>

	{#if entry?.mode === 'custom'}
		<div class="grid grid-cols-2 gap-3">
			<div class="flex flex-col gap-1">
				<Label for="day-from">Opens</Label>
				<TimePicker id="day-from" label="Opens" bind:value={entry.from} />
			</div>
			<div class="flex flex-col gap-1">
				<Label for="day-to">Closes</Label>
				<TimePicker id="day-to" label="Closes" bind:value={entry.to} />
			</div>
		</div>
	{/if}

	{#each taproom.earlierEvents as event (event)}
		<div class="flex flex-col gap-1 rounded-lg border border-border p-3 text-xs">
			<p class="text-muted-foreground">This event started on {startText(event.start)}.</p>
			<Button
				variant="outline"
				size="sm"
				class="max-w-full self-start"
				onclick={() => taproom.selectDate(event.start)}
			>
				<span class="truncate">Edit “{event.title}”</span>
			</Button>
		</div>
	{/each}

	{#each entry?.events ?? [] as event, i (event)}
		<fieldset class="flex flex-col gap-2 rounded-lg border border-border p-3">
			<legend class="px-1 text-xs text-muted-foreground">Event {i + 1}</legend>
			<div class="flex flex-col gap-1">
				<Label for="event-{i}-title">Event name</Label>
				<Input id="event-{i}-title" maxlength={60} bind:value={event.title} />
			</div>
			<div class="flex flex-col gap-1">
				<Label for="event-{i}-short">Short name in the glass (optional)</Label>
				<Input
					id="event-{i}-short"
					maxlength={14}
					placeholder={DEFAULT_SHORT_NAME}
					bind:value={event.short}
				/>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div class="flex flex-col gap-1">
					<Label for="event-{i}-time">Starts (optional)</Label>
					<TimePicker
						id="event-{i}-time"
						label="Starts (optional)"
						optional
						bind:value={event.time}
					/>
				</div>
				<div class="flex flex-col gap-1">
					<Label for="event-{i}-end">Ends (optional)</Label>
					<TimePicker id="event-{i}-end" label="Ends (optional)" optional bind:value={event.end} />
				</div>
			</div>
			<div class="flex flex-col gap-1">
				<Label for="event-{i}-last-day">Last day (optional)</Label>
				<DatePicker
					id="event-{i}-last-day"
					label="Last day (optional)"
					placeholder="Same day"
					size="default"
					locale={page.data.locale}
					min={taproom.selectedKey ?? undefined}
					bind:value={() => event.lastDay ?? '', (v) => (event.lastDay = v)}
				/>
			</div>
			<div class="flex flex-col gap-1">
				<Label for="event-{i}-info">Details (optional)</Label>
				<Input id="event-{i}-info" maxlength={80} bind:value={event.info} />
			</div>
			<Button variant="destructive" size="sm" class="self-start" onclick={() => removeEvent(event)}>
				<Trash2Icon />
				Remove event
			</Button>
		</fieldset>
	{/each}

	<Button variant="outline" class="self-start" bind:ref={addButton} onclick={addEvent}>
		<PlusIcon />
		Add event
	</Button>
</section>
