// Breakout Ledger: buy fresh 24-hour highs, trail out with a ledger.
//
// Clean hourly rule, no indicators beyond the closes themselves:
// when a symbol closes above every close of the previous 24 hours
// on a bar with volume, that is demand worth following. The bot
// keeps a ledger line per position — entry cost and the best close
// since — and sells when price falls 5% under that best close, or
// 7% under cost, whichever comes first. No re-entry the same bar
// it exits; the next breakout decides.
//
// Long only, one position per symbol, a sixth of equity per buy,
// never over the weight cap. Deterministic: decisions use only the
// bars delivered so far — no clock, no randomness, no environment.

import { BPS, runBars, type Bar, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const LOOKBACK_BARS = 24;
const MAX_SLIPPAGE_BPS = 100;
const STAKE_DIVISOR = 6;
const HISTORY_LIMIT = 96;

// Exit rules, as percentages.
const TRAIL_PCT = 95; // sell at or below 95% of the best close since entry
const STOP_PCT = 93n; // sell at or below 93% of cost
const PCT_BASE = 100n;

interface Track {
  closes: number[];
  breakout: boolean; // this close beat the prior LOOKBACK_BARS closes
  bestClose: number; // highest close while a position is open
}

const tracks = new Map<string, Track>();

function trackFor(symbol: string): Track {
  let track = tracks.get(symbol);
  if (track === undefined) {
    track = { closes: [], breakout: false, bestClose: 0 };
    tracks.set(symbol, track);
  }
  return track;
}

// Fold one bar into a symbol's history. The breakout test compares
// this close with the window before it, never including itself.
function pushBar(symbol: string, bar: Bar): Track {
  const track = trackFor(symbol);
  const close = Number(bar.c);
  track.breakout = false;
  if (track.closes.length >= LOOKBACK_BARS) {
    const prior = track.closes.slice(-LOOKBACK_BARS);
    track.breakout = close > Math.max(...prior);
  }
  track.closes.push(close);
  if (track.closes.length > HISTORY_LIMIT) track.closes.shift();
  if (close > track.bestClose) track.bestClose = close;
  return track;
}

// Should an open position be sold on this bar? The hard stop uses
// the harness's value/cost figures; the trail uses plain closes.
function shouldSell(value: bigint, cost: bigint, close: number, bestClose: number): boolean {
  if (value * PCT_BASE <= cost * STOP_PCT) return true;
  return bestClose > 0 && close * 100 <= bestClose * TRAIL_PCT;
}

function sellOrder(symbol: string, qty: bigint): SellInput {
  return { side: 'sell', symbol, qty, max_slippage_bps: MAX_SLIPPAGE_BPS };
}

function buyOrder(symbol: string, slice: bigint): BuyInput {
  return { side: 'buy', symbol, notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS };
}

await runBars({
  onBatch(state, batch) {
    const barBySymbol = new Map<string, Bar>();
    const trackBySymbol = new Map<string, Track>();
    for (const bar of batch.bars) {
      barBySymbol.set(bar.symbol, bar);
      trackBySymbol.set(bar.symbol, pushBar(bar.symbol, bar));
    }

    const { caps, fees } = state.hello;
    const sells: SellInput[] = [];
    const entries: string[] = [];
    for (const { symbol } of state.hello.symbols) {
      const bar = barBySymbol.get(symbol);
      const track = trackBySymbol.get(symbol);
      if (bar === undefined || track === undefined) continue;
      const held = state.positions.get(symbol);
      if (held !== undefined) {
        const value = state.value(symbol, held.qty);
        if (shouldSell(value, held.cost, Number(bar.c), track.bestClose)) {
          sells.push(sellOrder(symbol, held.qty));
          track.bestClose = 0; // next position trails from its own peak
        }
      } else if (track.breakout && bar.v !== '0') {
        entries.push(symbol);
      }
    }

    const orders: (SellInput | BuyInput)[] = sells.slice(0, caps.max_orders_per_bar);
    const stake = state.equity / BigInt(STAKE_DIVISOR);
    const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
    let room = Math.min(state.hello.symbols.length, caps.max_open_positions) - state.positions.size;
    let cash = state.cash;
    for (const symbol of entries) {
      if (room <= 0 || orders.length >= caps.max_orders_per_bar) break;
      const slice = stake < byWeight ? stake : byWeight;
      const affordable = slice < cash ? slice : cash;
      if (affordable <= 0n || affordable < BigInt(fees.min_notional_quote_units)) break;
      orders.push(buyOrder(symbol, affordable));
      cash -= affordable;
      room--;
      const track = trackBySymbol.get(symbol);
      if (track !== undefined) track.bestClose = Number(barBySymbol.get(symbol)?.c ?? 0);
    }
    return orders;
  },
});
