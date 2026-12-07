import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { HelperView } from '../../src/helper/HelperView';
import type { PmlNode } from '../../src/pml/primitives';

/**
 * Disposable helpers 06c: the helper page's rendering core is shared. A product hands it the page, the declared
 * forms and its own send; the page checks fields first, shows the server's outcome, and takes the portal's accent.
 */
const page: PmlNode[] = [
  {
    primitive: 'form',
    props: { key: 'save', submit_label: 'Save my name', success_message: 'Saved.' },
    children: [{ primitive: 'field', props: { name: 'name', label: 'Your name', kind: 'text' } }],
  },
];
const forms = { save: { fields: [{ name: 'name', type: 'text' as const, label: 'Your name', required: true }] } };

describe('HelperView', () => {
  it('checks the declared field before sending', async () => {
    const submit = vi.fn();
    render(<HelperView nodes={page} forms={forms} submitForm={submit} accent="#4361EE" />);

    fireEvent.click(screen.getByRole('button', { name: 'Save my name' }));

    expect(await screen.findByText('Your name is required.')).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
  });

  it('sends through the product and shows what was done in place of the form', async () => {
    const submit = vi.fn(async () => ({ ui: [{ kind: 'say' as const, text: 'Your name is now Ada New.' }], steps: ['Updated your name'] }));
    const { container } = render(<HelperView nodes={page} forms={forms} submitForm={submit} accent="#123456" />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ada New' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save my name' }));

    expect(await screen.findByText('Your name is now Ada New.')).toBeTruthy();
    expect(submit).toHaveBeenCalledWith('save', { name: 'Ada New' });
    expect((container.firstChild as HTMLElement).style.getPropertyValue('--site-accent')).toBe('#123456');
  });
});
