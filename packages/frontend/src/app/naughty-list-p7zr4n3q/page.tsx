import type { Metadata } from "next";

import { getBingoBoard } from "@/actions/bingo";

import { BingoBoard } from "./BingoBoard";
import { BOARD_ID } from "./squares";

// Deliberately unlinked from the nav; keep it out of search engines too.
export const metadata: Metadata = {
	title: "Christmas bingo",
	robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function ChristmasBingoPage() {
	const initial = await getBingoBoard(BOARD_ID);

	return <BingoBoard initial={initial ?? []} />;
}
