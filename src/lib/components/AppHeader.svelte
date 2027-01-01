<script lang="ts">
	import { loadLocale } from 'wuchale/load-utils';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { refreshAll } from '$app/navigation';
	import { Tabs, TabsList, TabsTrigger } from '#lib/components/ui/tabs/index.js';
	import {
		NavigationMenuRoot,
		NavigationMenuList,
		NavigationMenuItem,
		NavigationMenuLink
	} from '#lib/components/ui/navigation-menu/index.js';
	import HelpPopover from '#lib/components/HelpPopover.svelte';
	import { navLinks } from '#lib/nav.js';
	import { version } from '../../../package.json';
	import { locales, type Locale } from '../../locales/data.js';

	let { email = '', locale = 'en' }: { email?: string; locale?: string } = $props();

	const switchLocale = async (newLocale: Locale) => {
		localStorage.setItem('locale', newLocale);
		await loadLocale(newLocale);
		await refreshAll();
	};
</script>

<!-- A container query, because desktop-only pages stay 768px wide on a phone. -->
<header class="@container shrink-0 bg-background">
	<div
		class="grid min-h-14 grid-cols-2 items-center border-b border-border px-6 pt-2 @3xl:h-14 @3xl:grid-cols-3 @3xl:pt-0"
	>
		<a href={resolve('/')} class="flex items-baseline gap-4">
			<span class="font-sans text-2xl font-bold text-foreground">Roka</span>
			<span class="text-xs text-muted-foreground">v{version}</span>
		</a>

		<NavigationMenuRoot
			class="order-last col-span-2 justify-self-center pb-2 @3xl:order-none @3xl:col-span-1 @3xl:pb-0"
		>
			<NavigationMenuList>
				{#each navLinks as link (link.path)}
					<NavigationMenuItem>
						<NavigationMenuLink
							href={resolve(link.path)}
							data-active={page.url.pathname.startsWith(`/${link.path}`) ? true : undefined}
							class="px-4 whitespace-nowrap"
						>
							{link.label}
						</NavigationMenuLink>
					</NavigationMenuItem>
				{/each}
			</NavigationMenuList>
		</NavigationMenuRoot>

		<div class="flex items-center gap-3 justify-self-end">
			{#if email}
				<span class="text-sm text-muted-foreground">{email}</span>
			{/if}
			<HelpPopover />
			<Tabs value={locale} onValueChange={(v) => switchLocale(v as Locale)}>
				<TabsList>
					{#each locales as l (l)}
						<TabsTrigger value={l}>{l.toUpperCase()}</TabsTrigger>
					{/each}
				</TabsList>
			</Tabs>
		</div>
	</div>
</header>
