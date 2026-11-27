/**
 * PRD 10 §5 — public API.
 *
 * Dogrusal sistem cozucu `markowitz-1952`'den, piyasa, reverse optimization
 * ve gorus kuruculari `black-litterman-1992`'den PAYLASILIYOR (plan 10 D6);
 * o klasorler okunuyor, degistirilmiyor. Repo cikarildiginda kopyalanacak.
 * Posterior BAGIMSIZ yazildi (D3).
 */
export { buildMarket } from './market';
export { impliedReturns } from './reverse';
export { absoluteView, relativeView } from './views';
export { decompose, viewWeights } from './decompose';
export { conditionNumber } from './matrix';
export { addCovariance, optimalWeights } from './optimize';
export { CONDITION_LIMIT, posterior, viewResponse } from './posterior';
export { derivationSteps } from './steps';
export type {
  Decomposition,
  DerivationSteps,
  Market,
  MarketParams,
  Matrix,
  Posterior,
  View,
} from './types';
