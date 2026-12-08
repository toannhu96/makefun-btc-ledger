// BTC Ledger bot: per-asset EMA crossover on 15-minute closes (quoted in pBTC).
// Reads one JSON candle per line on stdin, answers one JSON decision per line.
import { createInterface } from "node:readline";

const FAST = 8; // bars
const SLOW = 24; // bars
const ENTRY_MARGIN = 0.003; // fast must exceed slow by 0.3% to enter
const EXIT_MARGIN = 0.002; // exit once fast is 0.2% under slow (hysteresis)
const CONFIRM_BARS = 2; // entry signal must hold this many bars in a row
const MIN_HOLD = 4; // bars a position is held before a trend exit (stop-loss is exempt)
const MAX_POSITIONS = 2; // cap on assets held at once (they are highly correlated)
const TRAIL_STOP = 0.04; // exit if close falls 4% below the peak since entry
const COOLDOWN = 8; // bars to wait after an exit before re-entering
const BUY_PCT = 30; // percent of total holdings per entry

interface State {
  bars: number;
  fast: number;
  slow: number;
  inPos: boolean;
  peak: number;
  cooldown: number;
  confirm: number; // consecutive bars the entry signal has held
  held: number; // bars since entry
}

const states = new Map<string, State>();

function decide(asset: string, close: number): string {
  let s = states.get(asset);
  if (!s) {
    s = { bars: 0, fast: close, slow: close, inPos: false, peak: 0, cooldown: 0, confirm: 0, held: 0 };
    states.set(asset, s);
  }
  s.bars++;
  s.fast += (2 / (FAST + 1)) * (close - s.fast);
  s.slow += (2 / (SLOW + 1)) * (close - s.slow);
  if (s.cooldown > 0) s.cooldown--;
  if (s.bars < SLOW) return '{"action":"hold"}';

  if (s.inPos) {
    s.peak = Math.max(s.peak, close);
    s.held++;
    const trendExit = s.held >= MIN_HOLD && s.fast < s.slow * (1 - EXIT_MARGIN);
    if (trendExit || close < s.peak * (1 - TRAIL_STOP)) {
      s.inPos = false;
      s.cooldown = COOLDOWN;
      return '{"action":"sell","pct":100}';
    }
  } else {
    s.confirm = s.fast > s.slow * (1 + ENTRY_MARGIN) ? s.confirm + 1 : 0;
    if (s.cooldown > 0 || s.confirm < CONFIRM_BARS) return '{"action":"hold"}';
    let open = 0;
    for (const o of states.values()) if (o.inPos) open++;
    if (open >= MAX_POSITIONS) return '{"action":"hold"}';
    s.inPos = true;
    s.peak = close;
    s.held = 0;
    return `{"action":"buy","pct":${BUY_PCT}}`;
  }
  return '{"action":"hold"}';
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  let out = '{"action":"hold"}';
  try {
    const c = JSON.parse(line);
    const close = Number(c.close);
    if (typeof c.asset === "string" && Number.isFinite(close) && close > 0) {
      out = decide(c.asset, close);
    }
  } catch {
    // malformed line: hold
  }
  process.stdout.write(out + "\n");
});
