import { solve } from './linalg';
import { matVec, multiply, transpose } from './matrix';
import { addCovariance, optimalWeights } from './optimize';
import { posterior } from './posterior';
import type { Decomposition, Matrix, View } from './types';

/**
 * PRD 10 §3 / §4.2 — makalenin asil katkisi: portfoy, denge portfoyu ile
 * gorus portfoylerinin agirlikli toplami.
 *
 *   w_BL = (w_mkt + PᵀΛ) / (1 + τ)
 *
 *   Λ = τΩ⁻¹Q/λ − A⁻¹ PΣ w_mkt/(1+τ) − A⁻¹ PΣPᵀ/(1+τ) · τΩ⁻¹Q/λ
 *   A = Ω/τ + PΣPᵀ/(1+τ)
 *
 * Λ burada KAPALI FORMDAN hesaplaniyor; posterior'a ve optimizer'a hic
 * dokunmuyor. `w_BL − w_mkt` ise posterior'dan ve `Σ + M` ile optimizer'dan
 * DOGRUDAN. Iki yol bagimsiz; katmanlarin toplaminin dogrudan farka esit
 * olmasi sayfanin ana iddiasinin sayisal kaniti (PRD §6 birincil). Esit
 * degilse `error` buyuk cikar ve figur hata gosterir (PRD §5.1).
 *
 * Kapali formun Π icermemesi tesaduf degil: Π = λΣw_mkt oldugu icin Π'nin
 * yerine w_mkt yaziliyor.
 */

/** Makalenin Λ'si; k×k bir sistem. Gorus yoksa bos. */
export function viewWeights(
  covariance: Matrix,
  marketWeights: readonly number[],
  views: readonly View[],
  tau: number,
  riskAversion: number,
): number[] | null {
  if (views.length === 0) return [];
  const p = views.map((view) => view.pick);
  const scaled = 1 + tau;
  const pSigma = multiply(p, covariance); // PΣ, k×n
  const pSigmaPt = multiply(pSigma, transpose(p)).map((row) => row.map((v) => v / scaled));
  const a = pSigmaPt.map((row, i) =>
    row.map((value, j) => value + (i === j ? (views[i]?.uncertainty ?? 0) / tau : 0)),
  );
  const c = views.map((view) => (tau * view.value) / (view.uncertainty * riskAversion));
  const pSigmaW = matVec(pSigma, marketWeights).map((v) => v / scaled);
  const rhs = pSigmaW.map((value, i) => value + (matVec(pSigmaPt, c)[i] ?? 0));
  const correction = solve(a, rhs);
  if (correction === null) return null;
  return c.map((value, i) => value - (correction[i] ?? 0));
}

export function decompose(
  covariance: Matrix,
  marketWeights: readonly number[],
  implied: readonly number[],
  views: readonly View[],
  tau: number,
  riskAversion: number,
): Decomposition | null {
  const lambda = viewWeights(covariance, marketWeights, views, tau, riskAversion);
  const post = posterior(covariance, implied, views, tau);
  if (lambda === null || post === null) return null;
  const direct = optimalWeights(
    addCovariance(covariance, post.covariance),
    post.means,
    riskAversion,
  );
  if (direct === null) return null;

  const scaled = 1 + tau;
  const scale = marketWeights.map((w) => (-tau / scaled) * w);
  const layers = views.map((view, k) => view.pick.map((p) => (p * (lambda[k] ?? 0)) / scaled));
  const sum = scale.map((value, i) => layers.reduce((acc, layer) => acc + (layer[i] ?? 0), value));
  const total = direct.map((w, i) => w - (marketWeights[i] ?? 0));
  const error = Math.max(0, ...sum.map((value, i) => Math.abs(value - (total[i] ?? 0))));

  return { lambda, scale, views: layers, sum, total, error };
}
