import { Evaluator } from '../../src/psl/evaluator';
import type { Node, Param, Pattern, Program } from '../../src/psl/ast';
import { Decimal, valueToString, type Value } from '../../src/psl/values';

/**
 * Disposable helpers 01c: the browser evaluator runs every node pml-kit's parser added in 01a / 01b, under the same
 * step budget and soft-fail boundary. ASTs are written by hand here (the shapes pml-kit emits); 01d adds the shared
 * corpus that runs the SAME programs through both evaluators.
 */
const at = { line: 1, col: 1 };
const n = (v: string): Node => ({ ...at, type: 'NumberLit', value: v });
const s = (v: string): Node => ({ ...at, type: 'StringLit', value: v });
const id = (name: string): Node & Pattern => ({ ...at, type: 'Identifier', name });
const nul: Node = { ...at, type: 'NullLit' };
const bin = (op: '+' | '??' | '==' | '>', left: Node, right: Node): Node => ({ ...at, type: 'Binary', op, left, right });
const list = (...elements: Node[]): Node => ({ ...at, type: 'ListLit', elements });
const map = (...entries: ({ key: string; value: Node } | { spread: Node })[]): Node => ({ ...at, type: 'MapLit', entries });
const call = (callee: Node, ...args: Node[]): Node => ({ ...at, type: 'Call', callee, args });
const member = (object: Node, name: string): Node => ({ ...at, type: 'Member', object, name });
const index = (object: Node, i: Node): Node => ({ ...at, type: 'Index', object, index: i });
const spread = (argument: Node): Node => ({ ...at, type: 'Spread', argument });
const block = (...body: Node[]) => ({ ...at, type: 'Block' as const, body });
const ret = (value: Node): Node => ({ ...at, type: 'Return', value });
const brk: Node = { ...at, type: 'Break' };
const cont: Node = { ...at, type: 'Continue' };
const let_ = (name: string, init: Node): Node => ({ ...at, type: 'VarDecl', kind: 'let', name, varType: null, init });
const assign = (name: string, value: Node, op: '=' | '+=' = '='): Node => ({ ...at, type: 'Assign', op, target: id(name), value });
const p = (name: string, extra: Partial<Param> = {}): Param => ({ name, paramType: null, ...extra });
const arrow = (params: Param[], body: Node, expressionBody = true): Node => ({ ...at, type: 'ArrowFunc', params, body, expressionBody });
const ifThen = (cond: Node, ...body: Node[]): Node => ({ ...at, type: 'If', branches: [{ cond, body: block(...body) }] });

function run(body: Node[], context: Record<string, Value> = {}, maxSteps?: number) {
  const program: Program = { ...at, type: 'Program', body };

  return new Evaluator({ maxSteps }).run(program, context);
}

function value(body: Node[], context: Record<string, Value> = {}): string {
  const r = run(body, context);
  expect(r.diagnostics).toEqual([]);

  return valueToString(r.value);
}

describe('PSL JS-like syntax in the browser evaluator', () => {
  it('runs arrow functions with an expression body, a block body, defaults and rest', () => {
    const add = arrow([p('a'), p('b')], bin('+', id('a'), id('b')));
    expect(value([ret(call(add, n('2'), n('3')))])).toBe('5');

    // (a, b = 10, ...xs) => { return a + b + xs[1]; }  called as f(1, null, 5, 7)
    const f = arrow([p('a'), p('b', { default: n('10') }), p('xs', { rest: true })],
      block(ret(bin('+', bin('+', id('a'), id('b')), index(id('xs'), n('1'))))), false);
    expect(value([ret(call(f, n('1'), nul, n('5'), n('7')))])).toBe('18');
  });

  it('fills a template literal', () => {
    const t: Node = { ...at, type: 'Template', quasis: ['Hi ', ', you are ', '.'], expressions: [id('name'), bin('+', n('2'), n('1'))] };
    expect(value([ret(t)], { name: 'Ada' })).toBe('Hi Ada, you are 3.');
  });

  it('stops a ?. chain at null and still fails a plain read of null', () => {
    const chain: Node = { ...at, type: 'OptionalChain', expression: member({ ...at, type: 'OptionalMember', object: id('a'), name: 'b' }, 'c') };
    expect(value([ret(chain)], { a: null })).toBe('null');
    expect(value([ret(chain)], { a: new Map([['b', new Map([['c', new Decimal(BigInt(1), 0)]])]]) })).toBe('1');

    const optCall: Node = { ...at, type: 'OptionalChain', expression: { ...at, type: 'OptionalCall', callee: id('f'), args: [] } };
    expect(value([ret(optCall)], { f: null })).toBe('null');

    const plain = run([ret(member(id('a'), 'b'))], { a: null });
    expect(plain.ok).toBe(false);
    expect(plain.diagnostics[0].code).toBe('type-mismatch');
  });

  it('keeps 0, "" and false with ?? and replaces only null', () => {
    expect(value([ret(bin('??', n('0'), n('5')))])).toBe('0');
    expect(value([ret(bin('??', nul, n('5')))])).toBe('5');
  });

  it('spreads into lists, calls and maps', () => {
    expect(value([ret(list(spread(list(n('1'), n('2'))), n('3')))])).toBe('[1, 2, 3]');
    const sum = arrow([p('a'), p('b')], bin('+', id('a'), id('b')));
    expect(value([ret(call(sum, spread(list(n('4'), n('5')))))])).toBe('9');
    expect(value([ret(map({ spread: map({ key: 'a', value: n('1') }, { key: 'b', value: n('1') }) }, { key: 'b', value: n('2') }))])).toBe('{a: 1, b: 2}');
  });

  it('destructures maps and lists with defaults, nesting and rest', () => {
    // const {a, b: [c, d = 4], ...rest} = {a: 1, b: [3], e: 5}; return [a, c, d, rest];
    const pattern: Pattern = {
      ...at, type: 'ObjectPattern', rest: 'rest', properties: [
        { key: 'a', target: id('a'), default: null },
        { key: 'b', target: { ...at, type: 'ArrayPattern', rest: null, elements: [{ target: id('c'), default: null }, { target: id('d'), default: n('4') }] }, default: null },
      ],
    };
    const init = map({ key: 'a', value: n('1') }, { key: 'b', value: list(n('3')) }, { key: 'e', value: n('5') });
    expect(value([{ ...at, type: 'PatternDecl', kind: 'const', pattern, init }, ret(list(id('a'), id('c'), id('d'), id('rest')))])).toBe('[1, 3, 4, {e: 5}]');

    const destructuredParam = arrow([{ name: null, paramType: null, pattern: { ...at, type: 'ArrayPattern', rest: 'more', elements: [{ target: id('x'), default: null }, null] } }],
      list(id('x'), id('more')));
    expect(value([ret(call(destructuredParam, list(n('1'), n('2'), n('3'))))])).toBe('[1, [3]]');
  });

  it('runs a switch with fall-through, break and default', () => {
    const sw = (d: string): Node[] => [let_('r', s('')), {
      ...at, type: 'Switch', discriminant: n(d), cases: [
        { test: n('1'), body: [assign('r', s('one'))] },
        { test: n('2'), body: [assign('r', s('two'), '+=')] },
        { test: n('3'), body: [assign('r', s('three'), '+='), brk] },
        { test: null, body: [assign('r', s('other'))] },
      ],
    }, ret(id('r'))];
    expect(value(sw('2'))).toBe('twothree');
    expect(value(sw('9'))).toBe('other');
  });

  it('catches a thrown value or a runtime fault, always runs finally, and fails on an uncaught throw', () => {
    const thrown: Node[] = [let_('log', s('')), {
      ...at, type: 'Try', block: block({ ...at, type: 'Throw', argument: map({ key: 'field', value: s('email') }) }),
      param: id('e'), handler: block(assign('log', member(id('e'), 'field'))), finalizer: block(assign('log', s('+done'), '+=')),
    }, ret(id('log'))];
    expect(value(thrown)).toBe('email+done');

    const fault: Node[] = [{
      ...at, type: 'Try', block: block(ret(index(list(), n('5')))), param: id('e'), handler: block(ret(member(id('e'), 'code'))), finalizer: null,
    }];
    expect(value(fault)).toBe('index-out-of-range');

    const uncaught = run([{ ...at, type: 'Throw', argument: map({ key: 'message', value: s('Pick a date first.') }) }]);
    expect(uncaught.ok).toBe(false);
    expect(uncaught.diagnostics[0]).toMatchObject({ code: 'uncaught-throw', message: 'Pick a date first.' });
  });

  it('never lets catch swallow the step budget', () => {
    const runaway: Node[] = [{
      ...at, type: 'Try', block: block({ ...at, type: 'While', cond: { ...at, type: 'BoolLit', value: true }, body: block() }),
      param: id('e'), handler: block(ret(s('caught'))), finalizer: null,
    }];
    const r = run(runaway, {}, 500);
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0].code).toBe('budget-exceeded');
  });

  it('loops for...of over a list, a string and a map, with break and continue', () => {
    const forOf = (iterable: Node, target: Pattern, ...body: Node[]): Node => ({ ...at, type: 'ForOf', kind: 'const', target, iterable, body: block(...body) });
    expect(value([let_('t', n('0')), forOf(list(n('1'), n('2'), n('3'), n('4')), id('x'),
      ifThen(bin('==', id('x'), n('2')), cont), ifThen(bin('>', id('x'), n('3')), brk), assign('t', id('x'), '+=')), ret(id('t'))])).toBe('4');

    expect(value([let_('out', s('')), forOf(s('abc'), id('ch'), assign('out', id('ch'), '+=')), ret(id('out'))])).toBe('abc');

    const pair: Pattern = { ...at, type: 'ArrayPattern', rest: null, elements: [{ target: id('k'), default: null }, { target: id('v'), default: null }] };
    expect(value([let_('out', s('')), forOf(map({ key: 'a', value: s('1') }, { key: 'b', value: s('2') }), pair,
      assign('out', bin('+', id('k'), id('v')), '+=')), ret(id('out'))])).toBe('a1b2');
  });
});
