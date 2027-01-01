export const navLinks = [
	{ path: 'csv-studio' as const, label: 'CSV Studio' },
	{ path: 'ship' as const, label: 'Ship It' },
	{ path: 'taproom' as const, label: 'Taproom Calendar' }
] satisfies { path: string; label: string }[];

export type NavLink = (typeof navLinks)[number];
