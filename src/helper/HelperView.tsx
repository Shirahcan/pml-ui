import * as React from 'react';

import { PmlRenderer, type PmlHost, type PmlSite } from '../renderer/PmlRenderer';
import { SiteInteractionProvider } from '../renderer/SiteInteractionContext';
import type { FormOutcome } from '../renderer/formOutcome';
import type { FieldDeclaration } from './helperValidation';
import type { PmlNode } from '../pml/primitives';

/** One form a helper page declares: the fields the server will check, so the page checks them first in its words. */
export interface HelperViewForm {
  fields: FieldDeclaration[];
}

/**
 * A disposable helper's page, drawn (disposable helpers 06c, "the rendering core into pml-ui"). Every product that
 * sends helpers draws them the same way: the page's nodes on the shared renderer, each declared form checked live
 * before a send, the server's outcome (errors under fields, results, the plain steps) in place of the thank-you.
 *
 * The product keeps only what is its own: loading the page, sending a form to its server ({@link submitForm}), its
 * host elements and error reporting ({@link host}), and the frame around the page. A helper page lives in a portal,
 * not on a site, so there is no site theme: {@link accent} gives the controls the portal's colour.
 */
export function HelperView({
  nodes,
  forms,
  submitForm,
  host,
  accent,
  accentText = '#ffffff',
}: {
  nodes: PmlNode[];
  forms: Record<string, HelperViewForm>;
  submitForm: (formKey: string, values: Record<string, unknown>) => Promise<FormOutcome>;
  host?: PmlHost;
  accent: string;
  accentText?: string;
}): React.JSX.Element {
  const formFields = React.useMemo(() => {
    const out: Record<string, FieldDeclaration[]> = {};
    for (const [key, form] of Object.entries(forms)) out[key] = form.fields;
    return out;
  }, [forms]);
  const interactions = React.useMemo(() => ({ submitForm, formFields }), [submitForm, formFields]);

  return (
    <div style={{ '--site-accent': accent, '--site-accent-text': accentText } as React.CSSProperties}>
      <SiteInteractionProvider value={interactions}>
        <PmlRenderer nodes={nodes} site={NO_SITE} host={host} />
      </SiteInteractionProvider>
    </div>
  );
}

const NO_SITE: PmlSite = {};
