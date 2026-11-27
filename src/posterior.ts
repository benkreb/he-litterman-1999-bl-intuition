import { solve } from './linalg';
import { conditionNumber, identity, matVec, solveColumns } from './matrix';
import type { Matrix, Posterior, View } from './types';

/**
 * PRD 10 §3 — Bayes posterior'u, KESINLIK formunda.
 *
 *   M    = [(τΣ)⁻¹ + PᵀΩ⁻¹P]⁻¹
 *   μ_BL = M [(τΣ)⁻¹Π + PᵀΩ⁻¹Q]
 *
 * Makalenin turetmesinin kendisi: iki normal dagilimin kesinlikleri
 * toplaniyor, ortalamalar kesinlikleriyle agirliklaniyor.
 *
 * Black-Litterman katmanindaki `posterior` Woodbury formunu kullaniyor; bu
 * dosya ondan BAGIMSIZ yazildi, ortak satir yok (plan 10 D3). Iki uygulama
 * Black-Litterman'dan alinan fixture'larla karsilastiriliyor (PRD §6
 * ikincil).
 *
 * Bilinen sinir (plan 09 §2.2): ω/τ cok kucukken bu form kotu kosullu.
 * Figurlerin kollari ω/τ'yu 6·10⁻⁶'nin ustunde tutuyor; o rejimde iki form
 * 10⁻⁹ icinde uyusuyor.
 */

/** PRD 10 §5.1 — Σ'nin kosul sayisi bu esigi asarsa sonuc reddedilir. */
export const CONDITION_LIMIT = 1e10;

export function posterior(
  covariance: Matrix,
  implied: readonly number[],
  views: readonly View[],
  tau: number,
): Posterior | null {
  if (conditionNumber(covariance) > CONDITION_LIMIT) return null;
  const n = covariance.length;
  const priorCovariance = covariance.map((row) => row.map((value) => tau * value));

  // (τΣ)⁻¹ ve (τΣ)⁻¹Π, sistem cozumuyle.
  const priorPrecision = solveColumns(priorCovariance, identity(n));
  const priorTerm = solve(priorCovariance, implied);
  if (priorPrecision === null || priorTerm === null) return null;

  // PᵀΩ⁻¹P ve PᵀΩ⁻¹Q; Ω kosegen (PRD 10 §9).
  const precision = priorPrecision.map((row) => [...row]);
  const information = [...priorTerm];
  for (const view of views) {
    for (let i = 0; i < n; i += 1) {
      const pi = view.pick[i] ?? 0;
      if (pi === 0) continue;
      information[i] = (information[i] ?? 0) + (pi * view.value) / view.uncertainty;
      const row = precision[i];
      if (row === undefined) continue;
      for (let j = 0; j < n; j += 1) {
        row[j] = (row[j] ?? 0) + (pi * (view.pick[j] ?? 0)) / view.uncertainty;
      }
    }
  }

  const covariancePost = solveColumns(precision, identity(n));
  if (covariancePost === null) return null;
  // Simetrik olmali; sayisal kirintiyi ortalayarak temizle.
  const symmetric = covariancePost.map((row, i) =>
    row.map((value, j) => (value + (covariancePost[j]?.[i] ?? value)) / 2),
  );
  return { means: matVec(symmetric, information), covariance: symmetric };
}

/** Gorusun posterior'daki karsiligi: `P μ_BL`, gorus basina bir sayi. */
export function viewResponse(views: readonly View[], means: readonly number[]): number[] {
  return matVec(
    views.map((view) => view.pick),
    means,
  );
}
