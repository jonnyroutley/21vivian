"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
	type BingoSquareState,
	getBingoBoard,
	setBingoSquare,
} from "@/actions/bingo";
import { cn } from "@/lib/utils";

import { BOARD_ID, LINES, SQUARES } from "./squares";

const POLL_MS = 4000;

type Colour = { bg: string; fg: string };

const TILE_COLOURS: Colour[] = [
	{ bg: "#E5142B", fg: "#FFF3B0" },
	{ bg: "#FFC83D", fg: "#6B0F12" },
	{ bg: "#12A150", fg: "#F2FFE9" },
	{ bg: "#FF4FD8", fg: "#2E0026" },
	{ bg: "#7FE3FF", fg: "#062A3A" },
	{ bg: "#FFF6E0", fg: "#B3121F" },
	{ bg: "#7B2FF7", fg: "#F6E7FF" },
	{ bg: "#FF6B00", fg: "#2B0B00" },
];

// Small deterministic hash so server and client agree on "random" values.
function seeded(n: number) {
	const x = Math.sin(n * 9301 + 49297) * 233280;
	return x - Math.floor(x);
}

// Rounded so the inline styles serialise identically on server and client.
const round = (n: number) => Math.round(n * 100) / 100;

const FLAKES = Array.from({ length: 40 }, (_, i) => ({
	left: round(seeded(i) * 100),
	size: round(4 + seeded(i + 100) * 10),
	duration: round(8 + seeded(i + 200) * 12),
	delay: round(-seeded(i + 300) * 20),
	drift: round((seeded(i + 400) - 0.5) * 80),
	opacity: round(0.4 + seeded(i + 500) * 0.6),
}));

const TILES = SQUARES.map((square, i) => ({
	...square,
	colour: TILE_COLOURS[(i * 3 + Math.floor(i / 4)) % TILE_COLOURS.length] ?? {
		bg: "#E5142B",
		fg: "#FFF3B0",
	},
	tilt: round((seeded(i + 600) - 0.5) * 6),
	stampTilt: round((seeded(i + 700) - 0.5) * 40),
}));

const styles = `
@keyframes bingo-snow {
	from { transform: translate3d(0, -10vh, 0); }
	to { transform: translate3d(var(--drift), 110vh, 0); }
}
@keyframes bingo-stamp {
	0% { transform: scale(2.4) rotate(var(--stamp-tilt)); opacity: 0; }
	60% { transform: scale(0.9) rotate(var(--stamp-tilt)); opacity: 1; }
	100% { transform: scale(1) rotate(var(--stamp-tilt)); opacity: 1; }
}
@keyframes bingo-wobble {
	0%, 100% { transform: rotate(-3deg) scale(1); }
	50% { transform: rotate(3deg) scale(1.06); }
}
@keyframes bingo-shimmer {
	0%, 100% { box-shadow: 0 0 0 4px #FFC83D, 0 0 24px 4px #FFC83D; }
	50% { box-shadow: 0 0 0 4px #FFF6E0, 0 0 36px 10px #FF4FD8; }
}
@keyframes bingo-lights {
	0%, 100% { opacity: 1; }
	50% { opacity: 0.25; }
}
.bingo-flake { animation: bingo-snow linear infinite; }
.bingo-stamp { animation: bingo-stamp 0.35s cubic-bezier(.2,1.4,.4,1) both; }
.bingo-wobble { animation: bingo-wobble 1.2s ease-in-out infinite; }
.bingo-win { animation: bingo-shimmer 1.4s ease-in-out infinite; }
.bingo-bulb { animation: bingo-lights 1.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
	.bingo-flake, .bingo-stamp, .bingo-wobble, .bingo-win, .bingo-bulb { animation: none; }
}
`;

const BULB_COLOURS = ["#E5142B", "#FFC83D", "#12A150", "#7FE3FF", "#FF4FD8"];

function toMap(states: BingoSquareState[]) {
	const map: Record<string, boolean> = {};
	for (const s of states) {
		map[s.square] = s.checked;
	}
	return map;
}

export function BingoBoard({ initial }: { initial: BingoSquareState[] }) {
	const [checked, setChecked] = useState<Record<string, boolean>>(() =>
		toMap(initial),
	);
	const [offline, setOffline] = useState(false);
	// Squares with a write in flight: ignore polled values for them until it lands.
	const pending = useRef(new Map<string, number>());

	const refresh = useCallback(async () => {
		const states = await getBingoBoard(BOARD_ID);
		if (!states) {
			setOffline(true);
			return;
		}
		setOffline(false);
		const server = toMap(states);
		setChecked((prev) => {
			const next = { ...server };
			for (const id of Array.from(pending.current.keys())) {
				next[id] = prev[id] ?? false;
			}
			return next;
		});
	}, []);

	useEffect(() => {
		const interval = setInterval(refresh, POLL_MS);
		const onFocus = () => refresh();
		window.addEventListener("focus", onFocus);
		return () => {
			clearInterval(interval);
			window.removeEventListener("focus", onFocus);
		};
	}, [refresh]);

	const toggle = async (id: string) => {
		const value = !checked[id];
		setChecked((prev) => ({ ...prev, [id]: value }));
		const ticket = (pending.current.get(id) ?? 0) + 1;
		pending.current.set(id, ticket);

		const ok = await setBingoSquare(BOARD_ID, id, value);

		// Only the latest click on a square gets to settle it.
		if (pending.current.get(id) !== ticket) {
			return;
		}
		pending.current.delete(id);
		if (!ok) {
			setOffline(true);
			setChecked((prev) => ({ ...prev, [id]: !value }));
		}
	};

	const { winningSquares, bingos, count } = useMemo(() => {
		const isChecked = (i: number) => {
			const square = SQUARES[i];
			return square ? Boolean(checked[square.id]) : false;
		};
		const won = LINES.filter((line) => line.every(isChecked));
		return {
			winningSquares: new Set(won.flat()),
			bingos: won.length,
			count: SQUARES.filter((s) => checked[s.id]).length,
		};
	}, [checked]);

	const blackout = count === SQUARES.length;

	return (
		<main className="relative min-h-screen w-full overflow-hidden bg-[#0B3D2E] text-[#FFF6E0]">
			<style>{styles}</style>

			<div aria-hidden className="pointer-events-none absolute inset-0">
				{FLAKES.map((flake, i) => (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: static decoration
						key={i}
						className="bingo-flake absolute top-0 rounded-full bg-white"
						style={
							{
								left: `${flake.left}%`,
								width: flake.size,
								height: flake.size,
								opacity: flake.opacity,
								animationDuration: `${flake.duration}s`,
								animationDelay: `${flake.delay}s`,
								"--drift": `${flake.drift}px`,
							} as React.CSSProperties
						}
					/>
				))}
			</div>

			<div
				aria-hidden
				className="absolute inset-x-0 top-0 flex justify-around px-2"
			>
				{Array.from({ length: 18 }, (_, i) => (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: static decoration
						key={i}
						className="bingo-bulb mt-2 h-3 w-3 rounded-full sm:h-4 sm:w-4"
						style={{
							backgroundColor: BULB_COLOURS[i % BULB_COLOURS.length],
							boxShadow: `0 0 12px 2px ${BULB_COLOURS[i % BULB_COLOURS.length]}`,
							animationDelay: `${(i % 3) * 0.5}s`,
						}}
					/>
				))}
			</div>

			<div className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-3 pt-14 pb-16 sm:px-6 sm:pt-20">
				<p className="text-xs uppercase tracking-[0.4em] text-[#FFC83D] sm:text-sm">
					top secret · do not forward
				</p>
				<h1 className="mt-2 text-center text-5xl font-bold leading-none sm:text-8xl">
					<span className="text-[#E5142B] [text-shadow:3px_3px_0_#FFF6E0]">
						X
					</span>
					mas{" "}
					<span className="inline-block -rotate-3 rounded-lg bg-[#FFC83D] px-3 text-[#0B3D2E]">
						Bingo
					</span>
				</h1>

				<div className="mt-5 flex items-center gap-3 text-sm sm:text-base">
					<span className="rounded-full border-2 border-[#FFF6E0] px-3 py-1">
						{count}/{SQUARES.length} spotted
					</span>
					{bingos > 0 && (
						<span className="rounded-full bg-[#E5142B] px-3 py-1 font-bold">
							{bingos} {bingos === 1 ? "line" : "lines"}
						</span>
					)}
				</div>

				{offline && (
					<p className="mt-3 rounded-md bg-[#E5142B] px-3 py-1 text-sm">
						Can't reach the North Pole. Changes may not be saved.
					</p>
				)}

				<div className="mt-6 grid w-full grid-cols-4 gap-2 sm:mt-8 sm:gap-4">
					{TILES.map((tile, i) => {
						const isChecked = Boolean(checked[tile.id]);
						const isWinning = winningSquares.has(i);
						return (
							<div
								key={tile.id}
								style={{ transform: `rotate(${tile.tilt}deg)` }}
							>
								<button
									type="button"
									aria-pressed={isChecked}
									onClick={() => toggle(tile.id)}
									className={cn(
										"relative flex aspect-square w-full select-none flex-col items-center justify-center overflow-hidden rounded-xl border-[3px] border-[#0B3D2E] p-1 text-center leading-tight shadow-[4px_4px_0_#04140F] transition-transform duration-150 active:scale-95 sm:rounded-2xl sm:p-3 sm:hover:-translate-y-1",
										isWinning && "bingo-win",
									)}
									style={{
										backgroundColor: tile.colour.bg,
										color: tile.colour.fg,
									}}
								>
									<span
										className={cn(
											"text-[0.62rem] font-bold uppercase tracking-wide transition-opacity sm:text-base",
											isChecked && "opacity-70",
										)}
									>
										{tile.lines.map((line) => (
											<span key={line} className="block">
												{line}
											</span>
										))}
									</span>

									{isChecked && (
										<span
											aria-hidden
											className="bingo-stamp absolute inset-[12%] flex items-center justify-center rounded-full border-[3px] border-dashed border-[#B3121F] bg-[#E5142B]/55 text-3xl text-[#FFF6E0] mix-blend-multiply sm:border-4 sm:text-6xl"
											style={
												{
													"--stamp-tilt": `${tile.stampTilt}deg`,
												} as React.CSSProperties
											}
										>
											★
										</span>
									)}
								</button>
							</div>
						);
					})}
				</div>

				{bingos > 0 && (
					<div className="bingo-wobble mt-10 rounded-2xl border-4 border-[#FFF6E0] bg-[#E5142B] px-8 py-4 text-center shadow-[6px_6px_0_#04140F]">
						<p className="text-4xl font-bold uppercase tracking-widest sm:text-6xl">
							{blackout ? "Full house!" : "Bingo!"}
						</p>
						<p className="mt-1 text-sm text-[#FFC83D] sm:text-base">
							{blackout
								? "Every single one. What a Christmas."
								: "Ho ho ho, someone owes a round."}
						</p>
					</div>
				)}

				<p className="mt-10 text-center text-xs text-[#FFF6E0]/60">
					Tap a square when it happens. Everyone sees the same card.
				</p>
			</div>
		</main>
	);
}
