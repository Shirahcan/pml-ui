import React from 'react';
import { render } from '@testing-library/react';

import { PmlRenderer } from '../../src/renderer/PmlRenderer';
import type { PmlSite as PublicSite } from '../../src/renderer/PmlRenderer';
import type { PmlNode } from '../../src/pml/primitives';

/**
 * Growth templates F9b-5: the reference's picture beside its words is a 44% / 4% / 52% split (pml-kit
 * EmailBlocks::SPLITS); the designer draws it the way the email does, or the canvas shows two even halves.
 */
const site = { theme: {} } as unknown as PublicSite;
const cell = (words: string): PmlNode => ({ primitive: 'box', children: [{ primitive: 'p', children: [{ primitive: 'text', props: { value: words } }] }] });
const grid = (props: Record<string, unknown>, n = 2): PmlNode =>
  ({ primitive: 'grid', props: { columns: String(n), ...props }, children: Array.from({ length: n }, (_, i) => cell(`Cell ${i + 1}`)) }) as unknown as PmlNode;

describe('grid split', () => {
  it('keeps a stack:false split side by side at 44 / 4 / 52', () => {
    const { container } = render(<PmlRenderer nodes={[grid({ split: 'narrow-wide', stack: false })]} site={site} />);
    const el = container.querySelector('[data-pml-split]') as HTMLElement;

    expect(el.style.gridTemplateColumns).toBe('44fr 52fr');
    expect(el.style.columnGap).toBe('4%');
  });

  it('stacks a default split on a phone and splits it from tablet up', () => {
    const { container } = render(<PmlRenderer nodes={[grid({ split: 'wide-narrow' })]} site={site} />);
    const el = container.querySelector('[data-pml-split]') as HTMLElement;

    expect(el.className).toContain('pml-split');
    expect(el.getAttribute('style')).toContain('--pml-split: 52fr 44fr');
    const css = Array.from(container.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');
    expect(css).toContain('@media (min-width:768px){.pml-split{grid-template-columns:var(--pml-split)');
  });

  it('draws mark tone=alert as the red capital badge, and a plain mark as a highlight', () => {
    const p = (tone?: string): PmlNode =>
      ({ primitive: 'p', children: [{ primitive: 'mark', props: tone ? { tone } : {}, children: [{ primitive: 'text', props: { value: 'Draw alert' } }] }] }) as unknown as PmlNode;
    const { container } = render(<PmlRenderer nodes={[p('alert'), p()]} site={site} />);
    const [alert, plain] = Array.from(container.querySelectorAll('mark')) as HTMLElement[];

    expect(alert.getAttribute('style')).toContain('var(--site-alert, #E5383B)');
    expect(alert.style.textTransform).toBe('uppercase');
    expect(plain.getAttribute('style') ?? '').not.toContain('site-alert');
  });

  it('draws an even grid, or a split asked of three cells, as before', () => {
    const { container } = render(<PmlRenderer nodes={[grid({ split: 'even' }), grid({ split: 'narrow-wide' }, 3)]} site={site} />);

    expect(container.querySelector('[data-pml-split]')).toBeNull();
  });
});
