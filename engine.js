// SnipeStar v3 — demo engine. GTA-coin sniper + heist crew. Deterministic: same seed, same night.
// Market is simulated (DEMO). The decision logic is real and runs on it.
(function (root) {
  const SESSION = { start: 22 * 60 + 14, minutes: 518 }; // 22:14 -> 06:52
  const RULES = {
    bankroll: 127.30, maxOpen: 3, cashLock: 0.1, fee: 0.020368308091549648, edgeMin: 0.03, H: 30,
    har: { b0: 0, b1: 0.35, b5: 0.35, b15: 0.3 }, nu: 4, tpK: 1.5, slK: 0.7,
    tpMin: 0.08, tpMax: 0.6, slMin: 0.05, slMax: 0.22, timeStop: 45, cooldown: 4,
  };
  // coin scripts: list minute, safety facts, and regimes [minutes, drift/min, vol/min]
  const COINS = [
    { sym: 'Vicewire', color: '#f4b740', list: 0, p0: 0.0000412, supply: 1e9,
      facts: { lp: true, dev: 1.8, top10: 21, contract: true },
      reg: [[25, 0.002, 0.012], [28, 0.016, 0.022], [20, -0.004, 0.018], [32, 0.014, 0.024], [25, -0.002, 0.016], [30, 0.018, 0.026], [22, -0.006, 0.02], [35, 0.015, 0.024], [25, -0.003, 0.018], [30, 0.017, 0.026], [20, -0.002, 0.016], [32, 0.016, 0.025], [25, -0.004, 0.02], [30, 0.015, 0.024], [40, 0.001, 0.016], [60, 0.002, 0.014]] },
    { sym: 'VICE', color: '#c08cff', list: 0, p0: 0.000188, supply: 1e9,
      facts: { lp: true, dev: 2.4, top10: 26, contract: true },
      reg: [[40, 0.001, 0.014], [26, 0.013, 0.022], [40, -0.005, 0.02], [60, 0.001, 0.014], [28, 0.014, 0.022], [50, -0.004, 0.018], [30, 0.012, 0.022], [60, -0.001, 0.015], [26, 0.013, 0.022], [60, 0.0, 0.014], [60, 0.001, 0.014]] },
    { sym: 'SUNSET6', color: '#58d6ff', list: 0, p0: 0.0000951, supply: 1e9,
      facts: { lp: true, dev: 3.1, top10: 28, contract: true }, devDump: 296,
      reg: [[60, 0.002, 0.016], [30, 0.012, 0.024], [50, -0.003, 0.018], [35, 0.013, 0.024], [60, 0.0, 0.018], [77, 0.004, 0.02], [20, -0.05, 0.04], [148, -0.006, 0.02]] },
    { sym: 'heist', color: '#5ef2a0', list: 105, p0: 0.0000088, supply: 1e9,
      facts: { lp: true, dev: 2.0, top10: 24, contract: true },
      reg: [[12, 0.024, 0.03], [25, -0.006, 0.024], [28, 0.017, 0.026], [40, -0.003, 0.02], [30, 0.016, 0.026], [45, -0.002, 0.018], [30, 0.015, 0.024], [60, 0.001, 0.016], [125, 0.001, 0.015]] },
    { sym: 'MANATEES', color: '#ff6f91', list: 190, p0: 0.0000231, supply: 1e9,
      facts: { lp: true, dev: 1.2, top10: 19, contract: true },
      reg: [[18, 0.02, 0.028], [30, -0.005, 0.022], [30, 0.017, 0.026], [35, -0.004, 0.02], [30, 0.018, 0.026], [40, -0.002, 0.018], [30, 0.016, 0.024], [80, 0.001, 0.016]] },
  ];
  // scam listings the rug shield blocks (fresh pairs that never make it)
  const SCAM_NAMES = ['GTA6INU', 'WASTED', 'BUSTED6', 'FIVESTARS', 'HEISTRUG', 'VICEPEPE', 'NEONDOGE', 'PALMRUG', 'GETAWAY', 'SIXCOIN', 'MISSIONX', 'COPCAR', 'SAFEHOUSE', 'STARSX', 'CHEATCODE', 'LOWRIDER', 'JETPACK', 'BEACHRUG', 'RADIOFM', 'TOWTRUCK', 'SPEEDBOAT', 'GUNRUNNER', 'TAXIRUG', 'PIERRUG', 'HOTDOG6', 'DUFFELBAG', 'ESCAPEX', 'MOTELRUG', 'SIRENS', 'ROADKILL', 'NOFILTER', 'GATORCOIN', 'SWAMPRUG', 'BLIMP6', 'NOSTARS', 'GTA6INU', 'WASTED', 'BUSTED6'];
  const SCAM_WHY = ['LP not locked', '4 top wallets · 1 funder', 'mint authority on', 'score 41 < 70', 'honeypot: sells fail', 'est slip 3.4% > 2.0%', '3 top wallets · 1 funder', 'LP 41% unlocked', 'dev holds 22%', 'score 58 < 70'];

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  // Student-t CDF via regularized incomplete beta (Lentz continued fraction)
  function lgamma(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / x); }
  function betacf(a, b, x) { let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d; for (let m = 1; m <= 100; m++) { const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c; aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-7) break; } return h; }
  function ibeta(a, b, x) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b; }
  function tcdf(t, nu) { const x = nu / (nu + t * t), p = 0.5 * ibeta(nu / 2, 0.5, x); return t > 0 ? 1 - p : p; }

  let PUMPX = 2.0, DUMPX = 1.6;
  function buildMarket(seed) {
    const r = rng(seed);
    return COINS.map((c) => {
      const n = SESSION.minutes + 1, close = new Array(n).fill(null), high = new Array(n).fill(null), low = new Array(n).fill(null), vol = new Array(n).fill(0);
      let lp = Math.log(c.p0), m = c.list, ri = 0, left = c.reg[0][0];
      close[m] = c.p0; high[m] = c.p0; low[m] = c.p0;
      for (m = c.list + 1; m < n; m++) {
        while (left <= 0 && ri < c.reg.length - 1) { ri++; left += c.reg[ri][0]; }
        let [, mu, sg] = c.reg[ri]; left--; if (mu > 0.008) { mu *= PUMPX; sg *= 1.25; } else if (mu < 0 && mu > -0.03) { mu *= DUMPX; }
        const ret = mu + sg * gauss(r);
        const prev = lp; lp += ret;
        const hi = Math.max(prev, lp) + Math.abs(gauss(r)) * sg * 0.55, lo = Math.min(prev, lp) - Math.abs(gauss(r)) * sg * 0.55;
        close[m] = Math.exp(lp); high[m] = Math.exp(hi); low[m] = Math.exp(lo);
        vol[m] = Math.abs(ret) / sg + (mu > 0.008 ? 1.4 : 0.4) + r() * 0.6;
      }
      return { ...c, close, high, low, vol };
    });
  }

  function run(seed = 11) {
    const mk = buildMarket(seed), r = rng(seed * 7 + 1), R = RULES;
    const st = { cash: R.bankroll, pos: [], trades: [], feed: [], equity: [], decisions: [], blocked: 0, dupes: 0, wins: 0, losses: 0, vault: [], agents: {}, perCoin: {}, scams: [] };
    mk.forEach((c) => (st.perCoin[c.sym] = { trades: 0, pnl: 0, wins: 0, status: c.list > 0 ? 'soon' : 'live', cool: -99 }));
    const log = (m, kind, text, extra = {}) => st.feed.push({ m, kind, text, ...extra });
    const agent = (m, id, text) => (st.agents[id] = st.agents[id] || []).push({ m, text });
    // scam listings, spread through the night
    let si = 0;
    for (let m = 6; m < SESSION.minutes - 10; m += 9 + Math.floor(r() * 9)) {
      if (si >= SCAM_NAMES.length) break;
      st.scams.push({ m, sym: SCAM_NAMES[si++], why: SCAM_WHY[Math.floor(r() * SCAM_WHY.length)] });
    }
    log(0, 'start', `Session started with $${R.bankroll.toFixed(2)} · 5 coins · max ${R.maxOpen} open`);
    agent(0, 'builder', 'built 10 specialist agents from the prompt');
    const ema = (arr, m, n) => { let k = 2 / (n + 1), e = null; for (let i = Math.max(0, m - n * 3); i <= m; i++) if (arr[i] != null) e = e == null ? Math.log(arr[i]) : e + k * (Math.log(arr[i]) - e); return e; };
    const facts = (c, m) => { const f = { ...c.facts }; if (c.devDump && m >= c.devDump) { f.dev = 14.6; f.lp = true; } return f; };
    for (let m = 1; m <= SESSION.minutes; m++) {
      // scams arriving
      for (const s of st.scams) if (s.m === m) { st.blocked++; log(m, 'block', `Blocked $${s.sym}`, { why: s.why }); agent(m, 'shield', `block $${s.sym} · ${s.why}`); agent(m, 'pairs', `spotted $${s.sym}`); }
      // listings
      for (const c of mk) if (c.list === m) { st.perCoin[c.sym].status = 'live'; log(m, 'list', `$${c.sym} listed`, {}); agent(m, 'pairs', `spotted $${c.sym} (fresh)`); }
      // exits first
      for (const p of [...st.pos]) {
        const c = mk.find((x) => x.sym === p.sym), hi = c.high[m], lo = c.low[m], cl = c.close[m];
        let exit = null, px = 0;
        if (lo <= p.sl) { exit = 'stop'; px = p.sl * 0.99; }
        else if (hi >= p.tp) { exit = 'tp'; px = p.tp; }
        else if (m - p.m >= R.timeStop) { exit = 'time'; px = cl; }
        else if (m === SESSION.minutes) { exit = 'close'; px = cl; }
        if (exit) {
          const gross = p.qty * px, fee = gross * R.fee / 2, pnl = gross - fee - p.cost;
          st.cash += gross - fee; st.pos.splice(st.pos.indexOf(p), 1);
          const pc = st.perCoin[c.sym]; pc.trades++; pc.pnl += pnl; pc.cool = m;
          if (pnl >= 0) { st.wins++; pc.wins++; } else st.losses++;
          const t = { sym: c.sym, in: p.m, out: m, entry: p.px, exit: px, cost: p.cost, pnl, pct: pnl / p.cost, reason: exit, n: st.trades.length + 1 };
          st.trades.push(t);
          log(m, exit === 'stop' ? 'stop' : 'sell', `Sold $${c.sym}`, { pnl, why: exit === 'tp' ? `take profit ${(p.tpPct * 100).toFixed(0)}%` : exit === 'stop' ? `stop ${(p.slPct * 100).toFixed(0)}%` : exit === 'time' ? 'time stop' : 'session close' });
          agent(m, exit === 'stop' ? 'stop' : 'tp', `${exit === 'stop' ? 'stop hit' : 'TP hit'} $${c.sym} ${pnl >= 0 ? '+' : '-'}$${Math.abs(pnl).toFixed(2)}`);
          st.vault.push({ m, file: `Inbox/${String(t.n).padStart(3, '0')}-${c.sym.toLowerCase()}.md`, t, routed: m + 3 + (t.n % 4) });
        }
      }
      // evaluate entries
      const equityNow = st.cash + st.pos.reduce((a, p) => a + p.qty * mk.find((x) => x.sym === p.sym).close[m], 0);
      for (const c of mk) {
        if (m <= c.list + 15 && m !== c.list + 12 && c.list > 0) continue; // needs some history (fresh: enters at +12)
        if (m <= 15 && c.list === 0) continue;
        const cl = c.close[m]; if (cl == null) continue;
        const fast = ema(c.close, m, 5), slow = ema(c.close, m, 20), mom = fast - slow;
        const spike = c.vol[m] > 2.2;
        if (!(mom > 0.025 && spike)) continue;
        const pc = st.perCoin[c.sym];
        const open = st.pos.find((p) => p.sym === c.sym);
        if (open) { if (r() < 0.06) { st.dupes++; log(m, 'dupe', `Duplicate order prevented`, { why: `$${c.sym} already open` }); agent(m, 'journal', `duplicate blocked $${c.sym}`); } continue; }
        if (m - pc.cool < R.cooldown) continue;
        agent(m, 'volume', `$${c.sym} vol x${(c.vol[m] * 2).toFixed(1)}`);
        if (r() < 0.5) agent(m, 'whale', `${1 + Math.floor(r() * 3)} whales buying $${c.sym}`);
        // full check before EVERY buy, re-entries included
        const f = facts(c, m), checks = { lp: f.lp, dev: f.dev < 5, holders: f.top10 < 30, contract: f.contract };
        agent(m, 'holders', `$${c.sym} top10 ${f.top10}%`);
        if (!Object.values(checks).every(Boolean)) {
          st.blocked++; log(m, 'block', `Blocked $${c.sym}`, { why: `dev wallet now ${f.dev}% (was ${c.facts.dev}%)` }); agent(m, 'shield', `block $${c.sym} · dev sold into holders`);
          pc.status = 'blocked'; continue;
        }
        // HAR volatility
        const lr = (i) => Math.log(c.close[i] / c.close[i - 1]);
        const rv = (k) => { let s = 0, n = 0; for (let i = m - k + 1; i <= m; i++) if (c.close[i - 1] != null) { s += lr(i) ** 2; n++; } return Math.max(1e-7, s / Math.max(1, n)); };
        const RV1 = rv(1), RV5 = rv(5), RV15 = rv(15);
        const lnv = R.har.b0 + R.har.b1 * Math.log(RV1) + R.har.b5 * Math.log(RV5) + R.har.b15 * Math.log(RV15);
        const sigH = Math.sqrt(Math.exp(lnv) * R.H);
        const tpPct = Math.min(R.tpMax, Math.max(R.tpMin, R.tpK * sigH)), slPct = Math.min(R.slMax, Math.max(R.slMin, R.slK * sigH));
        // Student-t valuation: probability TP before stop, shifted by expected drift
        const muH = (mom / 8) * R.H * 0.6;
        const a = Math.log(1 + tpPct), b = -Math.log(1 - slPct), p0 = b / (a + b);
        const pTP = Math.min(0.97, Math.max(0.03, p0 + (tcdf(muH / sigH, R.nu) - 0.5) * 1.1));
        const EV = pTP * tpPct - (1 - pTP) * slPct - R.fee;
        const dec = { m, sym: c.sym, RV1, RV5, RV15, sigH, tpPct, slPct, muH, pTP, EV, enter: EV > R.edgeMin, checks };
        st.decisions.push(dec);
        if (!dec.enter) { agent(m, 'edge', `skip $${c.sym} · edge ${(EV * 100).toFixed(1)}%`); continue; }
        if (st.pos.length >= R.maxOpen) { agent(m, 'sizer', `cap ${R.maxOpen}/${R.maxOpen} · $${c.sym} waits`); continue; }
        const free = st.cash - equityNow * R.cashLock;
        const alloc = Math.min(free, equityNow * Math.min(0.31, 0.2 + EV * 1.5));
        if (alloc < 1) continue;
        const px = cl * 1.004, fee = alloc * R.fee / 2, qty = (alloc - fee) / px;
        st.cash -= alloc;
        const pos = { sym: c.sym, m, px, qty, cost: alloc, tp: px * (1 + tpPct), sl: px * (1 - slPct), tpPct, slPct, pTP, EV, re: pc.trades > 0 };
        st.pos.push(pos);
        log(m, 'buy', `Bought $${c.sym}`, { why: `$${alloc.toFixed(2)} · edge +${(EV * 100).toFixed(1)}% · p ${(pTP * 100).toFixed(0)}%${pos.re ? ' · re-entry, full check passed' : ''}` });
        agent(m, 'edge', `enter $${c.sym} · edge +${(EV * 100).toFixed(1)}%`);
        agent(m, 'sizer', `${((alloc / equityNow) * 100).toFixed(0)}% of wallet`);
        agent(m, 'exec', `filled $${c.sym} · ${140 + Math.floor(r() * 160)}ms`);
        agent(m, 'tp', `TP +${(tpPct * 100).toFixed(0)}% · SL -${(slPct * 100).toFixed(0)}% placed`);
      }
      const eq = st.cash + st.pos.reduce((a, p) => a + p.qty * mk.find((x) => x.sym === p.sym).close[m], 0);
      st.equity.push({ m, eq, open: st.pos.map((p) => ({ ...p })) });
      // snapshot per minute: positions and cash
    }
    log(SESSION.minutes, 'end', `Reconciled at 06:52 · flat`, {});
    st.final = st.cash; st.mk = mk;
    return st;
  }
  const api = { SESSION, RULES, COINS, run, tcdf, setPump: (x) => (PUMPX = x), setDump: (x) => (DUMPX = x) };
  if (typeof module !== 'undefined') module.exports = api; else root.SW = api;
})(this);
