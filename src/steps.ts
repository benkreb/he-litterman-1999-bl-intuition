import { dot, matVec } from './matrix';
import { addCovariance, optimalWeights } from './optimize';
import { posterior } from './posterior';
import type { DerivationSteps, Matrix, View } from './types';

/**
 * PRD 10 §4.1 — turetmenin bes adimi, her biri ayri bir ara sonuc.
 *
 *   1. prior: Π ve τΣ
 *   2. gorusler: P, Q, Ω
 *   3. iki kaynagin kesinlikleri
 *   4. posterior μ_BL ve M
 *   5. optimizer: w_BL
 *
 * Besinci adim iki agirlik tasiyor (plan 10 D1): optimizer Σ ile (onceki
 * sayfa, Figur 2 orada bu) ve Σ + M ile (bu makale). Sayfa ikisinin farkini
 * gosteriyor; sonuc onceki sayfayla Σ satirinda cakisiyor.
 *
 * Ucuncu adimdaki pay gorus TEK BASINA dusunuldugunde gecerli:
 * `τs / (τs + ω)`, `s = pᵀΣp`. Birden fazla gorus birbirini etkiliyor; o
 * etkiyi Figur 3 gosteriyor.
 */
export function derivationSteps(
  covariance: Matrix,
  marketWeights: readonly number[],
  implied: readonly number[],
  views: readonly View[],
  tau: number,
  riskAversion: number,
): DerivationSteps | null {
  const post = posterior(covariance, implied, views, tau);
  if (post === null) return null;
  const sigma = optimalWeights(covariance, post.means, riskAversion);
  const withM = optimalWeights(
    addCovariance(covariance, post.covariance),
    post.means,
    riskAversion,
  );
  if (sigma === null || withM === null) return null;

  return {
    prior: {
      implied: [...implied],
      sd: covariance.map((row, i) => Math.sqrt(tau * (row[i] ?? 0))),
    },
    views,
    precision: views.map((view) => {
      const prior = 1 / (tau * dot(view.pick, matVec(covariance, view.pick)));
      const own = 1 / view.uncertainty;
      return { prior, view: own, share: own / (prior + own) };
    }),
    posterior: post,
    weights: { market: [...marketWeights], sigma, posterior: withM },
  };
}
