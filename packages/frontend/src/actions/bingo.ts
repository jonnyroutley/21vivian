"use server";

import { config } from "@/lib/config";

export type BingoSquareState = {
	square: string;
	checked: boolean;
	updated_at: string;
};

export async function getBingoBoard(
	board: string,
): Promise<BingoSquareState[] | null> {
	try {
		const res = await fetch(`${config.apiBaseUrl}/bingo/${board}`, {
			method: "GET",
			cache: "no-store",
		});
		if (!res.ok) {
			return null;
		}
		return res.json();
	} catch {
		return null;
	}
}

export async function setBingoSquare(
	board: string,
	square: string,
	checked: boolean,
): Promise<boolean> {
	try {
		const res = await fetch(`${config.apiBaseUrl}/bingo/${board}/${square}`, {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ checked }),
		});
		return res.ok;
	} catch {
		return false;
	}
}
