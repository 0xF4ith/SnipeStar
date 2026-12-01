#!/usr/bin/env node
// SnipeStar — run the demo night in your terminal.
// usage: node sim.js [seed] [bankroll]     e.g. node sim.js 11 127.30
const SW = require('./engine.js');
const seed = +(process.argv[2] || 11), bank = +(process.argv[3] || SW.RULES.bankroll);
SW.RULES.bankroll = bank;
const st = SW.run(seed);
const S0 = SW.SESSION.start;
const hm = (m) => { const t = (S0 + m) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const usd = (v) => (v < 0 ? '-' : '') + '$' + Math.abs(v).toFixed(2);
const C = { y: '\x1b[38;5;221m', r: '\x1b[38;5;204m', c: '\x1b[38;5;87m', p: '\x1b[38;5;213m', v: '\x1b[38;5;141m', d: '\x1b[2m', x: '\x1b[0m' };
const TAG = { buy: ['SNIPED', C.c], sell: ['MISSION PASSED', C.y], stop: ['WASTED', C.r], block: ['BUSTED', C.r], dupe: ['DOUBLE KILLED', C.v], list: ['SPOTTED', C.v], start: ['CREW ONLINE', C.p], end: ['ALL CLEAR', C.p] };

console.log(`${C.p}★ SnipeStar${C.x} · gta-coin sniper · heist crew · claude · ${C.y}DEMO · simulated market${C.x} · seed ${seed}\n`);
for (const f of st.feed) {
  const [tag, col] = TAG[f.kind] || ['NOTE', C.d];
  const pnl = f.pnl != null ? `  ${f.pnl >= 0 ? C.y + '+' : C.r}${usd(f.pnl)}${C.x}` : '';
  console.log(`${C.d}${hm(f.m)}${C.x}  ${col}${tag.padEnd(15)}${C.x}${f.text.padEnd(30)}${C.d}${f.why || ''}${C.x}${pnl}`);
}
console.log(`\n${C.p}${hm(SW.SESSION.minutes)} · all jobs closed · flat${C.x}`);
console.log(`  ${usd(bank)} -> ${C.y}${usd(st.final)}${C.x}  (x${(st.final / bank).toFixed(1)})`);
console.log(`  ${st.trades.length} jobs · ${st.wins} passed / ${st.losses} wasted · ${st.blocked} rugs busted · ${st.dupes} double orders killed`);
for (const [k, v] of Object.entries(st.perCoin)) console.log(`  $${k.padEnd(9)} ${String(v.trades).padStart(2)} jobs  ${v.wins}W  ${v.pnl >= 0 ? C.y + '+' : C.r}${usd(v.pnl)}${C.x}`);
