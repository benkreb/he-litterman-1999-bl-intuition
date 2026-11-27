/**
 * w_BL - w_mkt split into layers: the scale -tau/(1+tau) w_mkt and one layer
 * per view, P_k Lambda_k / (1+tau). Lambda comes from the paper's closed
 * form; the total comes straight from the optimiser with Sigma + M. The two
 * are computed independently and the gap between them is printed.
 */
import { decompose } from '../src/index';
import { RISK_AVERSION, implied, market, row, views } from './setup';

const TAU = 0.05;
const base = { surprise: 0.02, sd: 0.02 };
const cases = [
  ['Default: views 1 and 2', ['1', '2'], views({ 1: base, 2: { surprise: 0.01, sd: 0.02 } })],
  ['Aligned: views 1 and 3 both favour asset 1', ['1', '3'], views({ 1: base, 3: base })],
  [
    'Conflicting: view 3 says asset 1 beats asset 2 by 2 points LESS',
    ['1', '3'],
    views({ 1: base, 3: { surprise: -0.02, sd: 0.02 } }),
  ],
  ['No views', [], []],
] as const;

for (const [title, names, list] of cases) {
  const result = decompose(market.covariance, market.weights, implied, list, TAU, RISK_AVERSION);
  if (result === null) throw new Error('rejected');
  console.log(title);
  console.log(row(['', ...market.weights.map((_, i) => `asset ${String(i + 1)}`)]));
  console.log(row(['scale', ...result.scale.map((v) => v.toFixed(3))]));
  result.views.forEach((layer, k) => {
    console.log(row([`view ${names[k] ?? '?'}`, ...layer.map((v) => v.toFixed(3))]));
  });
  console.log(row(['sum', ...result.sum.map((v) => v.toFixed(3))]));
  console.log(row(['direct', ...result.total.map((v) => v.toFixed(3))]));
  console.log(
    `  Lambda = [${result.lambda.map((v) => v.toFixed(4)).join(', ')}]   largest gap between sum and direct: ${result.error.toExponential(1)}\n`,
  );
}
