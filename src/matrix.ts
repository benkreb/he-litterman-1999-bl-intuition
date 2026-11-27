import { solve } from './linalg';
import type { Matrix } from './types';

/**
 * Kucuk matris yardimcilari. Ters matris HIC kurulmuyor; `A⁻¹B` her yerde
 * sutun sutun cozulen bir sistem (PRD 10 §5.1).
 */

export function transpose(matrix: Matrix): number[][] {
  const columns = matrix[0]?.length ?? 0;
  return Array.from({ length: columns }, (_, j) => matrix.map((row) => row[j] ?? 0));
}

export function multiply(a: Matrix, b: Matrix): number[][] {
  const inner = b.length;
  const columns = b[0]?.length ?? 0;
  return a.map((row) =>
    Array.from({ length: columns }, (_, j) => {
      let sum = 0;
      for (let k = 0; k < inner; k += 1) sum += (row[k] ?? 0) * (b[k]?.[j] ?? 0);
      return sum;
    }),
  );
}

export function matVec(matrix: Matrix, vector: readonly number[]): number[] {
  return matrix.map((row) => row.reduce((sum, value, j) => sum + value * (vector[j] ?? 0), 0));
}

export function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, value, i) => sum + value * (b[i] ?? 0), 0);
}

export function identity(n: number): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  );
}

/** `A⁻¹B`, B'nin her sutunu icin ayri bir sistem. Tekil A'da `null`. */
export function solveColumns(a: Matrix, b: Matrix): number[][] | null {
  const columns = transpose(b);
  const solved: number[][] = [];
  for (const column of columns) {
    const x = solve(a, column);
    if (x === null) return null;
    solved.push(x);
  }
  return transpose(solved);
}

/**
 * 2-norm kosul sayisi, simetrik pozitif tanimli bir matris icin: en buyuk ve
 * en kucuk ozdegerin orani. Kuvvet yontemi; Σ icin yeterli dogrulukta.
 */
export function conditionNumber(matrix: Matrix): number {
  const n = matrix.length;
  const power = (apply: (v: number[]) => number[] | null): number => {
    let v = Array.from({ length: n }, (_, i) => 1 + i / n);
    let value = 0;
    for (let iteration = 0; iteration < 200; iteration += 1) {
      const next = apply(v);
      if (next === null) return Number.POSITIVE_INFINITY;
      const norm = Math.sqrt(dot(next, next));
      if (norm === 0 || !Number.isFinite(norm)) return Number.POSITIVE_INFINITY;
      value = norm / Math.sqrt(dot(v, v));
      v = next.map((x) => x / norm);
    }
    return value;
  };
  const largest = power((v) => matVec(matrix, v));
  const inverseLargest = power((v) => solve(matrix, v));
  return largest * inverseLargest;
}
