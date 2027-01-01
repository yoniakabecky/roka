<script lang="ts" generics="T extends string">
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger
	} from '#lib/components/ui/select/index.js';
	import { cn } from '#lib/utils.js';

	let {
		id,
		label,
		value = $bindable(),
		options,
		class: className
	}: {
		id?: string;
		/** Name for screen readers. They read the picked option after it. */
		label: string;
		value: T;
		options: { value: T; label: string }[];
		class?: string;
	} = $props();

	const picked = $derived(options.find((o) => o.value === value)?.label ?? '');
</script>

<Select type="single" bind:value={() => value, (v) => (value = v as T)} items={options}>
	<SelectTrigger {id} aria-label={[label, picked].join(', ')} class={cn('w-full', className)}>
		{picked}
	</SelectTrigger>
	<SelectContent class="max-h-64">
		{#each options as option (option.value)}
			<!-- The list has a light highlight, so the white accent text is hard to read on it. -->
			<SelectItem
				value={option.value}
				label={option.label}
				class="data-highlighted:text-foreground"
			/>
		{/each}
	</SelectContent>
</Select>
