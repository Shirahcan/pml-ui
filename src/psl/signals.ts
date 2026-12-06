/**
 * The evaluator's two failure channels, shared by evaluator.ts and modern.ts (helpers 01c).
 *
 *  - `Signal`: break / continue / return, RETURNED up the statement executor, never thrown.
 *  - `PslSoftFail`: a runtime fault, thrown internally and caught at the top boundary as `{ ok: false }`.
 *    `PslThrow` is a PSL `throw`: a soft fail that carries the thrown VALUE, so `catch (e)` receives it and an
 *    uncaught one ends the run like any other fault.
 */

import type { Value } from './values';

export interface RuntimeDiagnostic {
  code: string;
  message: string;
  line?: number;
  col?: number;
}

export type Signal =
  | { kind: 'normal' }
  | { kind: 'return'; value: Value }
  | { kind: 'break' }
  | { kind: 'continue' };

export const NORMAL: Signal = { kind: 'normal' };

export class PslSoftFail extends Error {
  constructor(readonly diag: RuntimeDiagnostic) {
    super(diag.message);
  }
}

export class PslThrow extends PslSoftFail {
  constructor(
    readonly value: Value,
    message: string,
    line: number,
    col: number,
  ) {
    super({ code: 'uncaught-throw', message, line, col });
  }
}
