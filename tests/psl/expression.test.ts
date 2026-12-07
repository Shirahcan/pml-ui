import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Program } from '../../src/psl/ast';
import { evaluateExpression, walkScope } from '../../src/psl/expression';
import { typeName } from '../../src/psl/values';

/**
 * BWL arithmetic (2026-12-07). `expression-cases.json` is a byte-identical copy of pml-kit's
 * resources/psl/expression-cases.json (pml-kit's ExpressionTest proves its stored programs are what the PHP compiler
 * makes): the browser must reach the same answer the server does, case by case.
 */
const file = JSON.parse(readFileSync(join(__dirname, 'expression-cases.json'), 'utf8')) as {
  today: string;
  saved: Record<string, string>;
  cases: { name: string; program: Program; expect: { text?: string; type?: string; error?: string } }[];
};

describe('evaluateExpression (shared cases with pml-kit)', () => {
  it.each(file.cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const r = evaluateExpression(c.program, file.saved, file.today);
    if (c.expect.error !== undefined) {
      expect(r).toEqual({ ok: false, message: c.expect.error });
      return;
    }
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.text).toBe(c.expect.text);
      expect(typeName(r.value)).toBe(c.expect.type);
    }
  });
});

describe('walkScope', () => {
  it('makes maps, ordered lists, numbers and booleans from flat keys, and keeps a leading zero as text', () => {
    const scope = walkScope({ 'a.b': '1.50', 'xs.1': 'second', 'xs.0': 'first', yes: 'false', id: '007', n: 'Ada' });
    expect((scope.a as Map<string, unknown>).get('b')?.toString()).toBe('1.5');
    expect(scope.xs).toEqual(['first', 'second']);
    expect(scope.yes).toBe(false);
    expect(scope.id).toBe('007');
    expect(scope.n).toBe('Ada');
  });
});
