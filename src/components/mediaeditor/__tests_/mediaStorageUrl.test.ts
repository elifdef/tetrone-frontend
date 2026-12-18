import { describe, expect, it } from 'vitest';
import { resolveMediaStorageUrl } from '../../../utils/mediaStorageUrl';

describe('resolveMediaStorageUrl', () => {
  it('routes remote backend storage URLs through the same-origin proxy', () => {
    const result = resolveMediaStorageUrl(
      'http://localhost:8000/storage/emojis/pack/sticker.webp',
    );

    expect(result).toBe('/storage/emojis/pack/sticker.webp');
  });

  it('preserves query strings and hashes', () => {
    const result = resolveMediaStorageUrl(
      'http://localhost:8000/storage/emojis/sticker.webp?v=2#preview',
    );

    expect(result).toBe('/storage/emojis/sticker.webp?v=2#preview');
  });

  it('does not rewrite same-origin storage URLs', () => {
    const result = resolveMediaStorageUrl(
      `${window.location.origin}/storage/emojis/sticker.webp`,
    );

    expect(result).toBe(`${window.location.origin}/storage/emojis/sticker.webp`);
  });

  it('does not rewrite unrelated external CDN URLs', () => {
    const result = resolveMediaStorageUrl(
      'https://cdn.example.com/images/sticker.webp',
    );

    expect(result).toBe('https://cdn.example.com/images/sticker.webp');
  });

  it('returns null for an absent sticker URL', () => {
    expect(resolveMediaStorageUrl(null)).toBeNull();
    expect(resolveMediaStorageUrl(undefined)).toBeNull();
  });
});
