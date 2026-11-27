import { solve } from './linalg';

/**
 * PRD 09 §3 — reverse optimization: `Π = λ Σ w_mkt`.
 *
 * Sharpe'in denge teorisi burada bir tahmin aracina donusuyor. Herkes
 * ortalama-varyans optimizasyonu yapiyorsa ve piyasa portfoyu denge
 * portfoyuyse, onu optimal yapan beklenen (fazla) getiriler geriye dogru
 * hesaplanabilir.
 *
 * OPTIMIZER KISITSIZ (plan 09 D2): `max μ'w − (λ/2) w'Σw`, cozum
 * `w = (λΣ)⁻¹μ`. Makalenin kendi kurulumu ve dongunun TAM kapandigi tek
 * kurulum: `(λΣ)⁻¹ λΣ w_mkt = w_mkt`. Bir alt sinir eklenseydi Π'den geri
 * hesaplanan agirliklar ancak hicbir kisit baglamadiginda w_mkt'e esit
 * cikardi.
 */
export function impliedReturns(
  covariance: readonly (readonly number[])[],
  weights: readonly number[],
  riskAversion: number,
): number[] {
  return covariance.map(
    (row) => riskAversion * row.reduce((sum, value, j) => sum + value * (weights[j] ?? 0), 0),
  );
}

/** `w = (λΣ)⁻¹ μ`; tekil Σ'da `null`. Ters matris kurulmaz, sistem cozulur. */
export function optimalWeights(
  covariance: readonly (readonly number[])[],
  means: readonly number[],
  riskAversion: number,
): number[] | null {
  const solved = solve(covariance, means);
  return solved === null ? null : solved.map((value) => value / riskAversion);
}
