/**
 * Does the model listen to the view? For each view: what equilibrium implies
 * for the view portfolio (P Pi), the view itself (Q), the posterior's answer
 * (P mu_BL), and the share of the way from equilibrium to the view that the
 * posterior covers. Then Lambda for a single view as its value and
 * confidence change, including a view that agrees with equilibrium.
 */
import { posterior, viewResponse, viewWeights } from '../src/index';
import { RISK_AVERSION, implied, market, row, views } from './setup';

const TAU = 0.05;
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;

for (const [title, sd] of [
  ['Default confidence (sd 2%)', 0.02],
  ['Low confidence (sd 10%)', 0.1],
] as const) {
  const list = views({ 1: { surprise: 0.02, sd }, 2: { surprise: 0.01, sd } });
  const post = posterior(market.covariance, implied, list, TAU);
  if (post === null) throw new Error('rejected');
  const start = viewResponse(list, implied);
  const answer = viewResponse(list, post.means);
  console.log(title);
  console.log(row(['', 'P Pi', 'Q', 'P mu_BL', 'way'], 11));
  list.forEach((view, k) => {
    const s = start[k] ?? 0;
    const a = answer[k] ?? 0;
    console.log(
      row([`view ${String(k + 1)}`, pct(s), pct(view.value), pct(a), `${(((a - s) / (view.value - s)) * 100).toFixed(1)}%`], 11),
    );
  });
  console.log();
}

console.log('Lambda for a single view on asset 2, against its value and its standard deviation');
console.log(row(['minus Pi', 'sd 1%', 'sd 2%', 'sd 5%'], 11));
for (const surprise of [-0.01, 0, 0.01, 0.02]) {
  const cells = [0.01, 0.02, 0.05].map((sd) => {
    const view = { pick: [0, 1, 0, 0, 0, 0], value: (implied[1] ?? 0) + surprise, uncertainty: sd * sd };
    return (viewWeights(market.covariance, market.weights, [view], TAU, RISK_AVERSION)?.[0] ?? NaN).toFixed(4);
  });
  console.log(row([pct(surprise), ...cells], 11));
}
console.log('A view equal to equilibrium (minus Pi = 0) still gets a positive weight.');
