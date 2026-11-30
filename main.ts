import { runBars } from './vendor/makefun-bars.ts';
/* Vol-Scaled True-Anchor Washout Sniper V169-24h: latch arming on a washout dip vs a true anchor, trough + rebound trigger, 3-stage one-chunk-per-bar entry, hard stop / TP / trailing exit, bar-1436 micro-buy insurance. */
const SYM0 = 'CBBTC';
const MIC = 1000000n;
const K_VOL = 3.8, OFF_NUM = 9921n, TP = 248n, SL = 145n, CHUNK = 188000000n, STAGES = 3, TWAIT = 8, REB = 20, TARM = 130n, TGIVE = 80n, COOL = 120, W0 = 60, W1 = 1350, INS_BAR = 1436, MICRO = 1500000n;
let sym = SYM0;
const closes: bigint[] = [];
let open0: bigint | null = null;
let armed = false, trough: bigint | null = null, troughBar = -1, entered = false, stage = 0, triggerBar = -1, pendId: string | null = null, pendStage = 0, exitPend: string | null = null, peak = 0n, shots = 0, lastExit = -10000, filledTrades = 0, prevHolding = false;
function num(x: bigint): number { return Number(x); }
function retBps(a: bigint, b: bigint): number { return (num(a) - num(b)) / num(b) * 10000; }
function sma(n: number): bigint { const k = Math.min(n, closes.length); let s = 0n; for (let j = closes.length - k; j < closes.length; j++) s += closes[j]; return s / BigInt(k); }
function maxClose(n: number): bigint { const k = Math.min(n, closes.length); let m = 0n; for (let j = closes.length - k; j < closes.length; j++) if (closes[j] > m) m = closes[j]; return m; }
function vol60(): number { const k = Math.min(120, closes.length - 1); let s = 0; for (let j = closes.length - k; j < closes.length; j++) { const r = retBps(closes[j], closes[j - 1]); s += r * r; } return Math.sqrt(s / k) * Math.sqrt(60); }
await runBars({
  onHello(state) { const s0 = state.hello.symbols[0]; if (s0) sym = s0.symbol; },
  onBatch(state, batch) {
    for (const f of batch.fills) {
      if (f.status === 'filled') filledTrades++;
      if (pendId !== null && f.client_id === pendId) { if (f.status === 'filled') stage = pendStage; pendId = null; }
      if (exitPend !== null && f.client_id === exitPend) { if (f.status === 'filled') { armed = false; trough = null; entered = false; stage = 0; triggerBar = -1; peak = 0n; lastExit = state.seq; } exitPend = null; }
    }
    const bar = batch.bars.find((b) => b.symbol === sym) ?? batch.bars[0];
    if (!bar) return [];
    const c = BigInt(bar.c);
    if (open0 === null) open0 = BigInt(bar.o);
    closes.push(c);
    const i = state.seq;
    if (state.warmingUp) return [];
    if (closes.length < 50) return [];
    const held = state.positions.get(sym);
    const val = held ? state.value(sym, held.qty) : 0n;
    const holding = !!held && held.qty > 0n && val >= MIC;
    if (!prevHolding && holding) peak = 0n;
    prevHolding = holding;
    if (held && held.qty > 0n && val < MIC) { if (exitPend === null) { exitPend = 'd' + i; return [{ side: 'sell', symbol: sym, qty: held.qty, max_slippage_bps: 100, client_id: exitPend }]; } return []; }
    if (holding && held) {
      const gain = (val - held.cost) * 10000n / held.cost;
      if (gain > peak) peak = gain;
      const exit = gain <= -SL || gain >= TP || (peak >= TARM && peak - gain >= TGIVE);
      if (exit) { if (pendId === null && exitPend === null) { exitPend = 'x' + i; return [{ side: 'sell', symbol: sym, qty: held.qty, max_slippage_bps: 100, client_id: exitPend }]; } return []; }
    }
    if (entered && stage < STAGES && pendId === null && exitPend === null) {
      if (i - triggerBar > 10) { entered = false; stage = 0; triggerBar = -1; armed = false; trough = null; }
      else if (state.cash >= CHUNK) { pendStage = stage + 1; pendId = 'c' + triggerBar + 's' + pendStage; return [{ side: 'buy', symbol: sym, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: pendId }]; }
    }
    if (!holding && !entered && i === INS_BAR && filledTrades === 0 && state.cash >= 2000000n) return [{ side: 'buy', symbol: sym, notional_quote_units: MICRO, max_slippage_bps: 30, client_id: 'ins1436' }];
    const a = sma(360), anchor = open0 !== null && open0 < a ? open0 : a, mx = maxClose(480), dropHi = (num(mx) - num(c)) / num(mx) * 10000, dynDip = Math.max(130, K_VOL * vol60());
    if (!armed && !entered && shots < 2 && i >= W0 && i <= W1 && i - lastExit >= COOL && dropHi >= dynDip && c * 10000n <= anchor * OFF_NUM) { armed = true; trough = c; troughBar = i; }
    if (armed && !entered && trough !== null) {
      if (c < trough) { trough = c; troughBar = i; }
      const r5 = retBps(c, closes[closes.length - 6]), r30 = retBps(c, closes[closes.length - 31]);
      if (!holding && shots < 2 && i >= W0 && i <= W1 && i - lastExit >= COOL && i - troughBar >= TWAIT && retBps(c, trough) >= REB && r5 > 0 && r30 >= -40 && state.cash >= CHUNK) { entered = true; stage = 0; triggerBar = i; shots++; pendStage = 1; pendId = 'c' + i + 's1'; return [{ side: 'buy', symbol: sym, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: pendId }]; }
    }
    return [];
  },
});
