/**
 * "this quick question", but "the problem" (2026-12-18): a part's label that already starts with its own word ("The
 * problem", "A note", "Your offer") read "Move this the problem up" on the selection bar, to a screen reader and to a
 * walk naming the button. The label is lower-cased either way.
 */
export function thisOne(label: string): string {
  const lower = label.trim().toLowerCase();

  return /^(the|a|an|this|that|these|those|your|our|my|its|their)\s/.test(lower) ? lower : `this ${lower}`;
}
