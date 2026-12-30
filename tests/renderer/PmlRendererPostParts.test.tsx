import React from 'react';
import { render } from '@testing-library/react';
import { PmlRenderer, type PmlHost, type PmlSite } from '../../src/renderer/PmlRenderer';
import type { PmlNode } from '../../src/pml/primitives';

/**
 * Post layouts C2b (owner 2026-11-16): the post's header, cover, related guides and disclaimer drawn from its own
 * baked fields, so the designer shows the whole post. The package draws them for every product; a host may draw
 * its own instead.
 */
const site = { username: 'portify' } as PmlSite;
const resolved = {
  title: 'Canada Express Entry 2026: Eligibility, CRS and Draws',
  dek: 'Who can apply and what it costs.',
  category: { name: 'Express Entry', url: '/blog/category/express-entry' },
  tags: ['express entry', 'crs'],
  author_name: 'Portify Editorial Team',
  published_at: '2026-11-16T12:00:00Z',
  read_minutes: 12,
  reviewer: { name: 'Ada Okafor', licence: 'R000000', confirmed: true },
  last_verified_at: '2026-11-15',
  sources: [{ title: 'Express Entry', url: 'https://www.canada.ca/' }, { title: 'CRS', url: 'https://www.canada.ca/crs' }],
  cover: { url: 'https://example.test/cover.jpg', alt: 'Toronto skyline', caption: 'Toronto, Ontario.' },
  related: [{ title: 'Provincial Nominee Program', url: '/blog/pnp', category: 'PNP' }],
};

describe('PmlRenderer post parts', () => {
  it('draws the header from the post fields, with one level-1 heading, the byline, the badges and the tags', () => {
    const { container, getByRole, getByText } = render(<PmlRenderer nodes={[{ primitive: 'post_header', props: { resolved } } as PmlNode]} site={site} />);

    expect(getByRole('heading', { level: 1 }).textContent).toBe(resolved.title);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(getByRole('navigation', { name: 'Breadcrumb' }).textContent).toBe('Home › Blog › Express Entry');
    expect(getByText('12 min read')).toBeTruthy();
    expect(getByText('By Portify Editorial Team')).toBeTruthy();
    expect(getByText(/Reviewed by Ada Okafor, RCIC R000000/)).toBeTruthy();
    expect(getByText('2 official sources')).toBeTruthy();
    expect(getByRole('list', { name: 'Tags' }).textContent).toBe('express entrycrs');
  });

  it('draws no reviewer badge when none was baked (pml-kit keeps only a confirmed reviewer)', () => {
    const { queryByText } = render(<PmlRenderer nodes={[{ primitive: 'post_header', props: { resolved: { ...resolved, reviewer: undefined } } } as PmlNode]} site={site} />);

    expect(queryByText(/Reviewed by/)).toBeNull();
  });

  it('says where the words come from when nothing is baked (the builder), never a blank band', () => {
    const { getByText, container } = render(
      <PmlRenderer nodes={[{ primitive: 'post_header', props: {} }, { primitive: 'post_cover', props: {} }, { primitive: 'post_related', props: { heading: 'Related guides' } }] as PmlNode[]} site={site} />,
    );

    expect(getByText(/breadcrumb, title, byline, read time, badges and tags show here/)).toBeTruthy();
    // An empty cover draws nothing for a reader (2026-11-17: readers saw "the cover shows here"); the canvas shows the
    // reference's panel instead (PmlPostReferenceHeader.test).
    expect(container.querySelector('figure')).toBeNull();
    expect(getByText(/three related published guides show here/)).toBeTruthy();
    expect(container.querySelectorAll('h1')).toHaveLength(0);
  });

  it('draws the cover, the related guides and the disclaimer', () => {
    const { getByAltText, getByText, getByRole } = render(
      <PmlRenderer
        nodes={[{ primitive: 'post_cover', props: { resolved, ratio: '4:3' } }, { primitive: 'post_related', props: { resolved, heading: 'Related guides' } }, { primitive: 'post_disclaimer', props: { text: 'General information, not legal advice.' } }] as PmlNode[]}
        site={site}
      />,
    );

    expect((getByAltText('Toronto skyline') as HTMLImageElement).style.aspectRatio).toBe('4 / 3');
    expect(getByText('Toronto, Ontario.')).toBeTruthy();
    expect(getByRole('link', { name: 'Provincial Nominee Program' }).getAttribute('href')).toBe('/blog/pnp');
    expect(getByText('General information, not legal advice.')).toBeTruthy();
  });

  it('lets a host draw a post part itself', () => {
    const host: PmlHost = { elements: { post_header: () => <p data-testid="own">the host's header</p> } };
    const { getByTestId, queryByRole } = render(<PmlRenderer nodes={[{ primitive: 'post_header', props: { resolved } } as PmlNode]} site={site} host={host} />);

    expect(getByTestId('own')).toBeTruthy();
    expect(queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('draws a call to action from its library row, with both buttons', () => {
    const resolvedCta = {
      eyebrow: 'Start your Canada journey',
      headline: 'Move forward with a licensed consultant you can trust',
      body: 'Portify connects you with verified professionals.',
      button: { label: 'Get Matched Now', href: '/marketplace/intake', kind: 'match' },
      secondary: { label: 'Sign up free on Portify', href: '/register' },
    };
    const { getByRole, getByText } = render(<PmlRenderer nodes={[{ primitive: 'post_cta', props: { stage: 'decision', variant: 'banner', resolved: resolvedCta } } as PmlNode]} site={site} />);

    expect(getByRole('complementary', { name: resolvedCta.headline })).toBeTruthy();
    expect(getByText('Start your Canada journey')).toBeTruthy();
    expect(getByRole('link', { name: 'Get Matched Now' }).getAttribute('href')).toBe('/marketplace/intake');
    expect(getByRole('link', { name: 'Sign up free on Portify' }).getAttribute('href')).toBe('/register');
    // The decision stage wears the site's emphasis colour (Website > Theme), the site's text colour when unset.
    const main = getByRole('link', { name: 'Get Matched Now' }) as HTMLElement;
    expect(main.getAttribute('style')).toContain('var(--site-strong, var(--site-text))');
    expect(main.getAttribute('style')).toContain('var(--site-on-strong');
    expect(main.className).not.toContain('bg-[var(--site-accent)]');
    // Both buttons wear the site's button shape (a pill by default), never the card radius (owner 2026-11-18).
    for (const name of ['Get Matched Now', 'Sign up free on Portify']) {
      expect((getByRole('link', { name }) as HTMLElement).className).toContain('rounded-[var(--site-button-radius,9999px)]');
    }
  });

  it('keeps the accent for the awareness and consideration stages', () => {
    const resolvedCta = { headline: 'Rules change fast.', button: { label: 'Read the guide', href: '/guide', kind: 'link' } };
    const { getByRole } = render(<PmlRenderer nodes={[{ primitive: 'post_cta', props: { stage: 'awareness', variant: 'inline', resolved: resolvedCta } } as PmlNode]} site={site} />);

    const main = getByRole('link', { name: 'Read the guide' }) as HTMLElement;
    expect(main.className).toContain('bg-[var(--site-accent)]');
    expect(main.getAttribute('style')).toBeNull();
  });

  it("follows the theme's button corners unless the block chooses its own (owner 2026-11-23)", () => {
    const resolvedCta = { headline: 'Rules change fast.', button: { label: 'Read the guide', href: '/guide', kind: 'link' } };
    const draw = (corners?: string) =>
      render(<PmlRenderer nodes={[{ primitive: 'post_cta', props: { stage: 'awareness', variant: 'inline', ...(corners ? { button_corners: corners } : {}), resolved: resolvedCta } } as PmlNode]} site={site} />)
        .container.querySelector('aside') as HTMLElement;

    // Unset or "theme": Website > Theme > Corners decides, exactly as before.
    expect(draw().style.getPropertyValue('--site-button-radius')).toBe('');
    expect(draw('theme').style.getPropertyValue('--site-button-radius')).toBe('');
    // A choice sets the block's button shape; its buttons read the same variable.
    expect(draw('pill').style.getPropertyValue('--site-button-radius')).toBe('9999px');
    expect(draw('rounded').style.getPropertyValue('--site-button-radius')).toBe('12px');
    expect(draw('square').style.getPropertyValue('--site-button-radius')).toBe('4px');
    expect(draw('blob').style.getPropertyValue('--site-button-radius')).toBe('');
  });

  it("draws the page's own form for a subscribe action, never a form of its own", () => {
    const resolvedCta = { headline: 'Rules change fast.', button: { label: 'Get updates', href: null, kind: 'subscribe' } };
    const { getByTestId, queryByRole } = render(
      <PmlRenderer nodes={[{ primitive: 'post_cta', props: { stage: 'awareness', variant: 'inline', resolved: resolvedCta } } as PmlNode]} site={site} growthForm={<form data-testid="host-form" />} />,
    );

    expect(getByTestId('host-form')).toBeTruthy();
    expect(queryByRole('link', { name: 'Get updates' })).toBeNull();
    // A sign-up box centres its words over a form of a reasonable width (owner 2026-11-18).
    const form = getByTestId('host-form');
    expect(form.closest('aside')?.className).toContain('text-center');
    expect(form.parentElement?.className).toContain('mx-auto');
    expect(form.parentElement?.className).toContain('max-w-md');
  });

  it('an unset stage draws nothing for readers and says so in the builder', () => {
    const node = { primitive: 'post_cta', props: { stage: 'consideration', variant: 'inline' } } as PmlNode;
    const { container } = render(<PmlRenderer nodes={[node]} site={site} />);
    expect(container.querySelector('aside')).toBeNull();

    const builder = render(<PmlRenderer nodes={[node]} site={site} builderHints />);
    const empty = builder.getByText(/No call to action is set for the consideration stage yet/);
    expect(empty).toBeTruthy();
    // The ONE empty marker every empty piece wears (EMPTY_BLOCK): dashed accent border on the accent tint.
    expect(['borderTop', 'borderRight', 'borderBottom', 'borderLeft'].map((side) => (empty as HTMLElement).style[side as 'borderTop'])).toEqual(Array(4).fill(expect.stringContaining('dashed')));
    expect((empty as HTMLElement).style.background).toMatch(/#EEEEFF|rgb\(238, 238, 255\)/i);
  });

  it('draws a baked client story as the reference card: heading and case type, then its three labelled parts', () => {
    const story = { case_type: 'Canadian Experience Class', challenge: 'A score just under recent cutoffs.', strategy: 'Reference letters rebuilt to match the NOC duties.', outcome: 'Invited in the next draw.', how_found: 'Through Portify Marketplace.' };
    const { getByText, getByRole } = render(
      <PmlRenderer nodes={[{ primitive: 'post_story', props: { heading: 'Client story', situation_label: 'The situation', resolved: story } } as PmlNode]} site={site} />,
    );

    expect(getByRole('heading', { name: 'Client story: Canadian Experience Class' })).toBeTruthy();
    expect(getByText('The situation')).toBeTruthy();
    expect(getByText('A score just under recent cutoffs.')).toBeTruthy();
    // Labels the node leaves unset read as the reference's words.
    expect(getByText('How they found their consultant on Portify')).toBeTruthy();
    expect(getByText('Through Portify Marketplace.')).toBeTruthy();
    // What happened: the strategy, then the outcome.
    const happened = getByText('What happened');
    expect(happened.nextElementSibling?.textContent).toBe('Reference letters rebuilt to match the NOC duties.');
    expect(happened.nextElementSibling?.nextElementSibling?.textContent).toBe('Invited in the next draw.');
  });

  it("draws the client's own words as a quote, under the name they agreed to", () => {
    const story = { case_type: 'Family sponsorship', words: 'They answered every question.\nWe are together now.', said_by: 'Ana', challenge: 'not drawn beside a quote' };
    const { container } = render(<PmlRenderer nodes={[{ primitive: 'post_story', props: { resolved: story } } as PmlNode]} site={site} />);

    expect(container.querySelector('blockquote')?.textContent).toBe('“They answered every question.\nWe are together now.”');
    expect(container.querySelector('figcaption')?.textContent).toBe('Ana, Family sponsorship');
    expect(container.textContent).not.toContain('not drawn');
  });

  it('a story that was not baked draws nothing for readers and a note in the builder', () => {
    const node = { primitive: 'post_story', props: { heading: 'Client story' } } as PmlNode;
    const { container } = render(<PmlRenderer nodes={[node]} site={site} />);
    expect(container.querySelector('section')).toBeNull();

    const builder = render(<PmlRenderer nodes={[node]} site={site} builderHints />);
    expect(builder.getByText(/Pick a client story with written consent/)).toBeTruthy();
  });
});
