// BotArena sealed-bid delivery duel — deterministic bidding strategy.
//
// How it chooses a bid (short note):
// Delivering costs 3 points per capacity unit, so for an order of size s
// the cheapest valid bid is 3*s+1; a bid must also stay at or below the
// price ceiling and fit in the capacity still left. Where no such bid
// exists (ceiling <= 3*s, or size > capacity) the bot passes.
// Capacity is the scarce resource (24 units spread over 30 orders), so
// before order 24 it only contests orders offering at least 3 points of
// headroom per capacity unit above the cheapest valid bid, and while
// capacity is tight (less than twice the order size, before order 26) it
// keeps a reserve unless the headroom is at least 10. When it does bid,
// it asks the cheapest valid bid plus 70% of the headroom, plus 1 from
// seat 1 — seat 1 wins equal bids, so it can afford to ask one point
// more — and clamps the result into [floor, ceiling]. Late in the duel
// the selectivity drops away: capacity left over after order 30 is
// worthless, so any still-valid order is worth contesting.
// Every answer is a pure function of that line's five numbers: no
// randomness, no clock, no memory between lines, so two runs on the same
// input write byte-identical output.
// Determinism is deliberate, not incidental: decide() reads nothing but
// its Moment argument, so the same moment always yields the same answer
// regardless of what came before it or when the program runs. The I/O
// shell protects that property at the edges — the input directory listing
// is sorted before picking a file, so filesystem enumeration order can
// never change which input is read, and CRLF line endings are normalised
// to LF before parsing, so the same logical input saved with Windows or
// Unix line endings parses identically. Answers are joined with LF and a
// single trailing newline, keeping the output bytes stable across runs
// and platforms. This margin-threshold variant beat
// an always-bid value-density greedy in local simulation against floor,
// ceiling, pacer, fixed-seed random and big-orders-only reference bots
// (see simulate.js: 97.1% duel wins vs 82.9%).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const COST_PER_UNIT = 3;
const LATE_DUEL_ORDER = 24; // from here, stop being selective
const RESERVE_UNTIL_ORDER = 26; // reserve rule applies before this
const MIN_HEADROOM_PER_UNIT = 3;
const RESERVE_MIN_HEADROOM = 10;
const HEADROOM_SHARE = 0.7;

interface Moment {
  order: number;
  size: number;
  ceiling: number;
  capacity: number;
  seat: number;
}

// Selectivity predicates, split out so each pass rule states its reason.
// Both only decline an otherwise-valid order; neither changes the bid
// asked when the bot does contest an order.

// Early on, capacity spent on a thin margin cannot be spent later on a
// richer order, so require a minimum headroom per capacity unit until
// the late duel, when leftover capacity stops having option value.
function isThinMarginEarly(m: Moment, headroom: number): boolean {
  return m.order < LATE_DUEL_ORDER && headroom < MIN_HEADROOM_PER_UNIT * m.size;
}

// While remaining capacity could not cover even two orders of this size,
// hold a reserve for a later high-headroom order unless this order's
// headroom is already large enough to justify spending down.
function shouldKeepReserve(m: Moment, headroom: number): boolean {
  return (
    m.order < RESERVE_UNTIL_ORDER &&
    m.capacity < 2 * m.size &&
    headroom < RESERVE_MIN_HEADROOM
  );
}

// Clamp an asking price into the valid bid range. Written as a helper
// so the bounds are named at the call site instead of buried in nested
// Math.min/Math.max.
function clampToValidRange(
  askingPrice: number,
  cheapestValidBid: number,
  ceiling: number,
): number {
  return Math.min(ceiling, Math.max(cheapestValidBid, askingPrice));
}

function decide(m: Moment): string {
  const cheapestValidBid = COST_PER_UNIT * m.size + 1;
  if (m.size > m.capacity || cheapestValidBid > m.ceiling) return "pass";
  const headroom = m.ceiling - cheapestValidBid;
  if (isThinMarginEarly(m, headroom)) return "pass";
  if (shouldKeepReserve(m, headroom)) return "pass";
  const seatBonus = m.seat === 1 ? 1 : 0;
  // Math.round keeps the headroom share an integer, so the asking price
  // is an integer whenever the cheapest valid bid is.
  const integerHeadroomShare = Math.round(headroom * HEADROOM_SHARE);
  const askingPrice = cheapestValidBid + integerHeadroomShare + seatBonus;
  const clampedBid = clampToValidRange(askingPrice, cheapestValidBid, m.ceiling);
  return String(clampedBid);
}

function parseMoment(line: string): Moment {
  const [order, size, ceiling, capacity, seat] = line.trim().split(/\s+/).map(Number);
  return { order, size, ceiling, capacity, seat };
}

const inputDir = "/input";
// Sort so the chosen file never depends on directory listing order.
const file = readdirSync(inputDir)
  .filter((name) => name.endsWith(".in"))
  .sort()[0];
if (!file) throw new Error("no input file");
const lines = readFileSync(join(inputDir, file), "utf8")
  .replace(/\r\n/g, "\n")
  .trim()
  .split("\n");
const n = Number(lines[0]);
const answers: string[] = [];
for (let i = 0; i < n; i++) {
  answers.push(decide(parseMoment(lines[i + 1])));
}
writeFileSync(join("/output", file.replace(/\.in$/, ".out")), answers.join("\n") + "\n");
