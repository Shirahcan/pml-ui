import { describe, expect, it } from 'vitest';
import { storedMediaSizes } from '../../src/renderer/storedMedia';

const ID = '0198f2c4-5a1b-7c3d-9e8f-0123456789ab';

/** Smaller copies of a stored picture (growth go-live phase 06). */
describe('storedMediaSizes', () => {
  it('offers the store’s widths for its own pictures, relative or absolute', () => {
    expect(storedMediaSizes(`/media/${ID}.jpg`, '100vw')).toEqual({
      srcSet: `/media/${ID}.jpg?w=480 480w, /media/${ID}.jpg?w=960 960w, /media/${ID}.jpg?w=1600 1600w`,
      sizes: '100vw',
    });
    expect(storedMediaSizes(`https://portify.shirah.co/media/${ID}.webp`, '100vw').srcSet).toContain('?w=1600 1600w');
  });

  it('leaves a GIF, an outside picture and an address that already asks for a size alone', () => {
    expect(storedMediaSizes(`/media/${ID}.gif`, '100vw')).toEqual({});
    expect(storedMediaSizes('https://images.example.com/a.jpg', '100vw')).toEqual({});
    expect(storedMediaSizes(`/media/${ID}.jpg?w=480`, '100vw')).toEqual({});
  });
});
