// Local simulation: two candidate strategies vs simple reference bots.
// Deterministic LCG orders; 30 orders, seats swapped, profit = bid - 3*size.
function lcg(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function orders(seed) {
  const r = lcg(seed); const o = [];
  for (let i = 0; i < 30; i++) o.push({ size: 1 + Math.floor(r() * 5), ceiling: 8 + Math.floor(r() * 21) });
  return o;
}
const valid = (b, size, ceil, cap) => b !== null && b > 3 * size && b <= ceil && size <= cap;

// Candidate A: value-density greedy — always bid when valid, shade by
// headroom density, capacity scarcity, orders left, seat tie priority.
function candA(p) {
  return (order, size, ceil, cap, seat) => {
    const floor = 3 * size + 1;
    if (size > cap || floor > ceil) return null;
    const head = ceil - floor;
    const left = 31 - order;
    const scarcity = Math.max(0, (left * 3 - cap) / (left * 3)); // 0 plentiful..1 scarce
    const density = head / size;
    let shade = Math.round(head * (p.base + p.scarce * scarcity) + (density >= p.dense ? p.denseBonus : 0));
    if (seat === 1) shade += p.seat1; // seat 1 wins ties: can ask 1 more
    if (order >= 26 && cap >= size * 2) shade = Math.min(shade, p.lateCap); // spend leftover capacity
    return Math.min(ceil, floor + Math.max(0, shade));
  };
}
// Candidate B: margin-threshold conservative — pass thin orders, ask a
// fixed margin share of headroom, preserve capacity for richer orders.
function candB(p) {
  return (order, size, ceil, cap, seat) => {
    const floor = 3 * size + 1;
    if (size > cap || floor > ceil) return null;
    const head = ceil - floor;
    if (head / size < p.minDensity && order < 24) return null;
    if (cap < size * 2 && head < p.reserveHead && order < 26) return null;
    let shade = Math.round(head * p.share) + (seat === 1 ? 1 : 0);
    return Math.min(ceil, floor + Math.max(0, shade));
  };
}
const refs = {
  floor: (o, s, c, cap) => (s <= cap && 3 * s + 1 <= c ? 3 * s + 1 : null),
  ceiling: (o, s, c, cap) => (s <= cap && 3 * s < c ? c : null),
  pacer: (o, s, c, cap) => {
    if (s > cap || 3 * s + 1 > c) return null;
    const left = 31 - o; const ratio = cap / (left * 3);
    return Math.min(c, 3 * s + 1 + Math.round((c - 3 * s - 1) * (ratio > 1 ? 0.1 : 0.5)));
  },
  randomFixed: (() => { const r = lcg(42); return (o, s, c, cap) => (s <= cap && 3 * s + 1 <= c ? 3 * s + 1 + Math.floor(r() * (c - 3 * s)) : null); })(),
  bigOnly: (o, s, c, cap) => (s >= 3 && s <= cap && 3 * s + 1 <= c ? 3 * s + 2 <= c ? 3 * s + 2 : 3 * s + 1 : null),
};
function duel(me, opp, ords, mySeat) {
  let myCap = 24, opCap = 24, myProfit = 0, opProfit = 0;
  ords.forEach(({ size, ceiling }, i) => {
    const order = i + 1;
    const mb = me(order, size, ceiling, myCap, mySeat);
    const ob = opp(order, size, ceiling, opCap, 3 - mySeat);
    const mv = valid(mb, size, ceiling, myCap), ov = valid(ob, size, ceiling, opCap);
    let iWin = false, oWin = false;
    if (mv && ov) { if (mb < ob || (mb === ob && mySeat === 1)) iWin = true; else oWin = true; }
    else if (mv) iWin = true; else if (ov) oWin = true;
    if (iWin) { myCap -= size; myProfit += mb - 3 * size; }
    if (oWin) { opCap -= size; opProfit += ob - 3 * size; }
  });
  return { myProfit, opProfit };
}
function evaluate(fn, seeds = 400) {
  let wins = 0, games = 0, diff = 0, profit = 0;
  for (const [name, opp] of Object.entries(refs)) {
    for (let seed = 1; seed <= seeds; seed++) {
      const ords = orders(seed * 7919);
      for (const seat of [1, 2]) {
        // fresh randomFixed per game would need reset; acceptable: shared stream
        const r = duel(fn, opp, ords, seat);
        games++; diff += r.myProfit - r.opProfit; profit += r.myProfit;
        if (r.myProfit > r.opProfit) wins++;
      }
    }
  }
  return { winRate: +(100 * wins / games).toFixed(1), avgDiff: +(diff / games).toFixed(2), avgProfit: +(profit / games).toFixed(2), games };
}
// grid-search A lightly, then compare best A vs B variants
let bestA = null;
for (const base of [0, 0.1, 0.2, 0.3])
  for (const scarce of [0, 0.3, 0.6])
    for (const seat1 of [0, 1]) {
      const p = { base, scarce, seat1, dense: 3, denseBonus: 1, lateCap: 1 };
      const r = evaluate(candA(p), 200);
      if (!bestA || r.avgDiff > bestA.r.avgDiff) bestA = { p, r };
    }
console.log('bestA params', JSON.stringify(bestA.p), JSON.stringify(evaluate(candA(bestA.p))));
for (const p of [
  { minDensity: 1, reserveHead: 6, share: 0.3 },
  { minDensity: 2, reserveHead: 8, share: 0.5 },
  { minDensity: 0.5, reserveHead: 4, share: 0.15 },
]) console.log('candB', JSON.stringify(p), JSON.stringify(evaluate(candB(p))));
let bestB = null;
for (const minDensity of [1.5, 2, 2.5, 3])
  for (const reserveHead of [6, 8, 10])
    for (const share of [0.4, 0.5, 0.6, 0.7]) {
      const p = { minDensity, reserveHead, share };
      const r = evaluate(candB(p), 200);
      if (!bestB || r.avgDiff > bestB.r.avgDiff) bestB = { p, r };
    }
console.log('bestB params', JSON.stringify(bestB.p), JSON.stringify(evaluate(candB(bestB.p))));
for (const [name, opp] of Object.entries(refs)) {
  let wins = 0, games = 0, diff = 0;
  const fn = candB(bestB.p);
  for (let seed = 1; seed <= 400; seed++) for (const seat of [1, 2]) {
    const r = duel(fn, opp, orders(seed * 7919), seat);
    games++; diff += r.myProfit - r.opProfit; if (r.myProfit > r.opProfit) wins++;
  }
  console.log('bestB vs', name, JSON.stringify({ winRate: +(100 * wins / games).toFixed(1), avgDiff: +(diff / games).toFixed(2) }));
}
console.log('floor-baseline', JSON.stringify(evaluate(refs.floor)));
