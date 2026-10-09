import { describe, expect, it } from 'vitest';
import { cn } from '../utils';

describe('Tailwind v3 consumer overrides', () => {
  it('lets a later focus outline replace the transparent outline-none shorthand', () => {
    expect(cn('focus:outline-none text-sm', 'focus:outline')).toBe('text-sm focus:outline');
  });
});
