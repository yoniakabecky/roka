<script lang="ts">
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Dialog,
		DialogContent,
		DialogDescription,
		DialogFooter,
		DialogHeader,
		DialogTitle
	} from '#lib/components/ui/dialog/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { monthText, weekdayText } from '#lib/taproom/date-text.js';
	import type { Clock } from '#lib/taproom/schedule.js';
	import type { ThemeName } from '#lib/taproom/storage.js';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import PickOne from './PickOne.svelte';
	import { useTaproom } from './taproom.svelte';

	const taproom = useTaproom();
	const { data } = taproom;

	let confirming = $state(false);
	let logoInput = $state<HTMLInputElement>();

	const month = $derived(monthText(page.data.locale, data.year, data.month));

	// Derived, so that the words follow the language.
	const themes = $derived<{ value: ThemeName; label: string }[]>([
		{ value: 'bottle', label: 'Bottle green' },
		{ value: 'stout', label: 'Stout brown' },
		{ value: 'sky', label: 'Beer garden blue' },
		{ value: 'gold', label: 'Ale gold' }
	]);
	const clocks = $derived<{ value: Clock; label: string }[]>([
		// wuchale skips text that starts with a number, if it has no comment.
		{ value: '24', label: /* @wc-include */ '24-hour (15–22)' },
		{ value: '12', label: /* @wc-include */ '12-hour (3–10pm)' }
	]);
	const weekStarts = $derived(
		([1, 0] as const).map((day) => ({
			value: `${day}` as const,
			label: weekdayText(page.data.locale, day)
		}))
	);

	const pickLogo = async (e: Event & { currentTarget: HTMLInputElement }) => {
		const input = e.currentTarget;
		const file = input.files?.[0];
		if (file) await taproom.setLogo(file);
		// Empty it, so that the same file can be picked again.
		input.value = '';
	};

	const clear = () => {
		taproom.clearMonth();
		confirming = false;
	};
</script>

<section class="flex flex-col gap-3 px-6 py-4">
	<h2 class="text-sm font-semibold">Look</h2>

	<div class="flex flex-col gap-1">
		<span class="text-xs font-medium">Logo</span>
		<input
			bind:this={logoInput}
			type="file"
			accept="image/svg+xml,image/png"
			aria-label="Logo file"
			class="hidden"
			onchange={pickLogo}
		/>
		<div class="flex flex-wrap gap-2">
			<Button variant="outline" onclick={() => logoInput?.click()}>
				<ImageIcon />
				{data.logo ? 'Change logo' : 'Choose logo'}
			</Button>
			{#if data.logo}
				<Button variant="destructive" onclick={() => (data.logo = '')}>
					<Trash2Icon />
					Remove logo
				</Button>
			{/if}
		</div>
		<p class="text-xs text-muted-foreground">
			SVG or PNG, 500 KB or less. It stays in this browser. Check that it is easy to see on your
			colors.
		</p>
	</div>
	<div class="grid grid-cols-2 gap-3">
		<div class="flex flex-col gap-1">
			<Label for="taproom-theme">Colors</Label>
			<PickOne id="taproom-theme" label="Colors" options={themes} bind:value={data.theme} />
		</div>
		<div class="flex flex-col gap-1">
			<Label for="taproom-clock">Clock</Label>
			<PickOne id="taproom-clock" label="Clock" options={clocks} bind:value={data.clock} />
		</div>
		<div class="flex flex-col gap-1">
			<Label for="taproom-week-start">Week starts on</Label>
			<PickOne
				id="taproom-week-start"
				label="Week starts on"
				options={weekStarts}
				bind:value={() => `${data.weekStart}`, (v) => (data.weekStart = v === '0' ? 0 : 1)}
			/>
		</div>
	</div>

	<Button variant="destructive" class="self-start" onclick={() => (confirming = true)}>
		<Trash2Icon />
		Clear this month
	</Button>
</section>

<Dialog bind:open={confirming}>
	<DialogContent>
		<DialogHeader>
			<DialogTitle>Clear {month}?</DialogTitle>
			<DialogDescription>
				This removes all day changes and events in this month. You cannot undo this.
			</DialogDescription>
		</DialogHeader>
		<DialogFooter>
			<Button variant="ghost" onclick={() => (confirming = false)}>Cancel</Button>
			<Button variant="destructive" onclick={clear}>Clear month</Button>
		</DialogFooter>
	</DialogContent>
</Dialog>
