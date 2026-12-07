import * as React from 'react';

import { PmlRenderer, type PmlHost, type PmlSite } from '../renderer/PmlRenderer';
import { SiteInteractionProvider } from '../renderer/SiteInteractionContext';
import { askedForm, FormResults, type FormOutcome } from '../renderer/formOutcome';
import type { FieldDeclaration } from './helperValidation';
import type { PmlNode } from '../pml/primitives';

/**
 * One form a helper page declares: the fields the server will check, so the page checks them first in its words.
 * `step` marks a form that is not the page's first: it is drawn only when a run asks for it (`ask("key")`, 06d).
 */
export interface HelperViewForm {
  fields: FieldDeclaration[];
  step?: boolean;
}

/**
 * A disposable helper's page, drawn (disposable helpers 06c, "the rendering core into pml-ui"). Every product that
 * sends helpers draws them the same way: the page's nodes on the shared renderer, each declared form checked live
 * before a send, the server's outcome (errors under fields, results, the plain steps) in place of the thank-you.
 *
 * ONE FORM AT A TIME (06d). The entry form shows first; a step form shows only once a send answers `ask("key")`, and
 * then it replaces the form that was sent, under what that send found and did. Which step may run is the SERVER's to
 * enforce (the page only draws); a step the page does not declare is said plainly and reported to the host.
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
  // The step on screen (null = the entry form) and what the send that asked for it found and did.
  const [step, setStep] = React.useState<string | null>(null);
  const [before, setBefore] = React.useState<FormOutcome | null>(null);
  const [missing, setMissing] = React.useState(false);

  const formFields = React.useMemo(() => {
    const out: Record<string, FieldDeclaration[]> = {};
    for (const [key, form] of Object.entries(forms)) out[key] = form.fields;
    return out;
  }, [forms]);

  const send = React.useCallback(
    async (formKey: string, values: Record<string, unknown>): Promise<FormOutcome> => {
      const outcome = await submitForm(formKey, values);
      const next = askedForm(outcome);
      if (next !== null && !outcome.fieldErrors) {
        if (forms[next] === undefined) {
          setMissing(true);
          host?.onError?.(new Error(`A helper asked for the step "${next}", which its page does not declare.`));
        } else {
          setBefore({ ui: (outcome.ui ?? []).filter((i) => i.kind !== 'ask'), steps: outcome.steps });
          setStep(next);
        }
      }

      return outcome;
    },
    [submitForm, forms, host],
  );
  const interactions = React.useMemo(() => ({ submitForm: send, formFields }), [send, formFields]);
  const shown = React.useMemo(() => onlyForm(nodes, forms, step), [nodes, forms, step]);
  const hasBefore = before !== null && ((before.ui?.length ?? 0) > 0 || (before.steps?.length ?? 0) > 0);
  const results = hasBefore ? <div className="my-6"><FormResults outcome={before} fallback="" /></div> : null;
  // What the last step found sits right above the step it led to, under the page's heading and words. A step form
  // nested inside another element falls back to the top of the page.
  const at = step === null ? -1 : shown.findIndex((n) => n.primitive === 'form');

  return (
    <div style={{ '--site-accent': accent, '--site-accent-text': accentText } as React.CSSProperties}>
      {missing ? (
        <p role="alert" className="mb-6 font-medium">This step is missing from the page. Support has been told.</p>
      ) : (
        <SiteInteractionProvider value={interactions}>
          {at >= 0 ? (
            <React.Fragment key={step ?? ''}>
              <PmlRenderer nodes={shown.slice(0, at)} site={NO_SITE} host={host} />
              {results}
              <PmlRenderer nodes={shown.slice(at)} site={NO_SITE} host={host} />
            </React.Fragment>
          ) : (
            <React.Fragment key={step ?? ''}>
              {results}
              <PmlRenderer nodes={shown} site={NO_SITE} host={host} />
            </React.Fragment>
          )}
        </SiteInteractionProvider>
      )}
    </div>
  );
}

const NO_SITE: PmlSite = {};

/** The page with every form but the one on screen taken out: the entry form at first, then the asked step. */
function onlyForm(nodes: PmlNode[], forms: Record<string, HelperViewForm>, step: string | null): PmlNode[] {
  const keep = (node: PmlNode): boolean => {
    if (node.primitive !== 'form') return true;
    const key = String(node.props?.key ?? '');

    return step === null ? forms[key]?.step !== true : key === step;
  };
  const walk = (list: PmlNode[]): PmlNode[] =>
    list.filter(keep).map((n) => (n.children ? { ...n, children: walk(n.children) } : n));

  return walk(nodes);
}
