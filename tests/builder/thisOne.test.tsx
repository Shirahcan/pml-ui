import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ParagraphEditor } from '../../src/builder/editor/ParagraphEditor';
import { thisOne } from '../../src/builder/thisOne';

describe('naming the selected part (2026-12-18)', () => {
  it('says "this" before a plain label, and not before a label that has its own word', () => {
    expect(thisOne('Quick question')).toBe('this quick question');
    expect(thisOne('The problem')).toBe('the problem');
    expect(thisOne('A note')).toBe('a note');
    expect(thisOne('Your offer')).toBe('your offer');
    // A word that only starts like one keeps "this".
    expect(thisOne('Theme')).toBe('this theme');
  });

  it('an inline paragraph editor is a named text box, so a screen reader and a walk can name it', async () => {
    render(<ParagraphEditor words={[{ text: 'Hello' } as never]} onChange={() => undefined} variant="inline" />);
    expect(await screen.findByRole('textbox', { name: 'Edit this text' })).toBeTruthy();
  });
});
