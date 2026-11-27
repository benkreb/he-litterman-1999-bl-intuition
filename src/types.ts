/**
 * PRD 10 §5 — He & Litterman (1999) hesap katmaninin ortak tipleri.
 *
 * SAF TypeScript; React, DOM ve worker kablolamasi yok. Is bittiginde bu
 * klasor repo'ya kopyalanacak (PRD 03 §9). Birimler yillik.
 *
 * Piyasa ve gorus tipleri Black-Litterman katmanindan OKUNUYOR (plan 10 D6);
 * o klasor degistirilmiyor. Repo cikarildiginda kopyalanacak.
 */
import type { View } from './bl-types';

export type { Market, MarketParams, View } from './bl-types';

export type Matrix = readonly (readonly number[])[];

/** Bayes posterior'u: `μ_BL` ve posterior kovaryansi `M`. */
export interface Posterior {
  means: number[];
  /** `M = [(τΣ)⁻¹ + PᵀΩ⁻¹P]⁻¹` */
  covariance: number[][];
}

/**
 * Agirlik ayrismasi (PRD 10 §3, makalenin kendi kurulumu, plan 10 D1):
 *
 *   w_BL = (w_mkt + PᵀΛ) / (1 + τ)
 *
 * Dengeden sapma iki tur katmana ayriliyor:
 *
 *   w_BL − w_mkt = −τ/(1+τ) · w_mkt  +  Σₖ Pₖ Λₖ / (1+τ)
 *
 * Ilki gorus olmasa da var: posterior kovaryansi Σ'dan buyuk oldugu icin
 * optimizer butun portfoyu kucultuyor. Digerleri gorus basina birer katman.
 */
export interface Decomposition {
  /** Λ, gorus basina bir sayi; makalenin kapali formuyla. */
  lambda: number[];
  /** `−τ/(1+τ) · w_mkt` */
  scale: number[];
  /** Gorus basina katkı `Pₖ Λₖ / (1+τ)`; `views[k][i]` k. gorusun i. varliga katkisi. */
  views: number[][];
  /** Katmanlarin toplami. */
  sum: number[];
  /** `w_BL − w_mkt`, optimizer'dan DOGRUDAN; toplamla bagimsiz iki yol. */
  total: number[];
  /** `max |sum − total|` */
  error: number;
}

/** Figur 1'in bes adimi (PRD 10 §4.1). */
export interface DerivationSteps {
  prior: {
    implied: number[];
    /** `√(τΣᵢᵢ)`: dengenin her varlik icin belirsizligi. */
    sd: number[];
  };
  views: readonly View[];
  /** Gorus basina, tek basina dusunuldugunde iki kaynagin kesinligi. */
  precision: {
    /** `1 / (τ pᵀΣp)` */
    prior: number;
    /** `1 / ω` */
    view: number;
    /** `view / (prior + view)`; posterior'un o goruse yaklasma payi. */
    share: number;
  }[];
  posterior: Posterior;
  weights: {
    market: number[];
    /** Optimizer Σ ile: onceki sayfanin kurulumu. */
    sigma: number[];
    /** Optimizer Σ + M ile: bu makalenin kurulumu. */
    posterior: number[];
  };
}
