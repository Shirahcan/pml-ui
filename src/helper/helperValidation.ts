/**
 * Live checks for a helper form (disposable helpers 04a): the field rules pml-kit exports (`Runner::declare`, 02c),
 * checked as the person types or submits, with the SAME wording as the server's `Validation`, so a message never
 * changes when the server repeats the check. The server always checks again (the browser is never trusted) and has the
 * last word on what only it can know: the custom `validate()` checks, a picker the person can see, the money format.
 */

export interface FieldDeclaration {
  name: string;
  type: 'text' | 'number' | 'money' | 'date' | 'choice' | 'file' | 'picker';
  label: string;
  required?: boolean;
  minLength?: number | string;
  maxLength?: number | string;
  min?: number | string;
  max?: number | string;
  integer?: boolean;
  currency?: string;
  notBefore?: string;
  notAfter?: string;
  options?: (string | { value: string; label?: string })[];
  maxSizeMb?: number | string;
  types?: string[];
  custom_checks?: number;
}

function money(value: string, currency?: string): string {
  if (!currency) {
    return value;
  }
  try {
    return new Intl.NumberFormat('en-CA', { style: 'currency', currency }).format(Number(value));
  } catch {
    return value;
  }
}

/** The one message for a field's value, or null when it passes every rule the browser can check. */
export function checkField(field: FieldDeclaration, raw: FormDataEntryValue | null | undefined): string | null {
  const label = field.label;
  const text = typeof raw === 'string' ? raw.trim() : '';
  const empty = raw === null || raw === undefined || (typeof raw === 'string' && text === '') || (typeof raw !== 'string' && raw.size === 0);
  if (empty) {
    return field.required ? `${label} is required.` : null;
  }

  switch (field.type) {
    case 'text': {
      const len = Array.from(text).length;
      if (field.minLength !== undefined && len < Number(field.minLength)) {
        return `${label} must be at least ${field.minLength} characters.`;
      }
      if (field.maxLength !== undefined && len > Number(field.maxLength)) {
        return `${label} must be at most ${field.maxLength} characters.`;
      }

      return null;
    }
    case 'number':
    case 'money': {
      const s = text.replace(/[, ]/g, '');
      if (!/^-?\d+(\.\d+)?$/.test(s)) {
        return `${label} must be a number.`;
      }
      const decimals = s.includes('.') ? s.split('.')[1].replace(/0+$/, '').length : 0;
      if (field.type === 'money' && decimals > 2) {
        return `${label} can have at most 2 decimal places.`;
      }
      if (field.integer === true && decimals > 0) {
        return `${label} must be a whole number.`;
      }
      const n = Number(s);
      const show = (v: string | number) => (field.type === 'money' ? money(String(v), field.currency) : String(v));
      if (field.min !== undefined && n < Number(field.min)) {
        return `${label} must be at least ${show(field.min)}.`;
      }
      if (field.max !== undefined && n > Number(field.max)) {
        return `${label} must be at most ${show(field.max)}.`;
      }

      return null;
    }
    case 'date': {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
      const d = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
      if (!m || !d || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
        return `Pick a valid date for ${label}.`;
      }
      if (field.notBefore && text < field.notBefore) {
        return `${label} can't be before ${field.notBefore}.`;
      }
      if (field.notAfter && text > field.notAfter) {
        return `${label} can't be after ${field.notAfter}.`;
      }

      return null;
    }
    case 'choice': {
      const allowed = (field.options ?? []).map((o) => (typeof o === 'string' ? o : String(o.value ?? '')));

      return allowed.includes(text) ? null : `Pick one of the options for ${label}.`;
    }
    case 'file': {
      if (typeof raw === 'string') {
        return `Choose a file for ${label}.`;
      }
      if (field.maxSizeMb !== undefined && raw.size > Number(field.maxSizeMb) * 1024 * 1024) {
        return `${label} must be smaller than ${field.maxSizeMb} MB.`;
      }
      const types = (field.types ?? []).map((t) => t.replace(/^\./, '').toLowerCase());
      const ext = raw.name.includes('.') ? raw.name.split('.').pop()!.toLowerCase() : '';
      if (types.length > 0 && !types.includes(ext)) {
        return `${label} must be a ${types.map((t) => t.toUpperCase()).join(' or ')} file.`;
      }

      return null;
    }
    default:
      return null; // a picker is checked by the server (only it knows what the person can see)
  }
}

/** Every field's message for a form's values (FormData), by field name; empty when the browser finds nothing. */
export function checkForm(fields: FieldDeclaration[], data: FormData): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const message = checkField(field, data.get(field.name));
    if (message !== null) {
      errors[field.name] = message;
    }
  }

  return errors;
}
