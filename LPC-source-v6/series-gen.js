// LPC rotating-partner schedule generator.
// Players carry a tier: 1 (strongest), 2, 3 (weakest). Every round each player gets a new partner,
// T1+T1 and T3+T3 teams are never formed, and matches are set so both teams have the same tier
// strength (T1=3, T2=2, T3=1) wherever the tier sizes allow it.
(function (root) {
  'use strict';
  const STR = { 1: 3, 2: 2, 3: 1 };

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, n) => Math.floor(r() * n);
  function shuffled(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = pick(r, i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // Tier sizes the pairing rule can handle: no tier-1 or tier-3 player left without a partner from another tier.
  function check(tiers) {
    const n = [0, 0, 0, 0]; tiers.forEach(t => n[t]++);
    const N = n[1] + n[2] + n[3];
    const errors = [];
    if (N < 4) errors.push('At least 4 players are needed.');
    if (n[1] > n[2] + n[3]) errors.push('Too many T1 players: T1 can be at most half of the players. Move ' + (n[1] - n[2] - n[3]) + ' T1 player(s) to T2.');
    if (n[3] > n[1] + n[2]) errors.push('Too many T3 players: T3 can be at most half of the players. Move ' + (n[3] - n[1] - n[2]) + ' T3 player(s) to T2.');
    return { ok: !errors.length, errors, counts: n, total: N, sitOut: N % 4 };
  }

  // Best set of teams and matches for one round, given how many of each tier play.
  // Returns matches as tier patterns [[ta1,ta2],[tb1,tb2]] or null when the pairing rule can't be met.
  function template(n1, n2, n3) {
    let best = null;
    for (let a = 0; a <= Math.min(n1, n3); a++) { // a = number of T1+T3 teams
      const t12 = n1 - a, t23 = n3 - a, rest2 = n2 - t12 - t23;
      if (t12 < 0 || t23 < 0 || rest2 < 0 || rest2 % 2) continue;
      const t22 = rest2 / 2;
      const teams = [];
      for (let i = 0; i < t12; i++) teams.push([1, 2]);
      for (let i = 0; i < a; i++) teams.push([1, 3]);
      for (let i = 0; i < t22; i++) teams.push([2, 2]);
      for (let i = 0; i < t23; i++) teams.push([2, 3]);
      if (teams.length % 2) continue;
      // Sorted by strength, adjacent pairing minimises total strength difference.
      const st = t => STR[t[0]] + STR[t[1]];
      teams.sort((x, y) => st(y) - st(x) || x[0] - y[0]);
      const matches = []; let diff = 0;
      for (let i = 0; i < teams.length; i += 2) { matches.push([teams[i], teams[i + 1]]); diff += Math.abs(st(teams[i]) - st(teams[i + 1])); }
      // Prefer level matches, then the most T1+T2 / T2+T3 partnerships (variety), i.e. fewest T2+T2.
      const score = diff * 100 + t22;
      if (!best || score < best.score) best = { score, diff, matches };
    }
    return best;
  }

  // Choose who sits out each round when the player count isn't a multiple of 4.
  function chooseSits(r, players, rounds, k) {
    const sits = []; const count = players.map(() => 0);
    for (let rd = 0; rd < rounds; rd++) {
      if (!k) { sits.push([]); continue; }
      let got = null;
      for (let tries = 0; tries < 200 && !got; tries++) {
        // Fewest sit-outs first, prefer T2 so the pairing rule keeps working, random among equals.
        const order = shuffled(r, players.map((p, i) => i)).sort((x, y) => count[x] - count[y] || (players[x].t === 2 ? 0 : 1) - (players[y].t === 2 ? 0 : 1));
        const cand = tries === 0 ? order.slice(0, k) : shuffled(r, order.slice(0, k + 3)).slice(0, k);
        const n = [0, 0, 0, 0]; players.forEach((p, i) => { if (!cand.includes(i)) n[p.t]++; });
        if (template(n[1], n[2], n[3])) got = cand;
      }
      if (!got) return null;
      got.forEach(i => count[i]++); sits.push(got);
    }
    return sits;
  }

  function buildRound(r, players, sit, tpl) {
    const byTier = { 1: [], 2: [], 3: [] };
    players.forEach((p, i) => { if (!sit.includes(i)) byTier[p.t].push(i); });
    for (const t of [1, 2, 3]) byTier[t] = shuffled(r, byTier[t]);
    return tpl.matches.map(([ta, tb]) => [byTier[ta[0]].pop(), byTier[ta[1]].pop(), byTier[tb[0]].pop(), byTier[tb[1]].pop()]);
  }

  function matchKind(players, m) { return [m.slice(0, 2), m.slice(2)].map(t => t.map(i => players[i].t).sort().join('')).sort().join('v'); }

  function cost(players, sched, order, waves) {
    const P = players.length, part = new Map(), opp = new Map(), kinds = players.map(() => new Map());
    const key = (a, b) => a < b ? a * P + b : b * P + a;
    const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    const kindTotals = new Map();
    for (const rd of sched) for (const m of rd) {
      inc(part, key(m[0], m[1])); inc(part, key(m[2], m[3]));
      for (const x of [m[0], m[1]]) for (const y of [m[2], m[3]]) inc(opp, key(x, y));
      const k = matchKind(players, m); m.forEach(p => inc(kinds[p], k));
    }
    let c = 0;
    for (const v of part.values()) if (v > 1) c += 1000 * (v - 1);
    for (const [k, v] of opp) {
      if (v > 1) {
        c += 10 * (v - 1) * (v - 1);
        const a = Math.floor(k / P), b = k % P;
        if (players[a].t === players[b].t && players[a].t !== 2) c += 30 * (v - 1);
      }
      const pv = part.get(k) || 0; if (v + pv > 2) c += 2 * (v + pv - 2);
    }
    // Spread match kinds evenly within each tier.
    const tierKinds = { 1: new Map(), 2: new Map(), 3: new Map() }, tierN = { 1: 0, 2: 0, 3: 0 };
    players.forEach((p, i) => { tierN[p.t]++; for (const [k, v] of kinds[i]) tierKinds[p.t].set(k, (tierKinds[p.t].get(k) || 0) + v); });
    players.forEach((p, i) => {
      for (const [k, tot] of tierKinds[p.t]) { const d = (kinds[i].get(k) || 0) - tot / tierN[p.t]; if (Math.abs(d) >= 1) c += 40 * (Math.abs(d) - 0.5); }
    });
    if (waves > 1) { // back-to-back: last wave of a round, then first wave of the next
      const b2b = players.map(() => 0), per = Math.ceil(sched[0].length / waves);
      for (let rd = 0; rd + 1 < sched.length; rd++) {
        const last = new Set(), first = new Set();
        order[rd].forEach((mi, pos) => { if (Math.floor(pos / per) === waves - 1) sched[rd][mi].forEach(p => last.add(p)); });
        order[rd + 1].forEach((mi, pos) => { if (Math.floor(pos / per) === 0) sched[rd + 1][mi].forEach(p => first.add(p)); });
        for (const p of last) if (first.has(p)) b2b[p]++;
      }
      for (const v of b2b) c += v + (v > 1 ? 50 * (v - 1) : 0);
    }
    return c;
  }

  // players: [{t:1|2|3}], options: {rounds, courts, seed, restarts, iterations}
  function generate(players, opt) {
    opt = Object.assign({ rounds: 6, courts: 2, restarts: 12, iterations: 30000 }, opt || {});
    const chk = check(players.map(p => p.t));
    if (!chk.ok) throw new Error(chk.errors.join(' '));
    const seed = opt.seed == null ? Math.floor(Math.random() * 2 ** 31) : opt.seed;
    let best = null;
    for (let rs = 0; rs < opt.restarts; rs++) {
      const r = rng(seed + rs * 7919);
      const sits = chooseSits(r, players, opt.rounds, chk.sitOut);
      if (!sits) throw new Error('Could not find a fair sit-out rotation for these tier sizes.');
      const tpls = sits.map(sit => { const n = [0, 0, 0, 0]; players.forEach((p, i) => { if (!sit.includes(i)) n[p.t]++; }); return template(n[1], n[2], n[3]); });
      const sched = sits.map((sit, rd) => buildRound(r, players, sit, tpls[rd]));
      const M = sched[0].length, waves = Math.ceil(M / opt.courts);
      const order = sched.map(rd => shuffled(r, rd.map((m, i) => i)));
      let cur = cost(players, sched, order, waves), T = 30;
      let keep = { c: cur, sched: sched.map(rd => rd.map(m => m.slice())), order: order.map(o => o.slice()) };
      for (let it = 0; it < opt.iterations; it++) {
        const rd = pick(r, sched.length), round = sched[rd];
        let undo;
        if (r() < 0.85 || waves < 2) {
          // swap two same-tier players inside the round
          const m1 = pick(r, round.length), s1 = pick(r, 4), p1 = round[m1][s1], t = players[p1].t;
          const cands = []; round.forEach((m, mi) => m.forEach((p, si) => { if (p !== p1 && players[p].t === t) cands.push([mi, si]); }));
          if (!cands.length) continue;
          const [m2, s2] = cands[pick(r, cands.length)];
          round[m1][s1] = round[m2][s2]; round[m2][s2] = p1;
          undo = () => { round[m2][s2] = round[m1][s1]; round[m1][s1] = p1; };
        } else {
          const o = order[rd], i = pick(r, o.length), j = pick(r, o.length);
          [o[i], o[j]] = [o[j], o[i]]; undo = () => { [o[i], o[j]] = [o[j], o[i]]; };
        }
        const nc = cost(players, sched, order, waves);
        if (nc <= cur || r() < Math.exp((cur - nc) / T)) {
          cur = nc;
          if (cur < keep.c) keep = { c: cur, sched: sched.map(rd => rd.map(m => m.slice())), order: order.map(o => o.slice()) };
        } else undo();
        T = Math.max(0.05, T * 0.9996);
      }
      if (!best || keep.c < best.c) best = Object.assign(keep, { sits, waves, diff: tpls.reduce((a, t) => a + t.diff, 0) });
    }
    // Output: rounds of matches with court and wave.
    const per = opt.courts;
    const rounds = best.sched.map((rd, ri) => ({
      sit: best.sits[ri].slice(),
      matches: best.order[ri].map((mi, pos) => ({ a: [rd[mi][0], rd[mi][1]], b: [rd[mi][2], rd[mi][3]], wave: Math.floor(pos / per), court: pos % per + 1 }))
    }));
    return { rounds, waves: best.waves, cost: best.c, seed, levelMatches: best.diff === 0 };
  }

  // Independent checks of a generated schedule.
  function verify(players, sched) {
    const issues = [], P = players.length, part = {}, opp = {}, games = players.map(() => 0);
    sched.rounds.forEach((rd, ri) => {
      const seen = players.map(() => 0);
      rd.sit.forEach(i => seen[i]++);
      rd.matches.forEach(m => {
        [...m.a, ...m.b].forEach(i => { seen[i]++; games[i]++; });
        for (const t of [m.a, m.b]) {
          const tt = t.map(i => players[i].t).sort().join('');
          if (tt === '11' || tt === '33') issues.push('Round ' + (ri + 1) + ': same-tier team ' + tt);
          const k = t.slice().sort((x, y) => x - y).join('-'); part[k] = (part[k] || 0) + 1;
        }
        for (const x of m.a) for (const y of m.b) { const k = [x, y].sort((p, q) => p - q).join('-'); opp[k] = (opp[k] || 0) + 1; }
      });
      seen.forEach((v, i) => { if (v !== 1) issues.push('Round ' + (ri + 1) + ': player ' + i + ' appears ' + v + ' times'); });
    });
    const repeatPartners = Object.entries(part).filter(([, v]) => v > 1).length;
    const repeatOpponents = Object.entries(opp).filter(([, v]) => v > 1).length;
    if (repeatPartners) issues.push(repeatPartners + ' repeated partnership(s)');
    return { ok: !issues.length, issues, games, repeatPartners, repeatOpponents };
  }

  const api = { generate, verify, check, template, STR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LPCGen = api;
})(typeof window !== 'undefined' ? window : this);
