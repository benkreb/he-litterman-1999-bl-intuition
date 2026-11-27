/**
 * The derivation, step by step: prior, views, precisions, posterior,
 * weights. Default views: asset 1 two points above equilibrium, asset 3 one
 * point above asset 4; both with a standard deviation of 2 per cent.
 */
import { derivationSteps } from '../src/index';
import { RISK_AVERSION, implied, market, row, views } from './setup';

const TAU = 0.05;
const list = views({ 1: { surprise: 0.02, sd: 0.02 }, 2: { surprise: 0.01, sd: 0.02 } });
const steps = derivationSteps(market.covariance, market.weights, implied, list, TAU, RISK_AVERSION);
if (steps === null) throw new Error('rejected');
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
const assets = ['', ...market.weights.map((_, i) => `asset ${String(i + 1)}`)];

console.log('1. prior  mu ~ N(Pi, tau Sigma)');
console.log(row(assets));
console.log(row(['Pi', ...steps.prior.implied.map(pct)]));
console.log(row(['+/- sd', ...steps.prior.sd.map(pct)]));

console.log('\n2. views  Q | mu ~ N(P mu, Omega)');
steps.views.forEach((view, k) => {
  console.log(
    `  view ${String(k + 1)}: P = [${view.pick.join(' ')}]  Q = ${pct(view.value)}  sd = ${pct(Math.sqrt(view.uncertainty))}`,
  );
});

console.log('\n3. precisions, each view taken alone');
steps.precision.forEach((item, k) => {
  console.log(
    `  view ${String(k + 1)}: prior ${item.prior.toFixed(0)}  view ${item.view.toFixed(0)}  share of the view ${(item.share * 100).toFixed(1)}%`,
  );
});

console.log('\n4. posterior  mu_BL = M [(tau Sigma)^-1 Pi + P\' Omega^-1 Q]');
console.log(row(assets));
console.log(row(['Pi', ...steps.prior.implied.map(pct)]));
console.log(row(['mu_BL', ...steps.posterior.means.map(pct)]));

console.log('\n5. weights');
console.log(row(assets));
console.log(row(['w_mkt', ...steps.weights.market.map((w) => w.toFixed(3))]));
console.log(row(['Sigma', ...steps.weights.sigma.map((w) => w.toFixed(3))]));
console.log(row(['Sigma+M', ...steps.weights.posterior.map((w) => w.toFixed(3))]));
