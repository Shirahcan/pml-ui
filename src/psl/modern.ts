/**
 * The evaluator's JS-like half (disposable helpers 01c): arrow functions, template literals, `?.` chains, spread,
 * destructuring with defaults, default / rest / pattern parameters, `switch`, `try` / `catch` / `finally`, `throw`
 * and `for...of`. Plain functions over a small {@link ModernHost} the Evaluator hands in, so evaluator.ts stays the
 * one place that owns the step budget and the soft-fail boundary.
 *
 * PSL has no `undefined`: a default applies when the value is null (missing or null), and `?.` stops at null.
 */

import type { ArrowFunc, Block, Node, OptionalChain, Param, Pattern, Pos, Template } from './ast';
import type { Environment } from './environment';
import { Environment as Env } from './environment';
import { NORMAL, PslSoftFail, PslThrow, type Signal } from './signals';
import { Decimal, PslFunction, ReactiveState, equals, typeName, valueToString, type PslMap, type Value } from './values';

export interface ModernHost {
  evalExpr(node: Node, env: Environment): Value;
  execBody(body: Node[], env: Environment): Signal;
  callFunction(callee: Value, args: Value[], node: Pos): Value;
  memberOf(obj: Value, name: string, node: Pos): Value;
  indexOf(obj: Value, key: Value, node: Pos): Value;
  fail(code: string, message: string, node: Pos): PslSoftFail;
  tick(node: Pos): void;
}

/** List elements or call arguments, with `...xs` spread in place (a list, or a string's characters). */
export function evalElements(host: ModernHost, nodes: Node[], env: Environment): Value[] {
  const out: Value[] = [];
  for (const n of nodes) {
    if (n.type !== 'Spread') {
      out.push(host.evalExpr(n, env));
      continue;
    }
    const v = host.evalExpr(n.argument, env);
    if (Array.isArray(v)) {
      out.push(...v);
    } else if (typeof v === 'string') {
      out.push(...Array.from(v));
    } else {
      throw host.fail('type-mismatch', `Cannot spread a ${typeName(v)} into a list.`, n);
    }
  }

  return out;
}

/** A map literal; `...other` copies another map's entries in, later keys win. */
export function evalMapEntries(host: ModernHost, entries: ({ key: string; value: Node } | { spread: Node })[], env: Environment, node: Pos): PslMap {
  const map: PslMap = new Map();
  for (const entry of entries) {
    if (!('spread' in entry)) {
      map.set(entry.key, host.evalExpr(entry.value, env));
      continue;
    }
    const v = host.evalExpr(entry.spread, env);
    const source = v instanceof ReactiveState ? null : v;
    if (!(source instanceof Map)) {
      throw host.fail('type-mismatch', `Cannot spread a ${typeName(v)} into a map.`, node);
    }
    for (const [k, val] of source) {
      map.set(k, val);
    }
  }

  return map;
}

export function evalTemplate(host: ModernHost, node: Template, env: Environment): string {
  let out = node.quasis[0] ?? '';
  node.expressions.forEach((e, i) => {
    out += valueToString(host.evalExpr(e, env)) + (node.quasis[i + 1] ?? '');
  });

  return out;
}

/** An arrow is an ordinary PSL function; an expression body becomes `{ return <expr>; }`. */
export function makeArrow(node: ArrowFunc, env: Environment): PslFunction {
  const body: Block = node.expressionBody
    ? { type: 'Block', line: node.line, col: node.col, body: [{ type: 'Return', value: node.body, line: node.line, col: node.col }] }
    : (node.body as Block);

  return new PslFunction(node.params, body, env);
}

const SHORT = Symbol('short-circuit');

/** `a?.b.c`: the chain is null as soon as a `?.` link meets null; a plain link on null still fails, as in JS. */
export function evalOptionalChain(host: ModernHost, node: OptionalChain, env: Environment): Value {
  const v = link(host, node.expression, env);

  return v === SHORT ? null : v;
}

function link(host: ModernHost, node: Node, env: Environment): Value | typeof SHORT {
  switch (node.type) {
    case 'OptionalMember':
    case 'Member': {
      const obj = link(host, node.object, env);
      if (obj === SHORT || (obj === null && node.type === 'OptionalMember')) {
        return SHORT;
      }
      host.tick(node);

      return host.memberOf(obj, node.name, node);
    }
    case 'OptionalIndex':
    case 'Index': {
      const obj = link(host, node.object, env);
      if (obj === SHORT || (obj === null && node.type === 'OptionalIndex')) {
        return SHORT;
      }
      host.tick(node);

      return host.indexOf(obj, host.evalExpr(node.index, env), node);
    }
    case 'OptionalCall':
    case 'Call': {
      const callee = link(host, node.callee, env);
      if (callee === SHORT || (callee === null && node.type === 'OptionalCall')) {
        return SHORT;
      }

      return host.callFunction(callee, evalElements(host, node.args, env), node);
    }
    default:
      return host.evalExpr(node, env);
  }
}

/** Bind a called function's parameters: plain, `= default` (read with the earlier ones in scope), `...rest`, pattern. */
export function bindParams(host: ModernHost, params: Param[], args: Value[], env: Environment, node: Pos): void {
  params.forEach((p, i) => {
    if (p.rest) {
      env.define(p.name as string, args.slice(i), false);

      return;
    }
    let v: Value = i < args.length ? args[i] : null;
    if (v === null && p.default) {
      v = host.evalExpr(p.default, env);
    }
    if (p.pattern) {
      bindPattern(host, p.pattern, v, env, false, node);
    } else {
      env.define(p.name as string, v, false);
    }
  });
}

/** Put a value into a name or a `{...}` / `[...]` pattern, declaring each name in `env`. */
export function bindPattern(host: ModernHost, target: Pattern, value: Value, env: Environment, isConst: boolean, node: Pos): void {
  if (target.type === 'Identifier') {
    if (env.hasLocal(target.name)) {
      throw host.fail('duplicate-declaration', `"${target.name}" is already declared in this scope.`, target);
    }
    env.define(target.name, value, isConst);

    return;
  }

  if (target.type === 'ObjectPattern') {
    const source = value instanceof ReactiveState ? null : value;
    if (!(source instanceof Map)) {
      throw host.fail('type-mismatch', `Cannot destructure a ${typeName(value)} with "{...}"; it needs a map.`, target);
    }
    const taken = new Set<string>();
    for (const prop of target.properties) {
      taken.add(prop.key);
      let v: Value = source.has(prop.key) ? (source.get(prop.key) as Value) : null;
      if (v === null && prop.default) {
        v = host.evalExpr(prop.default, env);
      }
      bindPattern(host, prop.target, v, env, isConst, node);
    }
    if (target.rest !== null) {
      const rest: PslMap = new Map([...source].filter(([k]) => !taken.has(k)));
      bindPattern(host, { type: 'Identifier', name: target.rest, line: target.line, col: target.col }, rest, env, isConst, node);
    }

    return;
  }

  const list = typeof value === 'string' ? Array.from(value) : value;
  if (!Array.isArray(list)) {
    throw host.fail('type-mismatch', `Cannot destructure a ${typeName(value)} with "[...]"; it needs a list.`, target);
  }
  target.elements.forEach((el, i) => {
    if (el === null) {
      return;
    }
    let v: Value = i < list.length ? list[i] : null;
    if (v === null && el.default) {
      v = host.evalExpr(el.default, env);
    }
    bindPattern(host, el.target, v, env, isConst, node);
  });
  if (target.rest !== null) {
    bindPattern(host, { type: 'Identifier', name: target.rest, line: target.line, col: target.col }, list.slice(target.elements.length), env, isConst, node);
  }
}

/** Run one of the JS-like statements, or null when `node` is not one. */
export function execModernStatement(host: ModernHost, node: Node, env: Environment): Signal | null {
  switch (node.type) {
    case 'PatternDecl':
      bindPattern(host, node.pattern, host.evalExpr(node.init, env), env, node.kind === 'const', node);

      return NORMAL;

    case 'Throw': {
      const value = host.evalExpr(node.argument, env);
      throw new PslThrow(value, thrownMessage(value), node.line, node.col);
    }

    case 'Switch': {
      const d = host.evalExpr(node.discriminant, env);
      let start = node.cases.findIndex((c) => c.test !== null && equals(host.evalExpr(c.test, env), d));
      if (start < 0) {
        start = node.cases.findIndex((c) => c.test === null);
      }
      if (start < 0) {
        return NORMAL;
      }
      const scope = new Env(env); // one scope for every case, as in JS
      for (let i = start; i < node.cases.length; i += 1) {
        const signal = host.execBody(node.cases[i].body, scope);
        if (signal.kind === 'break') {
          return NORMAL;
        }
        if (signal.kind !== 'normal') {
          return signal; // return, or a continue for the loop around the switch
        }
      }

      return NORMAL;
    }

    case 'Try':
      return execTry(host, node, env);

    case 'ForOf': {
      const v = host.evalExpr(node.iterable, env);
      const items: Value[] | null = Array.isArray(v)
        ? v
        : typeof v === 'string'
          ? Array.from(v)
          : v instanceof Map
            ? [...v].map(([k, val]) => [k, val])
            : null;
      if (items === null) {
        throw host.fail('not-iterable', `Cannot loop over a ${typeName(v)}.`, node);
      }
      for (const item of items) {
        host.tick(node);
        const loopEnv = new Env(env);
        bindPattern(host, node.target, item, loopEnv, node.kind === 'const', node);
        const signal = host.execBody(node.body.body, new Env(loopEnv));
        if (signal.kind === 'break') {
          break;
        }
        if (signal.kind === 'return') {
          return signal;
        }
      }

      return NORMAL;
    }

    default:
      return null;
  }
}

/**
 * `try`: a PSL `throw` gives `catch (e)` its value; a runtime fault (divide by zero, a bad index...) gives a map
 * `{code, message}`. Running out of steps is NEVER caught: the budget is what keeps a visitor's tab alive.
 * `finally` always runs, and a return / break from it wins, as in JS.
 */
function execTry(host: ModernHost, node: Extract<Node, { type: 'Try' }>, env: Environment): Signal {
  let signal: Signal = NORMAL;
  let pending: PslSoftFail | null = null;
  try {
    signal = host.execBody(node.block.body, new Env(env));
  } catch (e) {
    if (!(e instanceof PslSoftFail) || e.diag.code === 'budget-exceeded') {
      throw e;
    }
    if (node.handler === null) {
      pending = e;
    } else {
      const catchEnv = new Env(env);
      if (node.param !== null) {
        const caught: Value = e instanceof PslThrow
          ? e.value
          : new Map<string, Value>([['code', e.diag.code], ['message', e.diag.message]]);
        bindPattern(host, node.param, caught, catchEnv, false, node);
      }
      try {
        signal = host.execBody(node.handler.body, catchEnv);
      } catch (inner) {
        if (node.finalizer === null || !(inner instanceof PslSoftFail) || inner.diag.code === 'budget-exceeded') {
          throw inner;
        }
        pending = inner;
      }
    }
  }
  if (node.finalizer !== null) {
    const fin = host.execBody(node.finalizer.body, new Env(env));
    if (fin.kind !== 'normal') {
      return fin;
    }
  }
  if (pending !== null) {
    throw pending;
  }

  return signal;
}

/** What an uncaught `throw` says: a string as itself, a map's `message`, anything else written out. */
function thrownMessage(value: Value): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value instanceof Map && typeof value.get('message') === 'string') {
    return value.get('message') as string;
  }

  return value instanceof Decimal ? value.toString() : valueToString(value);
}
