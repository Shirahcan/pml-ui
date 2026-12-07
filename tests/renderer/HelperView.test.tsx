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

describe('HelperView ask() (06d)', () => {
  const twoSteps: PmlNode[] = [
    {
      primitive: 'form',
      props: { key: 'pick', submit_label: 'Use this case', success_message: 'Done.' },
      children: [{ primitive: 'field', props: { name: 'ref', label: 'Case reference', kind: 'text' } }],
    },
    {
      primitive: 'form',
      props: { key: 'rename', submit_label: 'Save the name', success_message: 'Done.' },
      children: [{ primitive: 'field', props: { name: 'title', label: 'New name', kind: 'text' } }],
    },
  ];
  const stepForms = {
    pick: { fields: [{ name: 'ref', type: 'text' as const, label: 'Case reference', required: true }] },
    rename: { fields: [{ name: 'title', type: 'text' as const, label: 'New name', required: true }], step: true },
  };

  it('shows only the entry form, then swaps in the asked step under what the first send found', async () => {
    const submit = vi.fn(async (key: string) => key === 'pick'
      ? { ui: [{ kind: 'say' as const, text: 'Found your case Study Visa.' }, { kind: 'ask' as const, form: 'rename' }], steps: ['Read your case'] }
      : { ui: [{ kind: 'say' as const, text: 'Renamed it.' }] });
    render(<HelperView nodes={twoSteps} forms={stepForms} submitForm={submit} accent="#4361EE" />);

    expect(screen.getByRole('button', { name: 'Use this case' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save the name' })).toBeNull();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'CASE-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use this case' }));

    expect(await screen.findByRole('button', { name: 'Save the name' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Use this case' })).toBeNull();
    const found = screen.getByText('Found your case Study Visa.');
    // Above the step it led to, not above the page.
    expect(found.compareDocumentPosition(screen.getByRole('button', { name: 'Save the name' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('Read your case')).toBeTruthy();

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'My study file' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save the name' }));
    expect(await screen.findByText('Renamed it.')).toBeTruthy();
    expect(submit).toHaveBeenLastCalledWith('rename', { title: 'My study file' });
  });

  it('says a step the page does not declare is missing, and tells the host', async () => {
    const onError = vi.fn();
    render(<HelperView nodes={twoSteps} forms={stepForms} host={{ onError }} accent="#4361EE"
      submitForm={async () => ({ ui: [{ kind: 'ask' as const, form: 'nowhere' }] })} />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'CASE-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use this case' }));

    expect(await screen.findByText(/This step is missing from the page/)).toBeTruthy();
    expect(onError).toHaveBeenCalled();
  });
});
