import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { PmlRenderer } from '../../src/renderer/PmlRenderer';
import type { PmlSite as PublicSite } from '../../src/renderer/PmlRenderer';
import { SiteInteractionProvider } from '../../src/renderer/SiteInteractionContext';
import { checkField, type FieldDeclaration } from '../../src/helper/helperValidation';
import type { PmlNode } from '../../src/pml/primitives';

const site = { theme: {} } as unknown as PublicSite;

/**
 * Disposable helpers 04a: a form's send can answer with errors under fields and with results; declared fields are
 * checked live in the server's own words; an ordinary form (no outcome) still shows its success message.
 */
const form: PmlNode = {
  primitive: 'form',
  props: { key: 'save', submit_label: 'Save my city', success_message: 'Saved.' },
  children: [{ primitive: 'field', props: { name: 'city', label: 'Your city', kind: 'text' } }],
};

const city: FieldDeclaration = { name: 'city', type: 'text', label: 'Your city', required: true, maxLength: 10 };

function renderForm(submitForm: (key: string, data: Record<string, unknown>) => Promise<unknown>, withFields = true) {
  return render(
    <SiteInteractionProvider value={{ submitForm: submitForm as never, formFields: withFields ? { save: [city] } : undefined }}>
      <PmlRenderer nodes={[form]} site={site} />
    </SiteInteractionProvider>,
  );
}

describe('helper forms', () => {
  it('checks a declared field before sending, and draws the message under it', async () => {
    const submit = vi.fn();
    renderForm(submit);

    fireEvent.click(screen.getByRole('button', { name: 'Save my city' }));

    expect(await screen.findByText('Your city is required.')).toBeTruthy();
    expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toBe('field-error-city');
    expect(submit).not.toHaveBeenCalled();
  });

  it('draws a server field error under its field and keeps the form open', async () => {
    renderForm(async () => ({ fieldErrors: { city: 'We do not serve that city yet.' } }));

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Atlantis' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save my city' }));

    expect(await screen.findByText('We do not serve that city yet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save my city' })).toBeTruthy();
  });

  it('shows the results and what was done in place of the thank-you', async () => {
    renderForm(async () => ({ ui: [{ kind: 'say', text: 'Saved your new city.' }], steps: ['Updated your city'] }));

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Calgary' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save my city' }));

    expect(await screen.findByText('Saved your new city.')).toBeTruthy();
    expect(screen.getByText('Updated your city')).toBeTruthy();
    expect(screen.queryByText('Saved.')).toBeNull();
  });

  it('keeps an ordinary form exactly as before', async () => {
    renderForm(async () => undefined, false);

    fireEvent.click(screen.getByRole('button', { name: 'Save my city' }));

    await waitFor(() => expect(screen.getByText('Saved.')).toBeTruthy());
  });

  it('draws a field declared as a file as a file picker, says its limits, and sends the file itself', async () => {
    const submit = vi.fn(async () => ({ ui: [{ kind: 'say', text: 'Added.' }] }));
    const scan: FieldDeclaration = { name: 'city', type: 'file', label: 'Your scan', required: true, types: ['pdf'], maxSizeMb: 2 };
    // jsdom's FormData ignores a file list set by a test; a browser's reads the picker's own files, as this one does.
    const Native = globalThis.FormData;
    vi.stubGlobal('FormData', class extends Native {
      constructor(el?: HTMLFormElement) {
        super(el);
        el?.querySelectorAll<HTMLInputElement>('input[type="file"]').forEach((i) => {
          if (i.files?.[0]) this.set(i.name, i.files[0]);
        });
      }
    });
    onTestFinished(() => { vi.unstubAllGlobals(); });
    const { container } = render(
      <SiteInteractionProvider value={{ submitForm: submit as never, formFields: { save: [scan] } }}>
        <PmlRenderer nodes={[form]} site={site} />
      </SiteInteractionProvider>,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toBe('.pdf');
    expect(screen.getByText('PDF, up to 2 MB')).toBeTruthy();

    fireEvent.change(input, { target: { files: [new File(['x'], 'photo.png')] } });
    fireEvent.click(screen.getByRole('button', { name: 'Save my city' }));
    expect(await screen.findByText('Your scan must be a PDF file.')).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();

    const pdf = new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [pdf] } });
    fireEvent.click(screen.getByRole('button', { name: 'Save my city' }));
    expect(await screen.findByText('Added.')).toBeTruthy();
    expect((submit.mock.calls[0] as unknown as [string, Record<string, unknown>])[1].city).toBeInstanceOf(File);
  });

  it('words each rule as the server does', () => {
    expect(checkField({ name: 'a', type: 'money', label: 'Amount', currency: 'CAD', max: 500 }, '600')).toBe('Amount must be at most $500.00.');
    expect(checkField({ name: 'a', type: 'money', label: 'Amount' }, '1.234')).toBe('Amount can have at most 2 decimal places.');
    expect(checkField({ name: 'n', type: 'number', label: 'Count', integer: true }, '2.5')).toBe('Count must be a whole number.');
    expect(checkField({ name: 'd', type: 'date', label: 'Payment date', notAfter: '2026-12-06' }, '2026-12-31')).toBe("Payment date can't be after 2026-12-06.");
    expect(checkField({ name: 'k', type: 'choice', label: 'Kind', options: ['card', { value: 'bank' }] }, 'cash')).toBe('Pick one of the options for Kind.');
    expect(checkField({ name: 'd', type: 'date', label: 'Payment date' }, '')).toBeNull();
  });
});
