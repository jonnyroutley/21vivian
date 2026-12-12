export const BOARD_ID = "xmas-2026";

export type Square = {
	id: string;
	lines: string[];
};

// Row by row, 4×4.
export const SQUARES: Square[] = [
	{ id: "immi-first", lines: ["Immi", "first", "arrival"] },
	{ id: "smoke-inside", lines: ["Smoke", "inside"] },
	{
		id: "luke-meteorologist",
		lines: ["Luke", "mentions", "amateur", "meteorologist"],
	},
	{ id: "elena-insults-fraser", lines: ["Elena", "insults", "Fraser"] },

	{ id: "george-bain", lines: ["George", "mentions", "Bain"] },
	{ id: "jonny-wig", lines: ["Jonny", "wears", "a wig"] },
	{ id: "smashed-glass", lines: ["Smashed", "glass"] },
	{ id: "not-george-throws-up", lines: ["Not George", "throws", "up"] },

	{ id: "fraser-accent", lines: ["Fraser", "does", "any accent"] },
	{ id: "george-throws-up", lines: ["George", "throws", "up"] },
	{ id: "george-post-noon", lines: ["George", "awakes", "post noon"] },
	{ id: "breakup-mentioned", lines: ["Breakup", "mentioned"] },

	{ id: "lily-bob-message", lines: ["Lily BoB", "message"] },
	{ id: "cecily-last", lines: ["Cecily", "last", "arrival"] },
	{ id: "celine-bf", lines: ["Celine", "mentions", "bf"] },
	{ id: "elena-farts", lines: ["Elena", "farts"] },
];

export const SIZE = 4;

// Every row, column and both diagonals, as square indexes.
export const LINES: number[][] = [
	...Array.from({ length: SIZE }, (_, r) =>
		Array.from({ length: SIZE }, (_, c) => r * SIZE + c),
	),
	...Array.from({ length: SIZE }, (_, c) =>
		Array.from({ length: SIZE }, (_, r) => r * SIZE + c),
	),
	Array.from({ length: SIZE }, (_, i) => i * SIZE + i),
	Array.from({ length: SIZE }, (_, i) => i * SIZE + (SIZE - 1 - i)),
];
