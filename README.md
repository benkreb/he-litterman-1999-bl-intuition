# The Intuition Behind Black-Litterman Model Portfolios — He & Litterman (1999)

Guangliang He and Robert Litterman, "The Intuition Behind Black-Litterman Model Portfolios", Goldman Sachs Investment Management Research, December 1999.
[doi:10.2139/ssrn.334304](https://doi.org/10.2139/ssrn.334304)

**The decomposition depends on which risk the optimiser sees.** It is sometimes written `w = w_mkt + P'Lambda`. That holds when the optimiser is handed `Sigma`. The paper hands it the posterior covariance `Sigma + M`, and then the result is `w = (w_mkt + P'Lambda) / (1 + tau)`: even with no views the market portfolio is scaled down. This repository follows the paper and prints both.

## What the paper says

Black and Litterman (1992) gave the combined expected returns without deriving them. He and Litterman derive them as a Bayesian posterior. Equilibrium is a prior, `mu ~ N(Pi, tau Sigma)`; the views are observations, `Q | mu ~ N(P mu, Omega)`. Precisions add, and each source's mean is weighted by its precision:

```
M     = [ (tau Sigma)^-1 + P' Omega^-1 P ]^-1
mu_BL = M [ (tau Sigma)^-1 Pi + P' Omega^-1 Q ]
```

The main result goes further. With the posterior covariance `Sigma + M` as the optimiser's risk, the unconstrained optimal portfolio has a closed form:

```
w_BL   = (w_mkt + P' Lambda) / (1 + tau)
Lambda = tau Omega^-1 Q / lambda - A^-1 P Sigma w_mkt / (1 + tau) - A^-1 P Sigma P' / (1 + tau) tau Omega^-1 Q / lambda
A      = Omega / tau + P Sigma P' / (1 + tau)
```

The portfolio is the scaled market portfolio plus one portfolio per view, each with its own weight `Lambda_k`. The model stops being a black box: every position can be traced to equilibrium, to the scale, or to a particular view. Because an absolute view's portfolio is a single asset, such a view changes only that asset's weight relative to the scaled market portfolio.

## What is implemented

All of it in TypeScript, with no runtime dependencies.

Original to this repository:

- `decompose.ts` — `Lambda` from the closed form above, and `w_BL - w_mkt` split into layers: the scale `-tau/(1+tau) w_mkt` and one layer per view, `P_k Lambda_k / (1+tau)`. The total is also computed **directly**, from the posterior and the optimiser with `Sigma + M`. The closed form never touches the posterior; the two paths share no line, and the gap between them is returned.
- `steps.ts` — the derivation's intermediate results one by one: the prior, the views, the two precisions for each view taken alone, the posterior, and the weights both with `Sigma` and with `Sigma + M`.
- `posterior.ts` — the posterior in precision form, the derivation's own form. It is written independently of the Woodbury form used in the Black-Litterman (1992) implementation of this series.

Copied in so the repository stands alone:

- `market.ts`, `reverse.ts`, `views.ts`, `bl-types.ts` — the synthetic market, `Pi = lambda Sigma w_mkt`, and the view builders, from the Black-Litterman (1992) implementation.
- `linalg.ts`, `random.ts` — the linear solver and Cholesky factorisation from the Markowitz (1952) implementation. No matrix is inverted explicitly; every inverse in the formulas is a solved system.

### What the measurements say

Six assets, volatilities 10–25 per cent, correlation 0.5, `lambda = 2.5`, `tau = 0.05`. View 1: asset 1 two points above equilibrium. View 2: asset 3 one point above asset 4. Both with a standard deviation of 2 per cent.

- **The layers add up.** On asset 1 the scale contributes −0.015 and view 1 +0.468; the direct total is 0.453. The largest gap between sum and direct over all assets is 1.1·10⁻¹⁵.
- **Conflicting views cancel.** With view 1 and a view that asset 1 beats asset 2 by two points *less* than equilibrium implies, the contributions to asset 1 are +0.544 and −0.450, and the total is 0.079.
- **The posterior does not meet the views in full.** At the default confidence it covers 55 per cent of the way from equilibrium to view 1 and 76 per cent for view 2; taken alone, view 2 would get 80 per cent, so the views also pull on each other. At a standard deviation of 10 per cent, view 1 gets 4 per cent.
- **A view equal to equilibrium still gets a positive weight.** With `Sigma + M` the optimiser shrinks the whole portfolio by `1/(1+tau)`. A view reduces the uncertainty in its own portfolio, so part of that shrinkage comes back in that direction. For a single view, `Lambda = tau p'Sigma w / ((1+tau) A)`; the tests pin this to 14 digits. With `Sigma` in the optimiser instead, this weight would be zero.
- **`Sigma` against `Sigma + M`.** With one view on asset 1, its weight is 0.755 with `Sigma` (the Black-Litterman page of this series) and 0.754 with `Sigma + M`.

## What is deliberately left out

- **Non-diagonal `Omega`** and views on factors.
- **Competing proposals for choosing `tau`**, and later extensions: Idzorek's confidence calibration, Meucci's generalisation.
- **The paper's global asset allocation example.** A synthetic six-asset market is used throughout.
- **Shrinkage of `Sigma`** (Ledoit and Wolf), which this chain still takes as given.
- **Real market data, backtests, constraints.**

## Verification

- **The decomposition adds up.** Property-based, over random markets (2–8 assets, correlation up to 0.9), `tau` from 0.01 to 1 and one to three views: the sum of the layers equals `w_BL - w_mkt` computed directly, within 1e-10. The site runs the same comparison on 1,000 seeded set-ups; the largest relative deviation is 8.5·10⁻¹³.
- **Cross-check with Black-Litterman.** `fixtures/black-litterman-posterior.json` holds the posterior means and covariances of 100 seeded set-ups, produced by the Black-Litterman (1992) implementation of this series with its Woodbury form. This repository's precision form matches them within 1e-9; the largest relative gap measured is 2.4·10⁻¹³. The two repositories share no code; only the fixture was copied.
- **The steps match the one-shot result.** Step five's weight with `Sigma + M` equals `w_mkt` plus the decomposition's sum, property-based; its weight with `Sigma` equals the Black-Litterman page's result.
- **Conflicting views have opposite signs**, aligned views the same sign.
- **`Omega -> 0`:** `P mu_BL` approaches `Q`, at the rate the theory predicts.
- **Lower confidence, larger gap** between the view and the posterior's answer.
- **`Lambda` grows with the value and the confidence of a view**, and the neutral-view case above.
- **`M` is symmetric and positive definite**, property-based, by Cholesky; a near-singular `Sigma` is rejected.

Every check was confirmed to fail when the code it protects is broken on purpose: eleven deliberate mutations, eleven failures.

```
pnpm install
pnpm test                    # 16 tests
pnpm typecheck
pnpm lint
pnpm example:steps
pnpm example:decomposition
pnpm example:response
```

Source comments cite this project's own requirement and plan documents by number, in Turkish; those are not part of this repository.

The interactive version, where the views can be switched on and off and their values, confidence, `tau` and `lambda` dragged, is at
[berkgunberk.me/en/work/quant-papers/he-litterman-1999](https://berkgunberk.me/en/work/quant-papers/he-litterman-1999).
