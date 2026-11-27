import { solve } from './linalg';
import type { Matrix } from './types';

/**
 * Kisitsiz ortalama-varyans optimizer'i: `max μᵀw − (λ/2) wᵀVw`, cozum
 * `w = (λV)⁻¹μ`. Ters matris kurulmaz, sistem cozulur.
 *
 * V iki sekilde veriliyor (plan 10 D1):
 *   - `Σ`: onceki sayfanin kurulumu (plan 09 D6);
 *   - `Σ + M`: bu makalenin kurulumu. Posterior'un belirsizligi optimizer'in
 *     riskine ekleniyor.
 */
export function optimalWeights(
  covariance: Matrix,
  means: readonly number[],
  riskAversion: number,
): number[] | null {
  const solved = solve(covariance, means);
  return solved === null ? null : solved.map((value) => value / riskAversion);
}

/** `Σ + M` */
export function addCovariance(a: Matrix, b: Matrix): number[][] {
  return a.map((row, i) => row.map((value, j) => value + (b[i]?.[j] ?? 0)));
}
