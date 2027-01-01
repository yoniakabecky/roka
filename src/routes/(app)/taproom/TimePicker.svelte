<script lang="ts">
	import { timeChoices } from '#lib/taproom/schedule.js';
	import PickOne from './PickOne.svelte';

	let {
		id,
		label,
		value = $bindable(),
		optional = false
	}: {
		id?: string;
		label: string;
		/** 'HH:MM', or '' when not set. */
		value: string;
		/** Adds a "No time" option. */
		optional?: boolean;
	} = $props();

	// A select reads '' as "nothing picked", so "No time" needs its own value.
	const NO_TIME = 'none';

	const options = $derived([
		...(optional || !value ? [{ value: NO_TIME, label: 'No time' }] : []),
		...timeChoices(value).map((time) => ({ value: time, label: time }))
	]);
</script>

<PickOne
	{id}
	{label}
	{options}
	bind:value={() => value || NO_TIME, (v) => (value = v === NO_TIME ? '' : v)}
/>
