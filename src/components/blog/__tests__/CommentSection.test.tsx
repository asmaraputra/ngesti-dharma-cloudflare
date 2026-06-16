import { render, screen, act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommentSection } from '../CommentSection';

// DiscussionEmbed is heavy + network-bound; mock it so we can assert call identity.
vi.mock('disqus-react', () => ({
  DiscussionEmbed: vi.fn((props: { shortname: string; config: unknown }) => (
    <div data-testid="disqus">
      {props.shortname}:{JSON.stringify(props.config)}
    </div>
  )),
}));

// Controllable IntersectionObserver so tests can flip "in view" on demand,
// overriding the inert global stub from src/__tests__/setup.ts.
let triggerIntersect: (isIntersecting: boolean) => void = () => {};
beforeEach(() => {
  triggerIntersect = () => {};
  // @ts-expect-error — partial mock overriding the global from setup.ts
  global.IntersectionObserver = class {
    cb: (entries: { isIntersecting: boolean }[]) => void;
    constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
      this.cb = cb;
    }
    observe() {
      triggerIntersect = (isIntersecting: boolean) =>
        this.cb([{ isIntersecting }]);
    }
    unobserve() {}
    disconnect() {}
  };
});

describe('CommentSection', () => {
  it('keeps the Disqus config object identity stable across re-renders', async () => {
    const { DiscussionEmbed } = await import('disqus-react');
    const mock = vi.mocked(DiscussionEmbed);

    const props = { slug: 'post-1', title: 'Post 1', url: 'https://x.test/blog/post-1' };
    const { rerender } = render(<CommentSection {...props} />);

    // The mount gate means DiscussionEmbed renders only once the sentinel is
    // observed as in view. Trigger that so the mock gets a first call.
    await act(async () => {
      triggerIntersect(true);
    });
    await screen.findByTestId('disqus');

    const firstConfig = mock.mock.calls[0][0].config;
    expect(firstConfig).toMatchObject({
      identifier: 'post-1',
      title: 'Post 1',
      url: 'https://x.test/blog/post-1',
    });

    // Re-render with identical props → config identity must be stable.
    // (DiscussionEmbed is already mounted now, so this is a re-render, not a
    // fresh mount — the mock records the new props object.)
    rerender(<CommentSection {...props} />);
    const secondConfig = mock.mock.calls.at(-1)![0].config;

    expect(secondConfig).toBe(firstConfig);
  });

  it('does not mount Disqus until the section nears the viewport', () => {
    render(<CommentSection slug="post-1" title="Post 1" />);

    // Heading is always present, but the Disqus widget must NOT be mounted yet.
    expect(screen.getByText('Komentar')).toBeInTheDocument();
    expect(screen.queryByTestId('disqus')).not.toBeInTheDocument();
  });

  it('mounts Disqus after the sentinel enters the viewport (one-shot)', async () => {
    render(<CommentSection slug="post-1" title="Post 1" />);

    expect(screen.queryByTestId('disqus')).not.toBeInTheDocument();

    // Simulate the user scrolling the section into view.
    await act(async () => {
      triggerIntersect(true);
    });

    expect(await screen.findByTestId('disqus')).toBeInTheDocument();
  });
});
