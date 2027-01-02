<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { DatePicker } from '#lib/components/ui/date-picker/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { MAX_CLOSE_DAYS, type CloseRangeResult } from '#lib/taproom/schedule.js';
	import { useTaproom } from './taproom.svelte';

	const taproom = useTaproom();

	let from = $state('');
	let to = $state('');
	let result = $state.raw<CloseRangeResult | null>(null);

	const onsubmit = (e: SubmitEvent) => {
		e.preventDefault();
		result = taproom.closeDays(from, to);
	};
</script>

<section class="flex flex-col gap-3 border-b border-border px-6 py-4">
	<div>
		<h2 class="text-sm font-semibold">Close for some days</h2>
		<p class="text-xs text-muted-foreground">
			Use this for holidays and other special closed days. Events on these days stay.
		</p>
	</div>

	<form class="flex flex-col gap-3" {onsubmit}>
		<div class="grid grid-cols-2 gap-3">
			<div class="flex flex-col gap-1">
				<Label for="close-from">First day</Label>
				<DatePicker
					id="close-from"
					label="First day"
					size="default"
					locale={page.data.locale}
					preventDeselect
					bind:value={
						() => from,
						(v) => {
							from = v;
							if (to < from) to = from;
						}
					}
				/>
			</div>
			<div class="flex flex-col gap-1">
				<Label for="close-to">Last day</Label>
				<DatePicker
					id="close-to"
					label="Last day"
					size="default"
					locale={page.data.locale}
					preventDeselect
					bind:value={to}
				/>
			</div>
		</div>
		<Button type="submit" variant="outline" class="self-start">Close these days</Button>
	</form>

	<div role="status" class="text-xs empty:hidden">
		{#if result?.ok}
			<p>
				Closed {result.count} day(s). To open a day again, pick it and choose “Usual hours”.
			</p>
		{:else if result?.reason === 'reversed'}
			<p class="text-destructive">The last day is before the first day. Pick a later last day.</p>
		{:else if result?.reason === 'too-long'}
			<p class="text-destructive">Pick {MAX_CLOSE_DAYS} days or fewer.</p>
		{:else if result?.reason === 'invalid'}
			<p class="text-destructive">Pick a first day and a last day.</p>
		{/if}
	</div>
</section>
