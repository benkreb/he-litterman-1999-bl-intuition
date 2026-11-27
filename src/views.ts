import type { View } from './bl-types';

/**
 * PRD 09 §3 — gorus yapisi: `P μ = Q + ε`, `ε ~ N(0, Ω)`, Ω kosegen.
 *
 * Iki tur gorus:
 *   mutlak  `μ_A = Q`            P satiri A'da 1, gerisi 0
 *   goreli  `μ_A − μ_B = Q`      P satiri A'da 1, B'de −1
 *
 * Belirsizlik ω dogrudan bir varyans. PRD §4.2 gorus guvenini Ω uzerinden
 * istiyor; Figur 3 ω'yu mutlak olarak ve τ'ya oranla gosteriyor, cunku
 * sonuc ikisinin oranina duyarli (§4.3).
 */
export function absoluteView(
  assets: number,
  asset: number,
  value: number,
  uncertainty: number,
): View {
  return {
    pick: Array.from({ length: assets }, (_, i) => (i === asset ? 1 : 0)),
    value,
    uncertainty,
  };
}

export function relativeView(
  assets: number,
  long: number,
  short: number,
  value: number,
  uncertainty: number,
): View {
  if (long === short) throw new Error('relativeView: iki varlik ayni olamaz');
  return {
    pick: Array.from({ length: assets }, (_, i) => (i === long ? 1 : i === short ? -1 : 0)),
    value,
    uncertainty,
  };
}

/** Gorus gecerli mi: P satiri dogru uzunlukta, ω pozitif ve sonlu. */
export function assertViews(views: readonly View[], assets: number): void {
  for (const [index, view] of views.entries()) {
    if (view.pick.length !== assets) {
      throw new Error(`gorus ${String(index)}: P satiri ${String(assets)} uzunlukta olmali`);
    }
    if (!(view.uncertainty > 0) || !Number.isFinite(view.uncertainty)) {
      throw new Error(`gorus ${String(index)}: ω pozitif ve sonlu olmali`);
    }
  }
}
