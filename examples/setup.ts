/**
 * The set-up every example shares: six assets, volatilities from 10 to 25
 * per cent, correlation 0.5, market weights from concentration 1.5,
 * lambda = 2.5. Three views, values given relative to equilibrium:
 *
 *   view 1: asset 1, absolute
 *   view 2: asset 3 against asset 4
 *   view 3: asset 1 against asset 2
 */
import { absoluteView, buildMarket, impliedReturns, relativeView, type View } from '../src/index';

export const RISK_AVERSION = 2.5;
export const market = buildMarket({ assets: 6, correlation: 0.5, concentration: 1.5 });
export const implied = impliedReturns(market.covariance, market.weights, RISK_AVERSION);

export interface Spec {
  /** View value minus what equilibrium implies for the view portfolio. */
  surprise: number;
  /** Standard deviation of the view. */
  sd: number;
}

export function views(spec: { 1?: Spec; 2?: Spec; 3?: Spec }): View[] {
  const out: View[] = [];
  const pi = (i: number) => implied[i] ?? 0;
  if (spec[1]) out.push(absoluteView(6, 0, pi(0) + spec[1].surprise, spec[1].sd ** 2));
  if (spec[2]) out.push(relativeView(6, 2, 3, pi(2) - pi(3) + spec[2].surprise, spec[2].sd ** 2));
  if (spec[3]) out.push(relativeView(6, 0, 1, pi(0) - pi(1) + spec[3].surprise, spec[3].sd ** 2));
  return out;
}

export const row = (cells: readonly string[], width = 10) =>
  cells.map((cell) => cell.padStart(width)).join('');
