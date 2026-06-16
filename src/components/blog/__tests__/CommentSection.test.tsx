import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CommentSection } from '../CommentSection';

// DiscussionEmbed is heavy + network-bound; mock it so we can assert call identity.
vi.mock('disqus-react', () => ({
  DiscussionEmbed: vi.fn((props: { shortname: string; config: unknown }) => (
    <div data-testid="disqus">
      {props.shortname}:{JSON.stringify(props.config)}
    </div>
  )),
}));

describe('CommentSection', () => {
  it('keeps the Disqus config object identity stable across re-renders', async () => {
    const { DiscussionEmbed } = await import('disqus-react');
    const mock = vi.mocked(DiscussionEmbed);

    const props = { slug: 'post-1', title: 'Post 1', url: 'https://x.test/blog/post-1' };
    const { rerender } = render(<CommentSection {...props} />);

    const firstConfig = mock.mock.calls[0][0].config;
    expect(firstConfig).toMatchObject({
      identifier: 'post-1',
      title: 'Post 1',
      url: 'https://x.test/blog/post-1',
    });

    // Re-render with identical props → config identity must be stable.
    rerender(<CommentSection {...props} />);
    const secondConfig = mock.mock.calls.at(-1)![0].config;

    expect(secondConfig).toBe(firstConfig);
  });
});
