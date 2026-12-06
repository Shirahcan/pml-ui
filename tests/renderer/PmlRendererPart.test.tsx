import React from 'react';
import { render } from '@testing-library/react';

import { PmlRenderer, type PmlHost, type PmlSite } from '../../src/renderer/PmlRenderer';
import type { PmlNode } from '../../src/pml/primitives';

/**
 * An email's standard parts held in its design (owner 2026-12-06): a linked part draws the host's current part, a
 * customised one its own words, and in the builder each says which it is while a linked part's inside is never marked
 * for editing.
 */
const site = {} as PmlSite;
const para = (words: string): PmlNode => ({ primitive: 'p', children: [{ primitive: 'text', props: { value: words } }] });
const part = (ref: string, linked = true, children?: PmlNode[]): PmlNode =>
  ({ primitive: 'part', props: { ref, linked }, ...(children ? { children } : {}) }) as unknown as PmlNode;

const host: PmlHost = {
  parts: {
    email_footer: { label: 'footer', nodes: [para('You are receiving this because...')] },
  },
};

describe('PmlRenderer parts', () => {
  it('draws a linked part from the host and a customised part from its own words', () => {
    const { container } = render(<PmlRenderer nodes={[para('Body.'), part('email_footer'), part('email_header', false, [para('Our own header')])]} site={site} host={host} />);

    expect(container.textContent).toContain('You are receiving this because...');
    expect(container.textContent).toContain('Our own header');
  });

  it('draws nothing for a linked part the host does not have, on a live render', () => {
    const { container } = render(<PmlRenderer nodes={[part('email_banner')]} site={site} host={host} />);

    // (The renderer's motion <style> is always there; no part is.)
    expect(container.querySelector('[data-pml-part]')).toBeNull();
    expect(container.querySelector('p')).toBeNull();
  });

  it('labels parts in the builder and keeps a linked part one block', () => {
    const { container, getByText } = render(
      <PmlRenderer nodes={[part('email_footer'), part('email_header', false, [para('Our own header')])]} site={site} host={host} builderHints pathRoot={[]} />,
    );

    expect(getByText('Standard footer')).toBeTruthy();
    expect(getByText('Customised header')).toBeTruthy();
    const linked = container.querySelector('[data-pml-part="email_footer"]');
    expect(linked?.querySelectorAll('[data-pml-path]')).toHaveLength(0);
  });
});
