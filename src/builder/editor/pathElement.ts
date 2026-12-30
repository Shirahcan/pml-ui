/**
 * The element a `data-pml-path` holder marks. Most holders are a `display: contents` wrapper, so the
 * element is its first child; a table row or cell cannot be wrapped and carries the path itself,
 * marked `data-pml-self` (PmlRenderer's SelfPathContext, 2026-11-07).
 */
export function pathElement(holder: Element | null | undefined): HTMLElement | null {
  if (!holder) return null;

  return (holder.hasAttribute('data-pml-self') ? holder : holder.firstElementChild) as HTMLElement | null;
}

/** The marked holder around a target. A list's point is marked on its words, so a press beside them, on its line, is that point. */
export function holderOf(target: Element): HTMLElement | null {
  const line = target.closest('li');
  const words = line && !target.closest('[data-pml-self]') ? line.querySelector<HTMLElement>('[data-pml-self]') : null;

  return words && words.closest('li') === line ? words : target.closest<HTMLElement>('[data-pml-path]');
}
