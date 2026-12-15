import React from 'react';
import { render } from '@testing-library/react';

import { PmlRenderer } from '../../src/renderer/PmlRenderer';
import type { PmlSite as PublicSite } from '../../src/renderer/PmlRenderer';
import type { PmlNode } from '../../src/pml/primitives';

/** O2 (reference founder's note): the author's initial in a circle, drawn as pml-kit's email draws it. */
const site = { theme: {} } as unknown as PublicSite;
const initial = (props: Record<string, unknown>): PmlNode => ({ primitive: 'initial', props }) as unknown as PmlNode;

describe('initial', () => {
  it('draws the first letter in a 56 px accent circle, 72 at lg', () => {
    const { container } = render(<PmlRenderer nodes={[initial({ text: 'shirah' }), initial({ text: 'Ana', size: 'lg' })]} site={site} />);
    const [md, lg] = Array.from(container.querySelectorAll('[aria-hidden="true"].rounded-full')) as HTMLElement[];

    expect(md.textContent).toBe('S');
    expect(md.style.width).toBe('56px');
    expect(md.getAttribute('style')).toContain('var(--site-accent)');
    expect(lg.style.width).toBe('72px');
  });

  it('sits beside the name in a fit-rest grid', () => {
    const byline = { primitive: 'grid', props: { columns: '2', split: 'fit-rest', stack: false }, children: [initial({ text: 'Shirah' }), { primitive: 'p', children: [{ primitive: 'text', props: { value: 'Shirah, Founder' } }] }] } as unknown as PmlNode;
    const { container } = render(<PmlRenderer nodes={[byline]} site={site} />);
    const grid = container.querySelector('[data-pml-split="fit-rest"]') as HTMLElement;

    expect(grid.style.gridTemplateColumns).toBe('auto 1fr');
    expect(grid.textContent).toContain('Shirah, Founder');
  });

  it('draws nothing without a name', () => {
    const { container } = render(<PmlRenderer nodes={[initial({ text: '  ' })]} site={site} />);

    expect(container.querySelector('.rounded-full')).toBeNull();
  });
});
