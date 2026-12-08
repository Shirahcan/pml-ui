import type { Program } from './ast';
import { Evaluator } from './evaluator';
import { buildStdlib } from './stdlib';
import { Decimal, truthy, valueToString, type PslMap, type Value } from './values';

/**
 * One PSL expression worked out over a walk's flat saved values, in the browser (BWL arithmetic, walk audit finding
 * 5, 2026-12-07). The server compiled it (pml-kit `Expression::compile`, `return <expr>`); this runs that program with
 * the SAME scope rules as pml-kit `Expression::scope`, proved by the shared `expression-cases.json`.
 */

/** A saved value that is a plain decimal number reads as a number; a leading zero (`0123`) stays text. */
const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/;

type Tree = { [key: string]: Tree | Value };

function leaf(value: unknown): Value {
  if (value === null || typeof value === 'boolean') return value;
  const text = String(value);
  if (text === 'true' || text === 'false') return text === 'true';
  return NUMBER.test(text) ? Decimal.fromString(text) : text;
}

function isTree(v: unknown): v is Tree {
  return typeof v === 'object' && v !== null && !(v instanceof Decimal) && !(v instanceof Map) && !Array.isArray(v);
}

function toPsl(node: Tree | Value): Value {
  if (!isTree(node)) return node as Value;
  const keys = Object.keys(node);
  if (keys.length > 0 && keys.every((k) => /^\d+$/.test(k))) {
    return keys.sort((a, b) => Number(a) - Number(b)).map((k) => toPsl(node[k]));
  }
  const map: PslMap = new Map();
  for (const k of keys) map.set(k, toPsl(node[k]));
  return map;
}

/**
 * `plan.total` becomes `plan` (a map) holding `total`; keys that are all digits make a list; plain decimals are numbers
 * and `true`/`false` booleans; everything else is text.
 *
 * ⚠ A name that has a value of its own reads as that value, and the dotted keys under it are left out (pml-kit
 * v0.59.1). A walk's fetch saves `total` plus `total.value` and `total.id`; while the map won, `total == due` compared
 * a map with a number and was false for every fetched number (test box 2026-12-08).
 */
function underAValue(key: string, flat: Record<string, unknown>): boolean {
  let head = key;
  for (let cut = head.lastIndexOf('.'); cut !== -1; cut = head.lastIndexOf('.')) {
    head = head.slice(0, cut);
    if (Object.prototype.hasOwnProperty.call(flat, head) && flat[head] !== null && flat[head] !== undefined) return true;
  }
  return false;
}

export function walkScope(flat: Record<string, unknown>): Record<string, Value> {
  const tree: Tree = {};
  for (const [key, value] of Object.entries(flat)) {
    if (underAValue(key, flat)) continue;
    const parts = key.split('.');
    let at: Tree = tree;
    parts.forEach((part, i) => {
      if (i === parts.length - 1) {
        if (!isTree(at[part])) at[part] = leaf(value);
      } else {
        if (!isTree(at[part])) at[part] = {};
        at = at[part] as Tree;
      }
    });
  }
  const out: Record<string, Value> = {};
  for (const [k, v] of Object.entries(tree)) out[k] = toPsl(v);
  return out;
}

export type ExpressionResult = { ok: true; value: Value; text: string; truthy: boolean } | { ok: false; message: string };

/** Work a compiled expression out; `today` (YYYY-MM-DD) is given, never read from the clock. Never throws. */
export function evaluateExpression(program: Program, flat: Record<string, unknown>, today?: string): ExpressionResult {
  try {
    // As runPsl does: the standard library under the walk's names, "today" only as given.
    const result = new Evaluator({ maxSteps: 100_000, now: today }).run(program, { ...buildStdlib(), ...walkScope(flat) });
    if (!result.ok) {
      return { ok: false, message: result.diagnostics[0]?.message ?? 'The expression could not be worked out.' };
    }
    const value = result.value;
    return { ok: true, value, text: valueToString(value), truthy: truthy(value) };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'The expression could not be worked out.' };
  }
}
