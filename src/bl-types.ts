/**
 * PRD 09 §5 — Black & Litterman (1992) hesap katmaninin ortak tipleri.
 *
 * SAF TypeScript; React, DOM ve worker kablolamasi yok. Is bittiginde bu
 * klasor repo'ya kopyalanacak (PRD 03 §9). Birimler yillik.
 */

export interface MarketParams {
  /** Varlik sayisi. */
  assets: number;
  /** Butun ciftler arasindaki korelasyon ρ. */
  correlation: number;
  /**
   * Piyasa agirliklarinin yogunlasmasi. 0'da esit agirlik; buyudukce ilk
   * varliklar piyasanin daha buyuk kismini tutuyor: `wᵢ ∝ exp(−c·i/(n−1))`.
   */
  concentration: number;
}

export interface Market {
  params: MarketParams;
  /** Piyasa portfoyu `w_mkt`; toplami 1. */
  weights: number[];
  /** Kovaryans Σ. */
  covariance: number[][];
  volatilities: number[];
}

/** Tek bir gorus: `P μ = Q + ε`, `ε ~ N(0, ω)`. */
export interface View {
  /** Gorus portfoyu; P'nin bir satiri. */
  pick: number[];
  /** Beklenen deger Q. */
  value: number;
  /** Gorusun belirsizligi ω (varyans). Kosegen Ω (PRD 09 §5.1). */
  uncertainty: number;
}

export interface Posterior {
  /** μ_BL */
  means: number[];
  /** Posterior kovaryansi M = [(τΣ)⁻¹ + PᵀΩ⁻¹P]⁻¹ (§6 madde 5). */
  covariance: number[][];
}
