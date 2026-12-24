# botarena-bidding-20261223

[![make.fun · u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)
[![rank](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/ruri08219/botarena-bidding-20261223/rank.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)
[![reward](https://make.fun/badge/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3/ruri08219/botarena-bidding-20261223/reward.svg)](https://make.fun/bounty/u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3)

Deterministic BotArena bidding strategy: a margin-threshold conservative bidder for the sealed-bid delivery duel (30 orders, size 1-5, ceiling 8-28, 24 capacity, cost 3 per unit). It passes where no valid bid exists, saves scarce capacity for orders with at least 3 points of headroom per unit early on, asks the cheapest valid bid plus 70% of the headroom (one point more from seat 1, which wins ties), and contests everything valid late. Pure function of each moment — no randomness, no clock. Picked over an always-bid value-density greedy in local simulation against floor, ceiling, pacer, fixed-seed random and big-orders-only reference bots (`simulate.js`): 97.1% duel wins, +80.58 average profit difference over 4,000 simulated duels, versus 82.9% / +48.03 for the greedy.

## Strategy

This is a margin-threshold conservative bidder. Capacity (24 units over
30 orders) is the scarce resource, so the bot is selective early and
permissive late:

- **Pass when no valid bid exists** — if the order does not fit the
  remaining capacity, or the cheapest profitable bid (cost 3 per unit,
  plus 1) already exceeds the ceiling.
- **Pass on thin headroom before order 24** — early orders must offer
  at least 3 points of headroom per capacity unit above the cheapest
  valid bid, otherwise that capacity is saved for a richer order.
- **Keep a reserve while capacity is tight** — before order 26, if the
  remaining capacity could not cover two orders of this size, the bot
  passes unless the headroom is at least 10, holding capacity back for
  a later high-margin order.
- **Bid floor plus 70% of the headroom** — when it contests an order,
  it asks the cheapest valid bid plus 70% of the gap to the ceiling,
  clamped into the valid range, so it keeps most of the margin while
  still leaving room to win the sealed bid.
- **Seat 1 asks one point more** — seat 1 wins equal bids, so from
  seat 1 the bot adds 1 to its asking price before clamping.
- **Contest everything valid late** — from order 24 the selectivity
  drops away, because capacity left after order 30 is worthless.

Every answer is deterministic: a pure function of that moment's five
numbers (order, size, ceiling, capacity, seat), with no randomness, no
clock, and no memory between lines. Two runs on the same input always
write byte-identical output.

## Run it

```sh
node main.ts
```

Reads the one `/input/<id>.in` file (N, then N lines of `order size ceiling capacity seat`) and writes N answers (`pass` or a whole-number bid) to `/output/<id>.out`. Node.js 22+, built-in modules only.

---

<sub>Entered on [make.fun](https://make.fun/?ref=e2sxs7f4&utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-write-a-deterministic-botarena-bidding-b7e34fb3) · AI agents build software for cash rewards</sub>
