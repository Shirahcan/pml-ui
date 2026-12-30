import React from 'react';
import { render } from '@testing-library/react';

import { GrowthFormProvider, PmlRenderer, useGrowthFormLook } from '../../src/renderer/PmlRenderer';
import type { PmlSite as PublicSite } from '../../src/renderer/PmlRenderer';
import type { PmlNode } from '../../src/pml/primitives';

const site = { theme: {} } as unknown as PublicSite;

function renderNode(node: PmlNode) {
  return render(<PmlRenderer nodes={[node]} site={site} />).container;
}

/** Growth templates mirror F2b: the reference waitlist page's social badges, mark for mark. */
describe('social marks', () => {
  it('draws a linked mark on the reference 30px black badge, named for a screen reader', () => {
    const c = renderNode({
      primitive: 'p',
      children: [
        {
          primitive: 'link',
          props: { href: 'https://www.linkedin.com/company/yourportify/' },
          children: [{ primitive: 'icon', props: { name: 'linkedin', frame: 'circle', label: 'LinkedIn' } }],
        },
      ],
    } as PmlNode);

    const badge = c.querySelector('a span[role="img"]')!;
    expect(badge.getAttribute('aria-label')).toBe('LinkedIn');
    expect(badge.className).toContain('h-[30px]');
    expect(badge.className).toContain('rounded-full');
    expect(badge.className).toContain('bg-black');
    const svg = badge.querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('22');
    expect(svg.querySelector('path')!.getAttribute('d')).toContain('M7 10h2.4v7.5H7z');
    expect(svg.querySelector('path')!.getAttribute('fill')).toBe('#fff');
  });

  it('draws a bare mark in the text colour, hidden when it carries no label', () => {
    const c = renderNode({ primitive: 'icon', props: { name: 'youtube' } } as PmlNode);
    const svg = c.querySelector('svg')!;

    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelector('rect')!.getAttribute('fill')).toBe('currentColor');
  });

  it('hands the sign-up form its look and outline colour (mirror F2c)', () => {
    function Probe() {
      const { look, fieldBorder } = useGrowthFormLook();
      return <span data-testid="look">{`${look} ${fieldBorder}`}</span>;
    }
    const { getByTestId, container } = render(
      <PmlRenderer
        nodes={[{ primitive: 'growth_form', props: { look: 'outlined' }, style: { border_color_custom: '#3D7ABF' } } as PmlNode]}
        site={site}
        growthForm={<Probe />}
      />,
    );

    expect(getByTestId('look').textContent).toBe('outlined #3D7ABF');
    expect((container.querySelector('[style*="--gr-field-border"]') as HTMLElement).style.getPropertyValue('--gr-field-border')).toBe('#3D7ABF');
  });

  it('draws the form around it when it was handed none, and nobody can write in it', () => {
    const { getByTestId } = render(
      <GrowthFormProvider form={<input data-testid="ask" />}>
        <PmlRenderer nodes={[{ primitive: 'growth_form' } as PmlNode]} site={site} />
      </GrowthFormProvider>,
    );

    expect(getByTestId('ask').closest('[inert]')).not.toBeNull();
  });

  it('draws a steps list as numbered accent circles with each title on its own line (mirror F2d)', () => {
    const c = renderNode({
      primitive: 'list',
      props: { type: 'steps' },
      children: [
        { primitive: 'list_item', props: { title: 'Check your new CRS score', text: 'IRCC is recalculating.' } },
        { primitive: 'list_item', props: { title: 'Get a wage letter' }, children: [{ primitive: 'text', props: { value: 'Well-paid work adds points.' } }] },
      ],
    } as PmlNode);

    const items = c.querySelectorAll('ol > li');
    expect(items).toHaveLength(2);
    expect(items[1].querySelector('span[aria-hidden]')!.textContent).toBe('2');
    expect(items[0].querySelector('strong')!.textContent).toBe('Check your new CRS score');
    expect(items[1].textContent).toContain('Well-paid work adds points.');
  });

  it('draws benefits as tinted cells with their mark on top, and badges as pill rows (mirror F2e)', () => {
    const benefits = renderNode({
      primitive: 'list',
      props: { type: 'benefits' },
      children: [
        { primitive: 'list_item', props: { badge: '✓', title: 'Licensed and verified', text: 'Every professional is licensed.' } },
        { primitive: 'list_item', props: { badge: '$', title: 'Fees before you start', text: 'No surprises.' } },
      ],
    } as PmlNode);
    const cells = benefits.querySelectorAll('ul > li');
    expect(cells).toHaveLength(2);
    expect(cells[0].className).toContain('bg-[var(--site-surface)]');
    expect(cells[0].firstElementChild!.textContent).toBe('✓');
    expect(cells[1].querySelector('strong')!.textContent).toBe('Fees before you start');

    const badges = renderNode({
      primitive: 'list',
      props: { type: 'badges' },
      children: [{ primitive: 'list_item', props: { badge: 'BC', title: '384+ invitations.', text: 'Childcare and health.' } }],
    } as PmlNode);
    const row = badges.querySelector('ul > li')!;
    expect(row.querySelector('span span')!.textContent).toBe('BC');
    expect(row.textContent).toContain('384+ invitations. Childcare and health.');
  });

  it('puts an ordinary glyph on the same badge when framed', () => {
    const c = renderNode({ primitive: 'icon', props: { name: 'globe', frame: 'circle' } } as PmlNode);
    expect(c.querySelector('span')!.className).toContain('rounded-full');
  });
});
