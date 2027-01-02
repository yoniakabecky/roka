<script lang="ts">
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import {
		DateFormatter,
		getLocalTimeZone,
		parseDate,
		type DateValue
	} from '@internationalized/date';
	import { cn } from '#lib/utils.js';
	import { Button, type ButtonSize } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import { Popover, PopoverContent, PopoverTrigger } from '#lib/components/ui/popover/index.js';

	let {
		value = $bindable(''),
		placeholder = 'Pick a date',
		size = 'sm' as ButtonSize,
		valueClass,
		id,
		label,
		locale = 'en-US',
		min,
		preventDeselect = false
	}: {
		value?: string;
		placeholder?: string;
		size?: ButtonSize;
		valueClass?: string;
		id?: string;
		/** Name for screen readers. They read the picked date after it. */
		label?: string;
		locale?: string;
		/** First day that can be picked, 'YYYY-MM-DD'. The calendar opens there. */
		min?: string;
		/** Keeps the date when the user clicks it again. Without this, the click empties the value. */
		preventDeselect?: boolean;
	} = $props();

	const isIconSize = $derived(
		size === 'icon' || size === 'icon-xs' || size === 'icon-sm' || size === 'icon-lg'
	);

	const df = $derived(new DateFormatter(locale, { dateStyle: 'medium' }));

	let calendarValue = $state<DateValue | undefined>(undefined);

	$effect(() => {
		calendarValue = value ? parseDate(value) : undefined;
	});

	const minValue = $derived(min ? parseDate(min) : undefined);

	const shown = $derived(
		calendarValue ? df.format(calendarValue.toDate(getLocalTimeZone())) : placeholder
	);

	const handleSelect = (v: DateValue | undefined) => {
		value = v ? v.toString() : '';
	};
</script>

<Popover>
	<PopoverTrigger {id}>
		{#snippet child({ props })}
			<Button
				{...props}
				aria-label={label && [label, shown].join(', ')}
				variant="outline"
				{size}
				class={cn(
					!isIconSize && 'w-full justify-start text-left font-normal',
					!value && 'text-muted-foreground',
					value && valueClass
				)}
			>
				<CalendarIcon class={cn('shrink-0', !isIconSize && 'mr-1 size-3')} />
				{#if !isIconSize}
					{shown}
				{/if}
			</Button>
		{/snippet}
	</PopoverTrigger>
	<PopoverContent class="w-auto p-0" align="start">
		<Calendar
			type="single"
			bind:value={calendarValue}
			{locale}
			{minValue}
			{preventDeselect}
			placeholder={minValue && (calendarValue ?? minValue)}
			captionLayout="dropdown"
			onValueChange={handleSelect}
		/>
	</PopoverContent>
</Popover>
