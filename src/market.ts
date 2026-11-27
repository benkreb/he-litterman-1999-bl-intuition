import type { Market, MarketParams } from './bl-types';

/**
 * Plan 09 — sayfanin piyasasi. Gercek piyasa kapitalizasyonu kapsam disi
 * (PRD 09 §9); deterministik, sentetik bir piyasa.
 *
 * Volatiliteler %10'dan %25'e esit aralikli, butun ciftler arasinda ayni ρ.
 * Piyasa agirliklari tek bir koldan: `wᵢ ∝ exp(−c·i/(n−1))`. PRD §4.1
 * "piyasa agirliklari" kolunu istiyor; n tane ayri kol figuru okunmaz
 * yapardi, bir yogunlasma kolu ayni seyi gosteriyor: agirliklar degisince
 * ima edilen getiriler degisiyor.
 */
export function buildMarket(params: MarketParams): Market {
  const { assets, correlation, concentration } = params;
  if (!Number.isInteger(assets) || assets < 2) {
    throw new Error(`buildMarket: varlik sayisi en az 2 olmali (${String(assets)})`);
  }
  if (correlation <= -1 / (assets - 1) || correlation >= 1) {
    throw new Error(`buildMarket: ρ = ${String(correlation)} pozitif tanimli bir Σ vermiyor`);
  }

  const raw = Array.from({ length: assets }, (_, i) =>
    Math.exp((-concentration * i) / (assets - 1)),
  );
  const total = raw.reduce((sum, value) => sum + value, 0);
  const volatilities = Array.from({ length: assets }, (_, i) => 0.1 + (0.15 * i) / (assets - 1));

  return {
    params,
    weights: raw.map((value) => value / total),
    volatilities,
    covariance: volatilities.map((si, i) =>
      volatilities.map((sj, j) => (i === j ? 1 : correlation) * si * sj),
    ),
  };
}
