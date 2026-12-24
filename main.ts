// BotArena sealed-bid delivery duel — deterministic bidding strategy.
//
// How it chooses a bid (short note):
// Cost is 3 points per capacity unit, so the cheapest valid bid for an
// order of size s is 3*s+1, and no bid may exceed the price ceiling or
// use capacity the bot no longer has; where no valid bid exists
// (ceiling <= 3*s, or size > capacity left) it passes.
// Capacity (24 units for 30 orders) is the scarce resource, so early in
// the duel it only contests orders whose headroom above the cheapest
// valid bid is at least 3 points per capacity unit, and it keeps a
// reserve while capacity is tight unless the headroom is large. When it
// bids, it asks the cheapest valid bid plus 70% of the headroom (plus 1
// from seat 1, which wins equal bids, so it can ask one point more),
// never above the ceiling. From order 24 the reserve rules drop away:
// leftover capacity is worthless after order 30, so any valid order is
// worth contesting. Every choice is a pure function of the moment's
// five numbers — no randomness, no clock, no state between lines — so
// two runs on the same input write identical bytes. This variant was
// picked over an always-bid value-density greedy by local simulation
// against floor, ceiling, pacer, fixed-seed random and big-orders-only
// reference bots (see simulate.js).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function move(order: number, size: number, ceiling: number, capacity: number, seat: number): string {
  const floor = 3 * size + 1; // cheapest bid above cost
  if (size > capacity || floor > ceiling) return "pass"; // no valid bid exists
  const headroom = ceiling - floor;
  if (order < 24 && headroom < 3 * size) return "pass"; // thin margin: save capacity
  if (order < 26 && capacity < 2 * size && headroom < 10) return "pass"; // keep a reserve
  let bid = floor + Math.round(headroom * 0.7) + (seat === 1 ? 1 : 0);
  if (bid > ceiling) bid = ceiling;
  if (bid < floor) bid = floor;
  return String(bid);
}

const inputDir = "/input";
const file = readdirSync(inputDir).find((name) => name.endsWith(".in"));
if (!file) throw new Error("no input file");
const lines = readFileSync(join(inputDir, file), "utf8").trim().split("\n");
const n = Number(lines[0]);
const answers: string[] = [];
for (let i = 0; i < n; i++) {
  const parts = lines[i + 1].trim().split(/\s+/).map(Number);
  answers.push(move(parts[0], parts[1], parts[2], parts[3], parts[4]));
}
writeFileSync(join("/output", file.replace(/\.in$/, ".out")), answers.join("\n") + "\n");
