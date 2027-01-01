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
	import { NativeSelect, NativeSelectOption } from '#lib/components/ui/native-select/index.js';
	import { monthText, weekdayText } from '#lib/taproom/date-text.js';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Trash2Icon from '@lucide/svelte/icons/trash-2';
	import { useTaproom } from './taproom.svelte';

	const taproom = useTaproom();
	const { data } = taproom;

	let confirming = $state(false);
	let logoInput = $state<HTMLInputElement>();

	const month = $derived(monthText(page.data.locale, data.year, data.month));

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
				<Button variant="ghost" onclick={taproom.removeLogo}>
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
			<NativeSelect id="taproom-theme" class="w-full" bind:value={data.theme}>
				<NativeSelectOption value="bottle">Bottle green</NativeSelectOption>
				<NativeSelectOption value="stout">Stout brown</NativeSelectOption>
				<NativeSelectOption value="sky">Beer garden blue</NativeSelectOption>
				<NativeSelectOption value="gold">Ale gold</NativeSelectOption>
			</NativeSelect>
		</div>
		<div class="flex flex-col gap-1">
			<Label for="taproom-clock">Clock</Label>
			<NativeSelect id="taproom-clock" class="w-full" bind:value={data.clock}>
				<NativeSelectOption value="24">24-hour (15–22)</NativeSelectOption>
				<NativeSelectOption value="12">12-hour (3–10pm)</NativeSelectOption>
			</NativeSelect>
		</div>
		<div class="flex flex-col gap-1">
			<Label for="taproom-week-start">Week starts on</Label>
			<NativeSelect id="taproom-week-start" class="w-full" bind:value={data.weekStart}>
				<NativeSelectOption value={1}>{weekdayText(page.data.locale, 1)}</NativeSelectOption>
				<NativeSelectOption value={0}>{weekdayText(page.data.locale, 0)}</NativeSelectOption>
			</NativeSelect>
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
