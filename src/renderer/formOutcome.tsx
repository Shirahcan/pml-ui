/**
 * What a form's send can answer besides "sent" (disposable helpers 04a): errors that belong under particular fields,
 * and results to show in place of the thank-you (a message, a table, a list, and the plain lines of what was done).
 * A product's `submitForm` may return a {@link FormOutcome}; a plain `void` keeps the form's own success message, so
 * every existing form behaves exactly as before.
 */
import * as React from 'react';

import type { FieldDeclaration } from '../helper/helperValidation';

export type FormResultItem =
  | { kind: 'say'; text: string }
  | { kind: 'table'; rows: Record<string, unknown>[]; columns?: string[] | null }
  | { kind: 'list'; items: unknown[] }
  /** SWL `ask(form)` (disposable helpers 06d): the next form the page should show; drawn by HelperView, never here. */
  | { kind: 'ask'; form: string };

/** The form a send asked to show next (`ask("key")`), or null. */
export function askedForm(outcome: FormOutcome): string | null {
  const item = (outcome.ui ?? []).find((i): i is { kind: 'ask'; form: string } => i.kind === 'ask');

  return item && typeof item.form === 'string' && item.form !== '' ? item.form : null;
}

export interface FormOutcome {
  /** field name => what to fix, drawn under that field; the form stays open as filled in. */
  fieldErrors?: Record<string, string>;
  /** What to show instead of the form's success message. */
  ui?: FormResultItem[];
  /** The plain lines of what was done ("Updated your city"), shown after the results. */
  steps?: string[];
}

export function isFormOutcome(value: unknown): value is FormOutcome {
  return typeof value === 'object' && value !== null && ('fieldErrors' in value || 'ui' in value || 'steps' in value);
}

/** The field errors of the form being rendered; a field reads its own by name. */
export const FormErrorsContext = React.createContext<Record<string, string>>({});

/**
 * The declared rules of the form being rendered (none on an ordinary page). A field declared as a file is drawn as a
 * file picker whatever kind the page gave it: only a form whose host declares fields can take a file at all.
 */
export const FormDeclaredContext = React.createContext<readonly FieldDeclaration[]>([]);

/** The id a field's error line carries, for its control's `aria-describedby`. */
export function fieldErrorId(name: string): string {
  return `field-error-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

/** The error line under a field (nothing when the field has none). */
export function FieldError({ name, message }: { name: string; message?: string }): React.JSX.Element | null {
  if (!message) {
    return null;
  }

  // A span, not a p: it sits inside the field's <label>, which only allows phrasing content.
  return (
    <span id={fieldErrorId(name)} className="mt-1 block text-sm text-red-700">
      {message}
    </span>
  );
}

function cell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'object') {
    const label = (value as Record<string, unknown>).label ?? (value as Record<string, unknown>).title;

    return typeof label === 'string' ? label : '';
  }

  return String(value);
}

/** The results of a send, in the page's own surface: messages, then tables and lists, then what was done. */
export function FormResults({ outcome, fallback }: { outcome: FormOutcome; fallback: string }): React.JSX.Element {
  const items = (outcome.ui ?? []).filter((i): i is Exclude<FormResultItem, { kind: 'ask' }> => i.kind !== 'ask');
  const steps = outcome.steps ?? [];

  return (
    <div role="status" className="mx-auto max-w-xl space-y-4 rounded-[var(--site-radius)] bg-[var(--site-surface)] px-6 py-8">
      {items.length === 0 ? <p className="font-medium">{fallback}</p> : null}
      {items.map((item, i) => {
        if (item.kind === 'say') {
          return (
            <p key={i} className="font-medium leading-relaxed">
              {item.text}
            </p>
          );
        }
        if (item.kind === 'list') {
          return (
            <ul key={i} className="list-disc space-y-1 pl-5 text-sm">
              {item.items.map((entry, j) => (
                <li key={j}>{cell(entry)}</li>
              ))}
            </ul>
          );
        }
        const columns = item.columns && item.columns.length > 0 ? item.columns : Object.keys(item.rows[0] ?? {});

        return (
          <div key={i} className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-current/15">
                  {columns.map((c) => (
                    <th key={c} className="py-2 pr-4 font-medium">
                      {c.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {item.rows.map((row, j) => (
                  <tr key={j} className="border-b border-current/10 last:border-0">
                    {columns.map((c) => (
                      <td key={c} className="py-2 pr-4">
                        {cell(row[c])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      {steps.length > 0 ? (
        <ul aria-label="What was done" className="space-y-1 border-t border-current/10 pt-3 text-sm opacity-80">
          {steps.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
