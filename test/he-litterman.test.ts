import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cholesky } from '../src/random';
import {
  absoluteView,
  buildMarket,
  decompose,
  derivationSteps,
  impliedReturns,
  optimalWeights,
  posterior,
  relativeView,
  viewResponse,
  viewWeights,
  type View,
} from '../src/index';
import fixture from '../fixtures/black-litterman-posterior.json';

/**
 * PRD 10 §6 — DOGRULAMA, ve plan 10'un olcumleri.
 *
 *   1. Birincil: ayrismanin toplami w_BL − w_mkt'e esit. Λ kapali formdan,
 *      w_BL optimizer'dan; iki yol bagimsiz (plan 10 D4).
 *   2. Ikincil: posterior, Black-Litterman katmanindan alinan fixture'larla
 *      ayni (plan 10 §2.2).
 *   3. Besinci adim tek seferde hesaplanan sonucla ayni.
 *   4. Celiskili gorusler: katkilar ters isaretli.
 *   5. Ω → 0: P μ_BL = Q.
 */

const RISK_AVERSION = 2.5;

const close = (a: readonly number[], b: readonly number[], tolerance: number) =>
  a.length === b.length &&
  a.every(
    (value, i) => Math.abs(value - (b[i] ?? NaN)) <= tolerance * Math.max(1, Math.abs(value)),
  );

/** Rastgele piyasa ve 1–3 gorus; ω/τ ≥ 1e-6 (kesinlik formunun iyi rejimi, D3). */
const setupArb = fc
  .record({
    assets: fc.integer({ min: 2, max: 8 }),
    correlation: fc.double({ min: 0, max: 0.9, noNaN: true }),
    concentration: fc.double({ min: 0, max: 4, noNaN: true }),
    tau: fc.double({ min: 0.01, max: 1, noNaN: true }),
    views: fc.array(
      fc.record({
        relative: fc.boolean(),
        first: fc.nat(),
        second: fc.nat(),
        surprise: fc.double({ min: -0.05, max: 0.05, noNaN: true }),
        sd: fc.double({ min: 0.0025, max: 0.2, noNaN: true }),
      }),
      { minLength: 1, maxLength: 3 },
    ),
  })
  .map((raw) => {
    const market = buildMarket({
      assets: raw.assets,
      correlation: raw.correlation,
      concentration: raw.concentration,
    });
    const implied = impliedReturns(market.covariance, market.weights, RISK_AVERSION);
    const n = raw.assets;
    const views: View[] = raw.views.map((view) => {
      const a = view.first % n;
      const b = view.second % n === a ? (a + 1) % n : view.second % n;
      return view.relative
        ? relativeView(
            n,
            a,
            b,
            (implied[a] ?? 0) - (implied[b] ?? 0) + view.surprise,
            view.sd * view.sd,
          )
        : absoluteView(n, a, (implied[a] ?? 0) + view.surprise, view.sd * view.sd);
    });
    return { market, implied, views, tau: raw.tau };
  });

const base = () => {
  const market = buildMarket({ assets: 6, correlation: 0.5, concentration: 1.5 });
  const implied = impliedReturns(market.covariance, market.weights, RISK_AVERSION);
  return { market, implied };
};

describe('§6 birincil — ayrismanin toplami w_BL − w_mkt', () => {
  it('rastgele piyasa ve gorus setlerinde esit (property)', () => {
    fc.assert(
      fc.property(setupArb, ({ market, implied, views, tau }) => {
        const result = decompose(
          market.covariance,
          market.weights,
          implied,
          views,
          tau,
          RISK_AVERSION,
        );
        expect(result).not.toBeNull();
        if (result === null) return;
        // Iki bagimsiz yol: kapali form Λ ve dogrudan optimizer.
        expect(result.error).toBeLessThan(1e-10);
        expect(close(result.sum, result.total, 1e-10)).toBe(true);
      }),
      { numRuns: 300 },
    );
  });

  it('gorus yokken sapmanin tamami olcek katmani: w = w_mkt / (1 + τ)', () => {
    const { market, implied } = base();
    const result = decompose(market.covariance, market.weights, implied, [], 0.25, RISK_AVERSION);
    expect(result?.lambda).toEqual([]);
    expect(close(result?.total ?? [], result?.scale ?? [], 1e-12)).toBe(true);
    const steps = derivationSteps(
      market.covariance,
      market.weights,
      implied,
      [],
      0.25,
      RISK_AVERSION,
    );
    expect(
      close(
        steps?.weights.posterior ?? [],
        market.weights.map((w) => w / 1.25),
        1e-12,
      ),
    ).toBe(true);
  });

  it('mutlak gorus yalnizca o varligi olcekli dengeden ayiriyor', () => {
    const { market, implied } = base();
    const tau = 0.05;
    const view = absoluteView(6, 2, (implied[2] ?? 0) + 0.02, 0.0004);
    const steps = derivationSteps(
      market.covariance,
      market.weights,
      implied,
      [view],
      tau,
      RISK_AVERSION,
    );
    const weights = steps?.weights.posterior ?? [];
    for (const i of [0, 1, 3, 4, 5]) {
      expect(weights[i]).toBeCloseTo((market.weights[i] ?? 0) / (1 + tau), 12);
    }
    expect(weights[2]).toBeGreaterThan((market.weights[2] ?? 0) / (1 + tau) + 0.1);
  });
});

describe('§6 ikincil — Black-Litterman fixture capraz kontrolu', () => {
  it(`${String(fixture.cases.length)} kurulumda posterior fixture ile ayni`, () => {
    for (const item of fixture.cases) {
      const market = buildMarket(item.market);
      const implied = impliedReturns(market.covariance, market.weights, item.riskAversion);
      const post = posterior(market.covariance, implied, item.views, item.tau);
      expect(post).not.toBeNull();
      const scale = Math.max(...item.means.map(Math.abs));
      const covScale = Math.max(...item.covariance.flat().map(Math.abs));
      const meanGap = Math.max(
        ...(post?.means ?? []).map((v, i) => Math.abs(v - (item.means[i] ?? NaN))),
      );
      const covGap = Math.max(
        ...(post?.covariance.flat() ?? []).map((v, i) =>
          Math.abs(v - (item.covariance.flat()[i] ?? NaN)),
        ),
      );
      expect(meanGap / scale).toBeLessThan(1e-9);
      expect(covGap / covScale).toBeLessThan(1e-9);
    }
  });
});

describe('§6 ucuncu — turetme adimlari tek seferlik hesapla ayni', () => {
  it('besinci adim: Σ + M ile agirlik = w_mkt + ayrisma toplami (property)', () => {
    fc.assert(
      fc.property(setupArb, ({ market, implied, views, tau }) => {
        const steps = derivationSteps(
          market.covariance,
          market.weights,
          implied,
          views,
          tau,
          RISK_AVERSION,
        );
        const parts = decompose(
          market.covariance,
          market.weights,
          implied,
          views,
          tau,
          RISK_AVERSION,
        );
        const rebuilt = market.weights.map((w, i) => w + (parts?.sum[i] ?? NaN));
        expect(close(steps?.weights.posterior ?? [], rebuilt, 1e-10)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it('besinci adimin Σ satiri onceki sayfanin agirligiyla ayni', () => {
    const { market, implied } = base();
    const views = [absoluteView(6, 0, (implied[0] ?? 0) + 0.02, 0.0004)];
    const steps = derivationSteps(
      market.covariance,
      market.weights,
      implied,
      views,
      0.05,
      RISK_AVERSION,
    );
    // Black-Litterman sayfasinin olcumu (plan 09 §2.4): 0,755 ve geri kalani w_mkt.
    expect(steps?.weights.sigma[0]).toBeCloseTo(0.755, 3);
    for (let i = 1; i < 6; i += 1) {
      expect(steps?.weights.sigma[i]).toBeCloseTo(market.weights[i] ?? 0, 12);
    }
  });

  it('adim 1: dengenin belirsizligi √(τΣᵢᵢ)', () => {
    const { market, implied } = base();
    const steps = derivationSteps(
      market.covariance,
      market.weights,
      implied,
      [],
      0.25,
      RISK_AVERSION,
    );
    // Volatiliteler %10–25; τ = 0,25'te belirsizlik volatilitenin yarisi.
    expect(
      close(
        steps?.prior.sd ?? [],
        market.volatilities.map((v) => v / 2),
        1e-12,
      ),
    ).toBe(true);
  });

  it('adim 3 payi tek gorusun posterior payina esit', () => {
    const { market, implied } = base();
    const view = relativeView(6, 2, 4, (implied[2] ?? 0) - (implied[4] ?? 0) + 0.01, 0.0009);
    const steps = derivationSteps(
      market.covariance,
      market.weights,
      implied,
      [view],
      0.1,
      RISK_AVERSION,
    );
    const response = viewResponse([view], steps?.posterior.means ?? [])[0] ?? 0;
    const start = view.pick.reduce((sum, p, i) => sum + p * (implied[i] ?? 0), 0);
    expect((response - start) / (view.value - start)).toBeCloseTo(
      steps?.precision[0]?.share ?? NaN,
      12,
    );
  });
});

describe('§6 dorduncu — celiskili gorusler', () => {
  it('ayni varliga ters yonde iki gorus: katkilar ters isaretli', () => {
    const { market, implied } = base();
    const views = [
      absoluteView(6, 0, (implied[0] ?? 0) + 0.02, 0.0004),
      relativeView(6, 0, 1, (implied[0] ?? 0) - (implied[1] ?? 0) - 0.02, 0.0004),
    ];
    const result = decompose(
      market.covariance,
      market.weights,
      implied,
      views,
      0.05,
      RISK_AVERSION,
    );
    const first = result?.views[0]?.[0] ?? NaN;
    const second = result?.views[1]?.[0] ?? NaN;
    expect(first).toBeGreaterThan(0);
    expect(second).toBeLessThan(0);
    // Birbirini kismen goturuyor: toplam iki katkidan da kucuk.
    expect(Math.abs(first + second)).toBeLessThan(Math.min(Math.abs(first), Math.abs(second)));
  });

  it('uyumlu gorusler ayni yonde birikiyor', () => {
    const { market, implied } = base();
    const views = [
      absoluteView(6, 0, (implied[0] ?? 0) + 0.02, 0.0004),
      relativeView(6, 0, 1, (implied[0] ?? 0) - (implied[1] ?? 0) + 0.02, 0.0004),
    ];
    const result = decompose(
      market.covariance,
      market.weights,
      implied,
      views,
      0.05,
      RISK_AVERSION,
    );
    expect(result?.views[0]?.[0]).toBeGreaterThan(0);
    expect(result?.views[1]?.[0]).toBeGreaterThan(0);
  });
});

describe('§6 besinci — Ω → 0 ve guven', () => {
  it('ω kuculdukce P μ_BL goruse yaklasiyor', () => {
    const { market, implied } = base();
    const gaps = [1e-2, 1e-4, 1e-6, 1e-8].map((omega) => {
      const views = [
        absoluteView(6, 0, (implied[0] ?? 0) + 0.02, omega),
        relativeView(6, 2, 3, (implied[2] ?? 0) - (implied[3] ?? 0) + 0.01, omega),
      ];
      const post = posterior(market.covariance, implied, views, 0.05);
      const response = viewResponse(views, post?.means ?? []);
      return Math.max(...views.map((view, k) => Math.abs(view.value - (response[k] ?? NaN))));
    });
    for (let i = 1; i < gaps.length; i += 1) expect(gaps[i]).toBeLessThan(gaps[i - 1] ?? 0);
    // Kuramsal fark ω/(τs + ω)·(Q − PΠ); ω = 1e-8'de 4·10⁻⁷ mertebesinde.
    expect(gaps.at(-1)).toBeLessThan(1e-6);
  });

  it('guven dustukce fark buyuyor (Figur 3)', () => {
    const { market, implied } = base();
    const gaps = [0.005, 0.02, 0.05, 0.1, 0.2].map((sd) => {
      const views = [absoluteView(6, 0, (implied[0] ?? 0) + 0.02, sd * sd)];
      const post = posterior(market.covariance, implied, views, 0.05);
      return Math.abs((views[0]?.value ?? 0) - (viewResponse(views, post?.means ?? [])[0] ?? 0));
    });
    for (let i = 1; i < gaps.length; i += 1) expect(gaps[i]).toBeGreaterThan(gaps[i - 1] ?? 0);
  });

  it('Λ: deger ve guven arttikca buyuyor, dengeyle ayni gorus bile pozitif', () => {
    const { market, implied } = base();
    const lambda = (surprise: number, sd: number) =>
      viewWeights(
        market.covariance,
        market.weights,
        [absoluteView(6, 1, (implied[1] ?? 0) + surprise, sd * sd)],
        0.05,
        RISK_AVERSION,
      )?.[0] ?? NaN;
    expect(lambda(0.01, 0.02)).toBeGreaterThan(0);
    expect(lambda(-0.01, 0.02)).toBeLessThan(0);
    // Dengeyle AYNI gorus de pozitif agirlik aliyor (plan 10 §2.5): optimizer
    // Σ + M ile butun portfoyu 1/(1+τ) ile kucultuyor; gorus o yondeki
    // belirsizligi azalttigi icin kuculmenin bir kismini geri aliyor.
    // Kapali form: Λ = τ·pᵀΣw / ((1+τ)·A), A = ω/τ + s/(1+τ).
    const p = [0, 1, 0, 0, 0, 0];
    const sigmaP = market.covariance.map((row) =>
      row.reduce((sum, v, j) => sum + v * (p[j] ?? 0), 0),
    );
    const pSigmaW = sigmaP.reduce((sum, v, i) => sum + v * (market.weights[i] ?? 0), 0);
    const s = sigmaP[1] ?? 0;
    const a = 0.0004 / 0.05 + s / 1.05;
    expect(lambda(0, 0.02)).toBeCloseTo((0.05 * pSigmaW) / (1.05 * a), 14);
    expect(lambda(0, 0.02)).toBeGreaterThan(0);
    expect(lambda(0.02, 0.02)).toBeGreaterThan(lambda(0.01, 0.02));
    expect(lambda(0.01, 0.01)).toBeGreaterThan(lambda(0.01, 0.02));
  });
});

describe('posterior kovaryans ve red', () => {
  it('M simetrik ve pozitif tanimli (property)', () => {
    fc.assert(
      fc.property(setupArb, ({ market, implied, views, tau }) => {
        const post = posterior(market.covariance, implied, views, tau);
        const m = post?.covariance ?? [];
        expect(m.every((row, i) => row.every((v, j) => v === m[j]?.[i]))).toBe(true);
        expect(cholesky(m)).not.toBeNull();
      }),
      { numRuns: 200 },
    );
  });

  it('esigi asan Σ reddediliyor', () => {
    const singular = [
      [0.04, 0.04],
      [0.04, 0.04 + 1e-14],
    ];
    expect(posterior(singular, [0.02, 0.02], [], 0.05)).toBeNull();
  });

  it('optimizer Σ ile kisitsiz cozum: (λΣ)⁻¹μ', () => {
    const { market, implied } = base();
    expect(
      close(optimalWeights(market.covariance, implied, RISK_AVERSION) ?? [], market.weights, 1e-12),
    ).toBe(true);
  });
});
