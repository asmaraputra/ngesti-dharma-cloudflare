import { describe, it, expect } from 'vitest';
import { normalizeHtmlContent } from '../html-utils';

describe('normalizeHtmlContent', () => {
  it('should remove empty paragraphs', () => {
    const input = '<p>Content</p><p></p><p>More content</p>';
    const expected = '<p>Content</p><p>More content</p>';
    expect(normalizeHtmlContent(input)).toBe(expected);
  });

  it('should remove paragraphs with only br tags', () => {
    const input = '<p>Content</p><p><br></p><p>More content</p>';
    const expected = '<p>Content</p><p>More content</p>';
    expect(normalizeHtmlContent(input)).toBe(expected);
  });

  it('should normalize multiple consecutive br tags', () => {
    const input = '<p>Line 1<br><br><br><br>Line 2</p>';
    const expected = '<p>Line 1<br><br>Line 2</p>';
    expect(normalizeHtmlContent(input)).toBe(expected);
  });

  it('should trim whitespace in paragraphs', () => {
    const input = '<p>  Content with spaces  </p>';
    const expected = '<p>Content with spaces</p>';
    expect(normalizeHtmlContent(input)).toBe(expected);
  });

  it('should clean up whitespace around headings', () => {
    const input = '<h2>  Heading  </h2><h3>  Subheading  </h3>';
    const expected = '<h2>Heading</h2><h3>Subheading</h3>';
    expect(normalizeHtmlContent(input)).toBe(expected);
  });

  it('should remove trailing br before closing tags', () => {
    const input = '<p>Content<br></p><h2>Heading<br></h2>';
    const expected = '<p>Content</p><h2>Heading</h2>';
    expect(normalizeHtmlContent(input)).toBe(expected);
  });

  it('should handle empty or null input', () => {
    expect(normalizeHtmlContent('')).toBe('');
    expect(normalizeHtmlContent(null as any)).toBe('');
    expect(normalizeHtmlContent(undefined as any)).toBe('');
  });

  it('should normalize line breaks to unix style', () => {
    const input = '<p>Line 1\r\nLine 2\r\nLine 3</p>';
    const result = normalizeHtmlContent(input);
    expect(result).toContain('<p>');
    expect(result).toContain('</p>');
    expect(result).not.toContain('\r\n');
  });

  it('should remove excessive blank lines', () => {
    const input = '<p>Paragraph 1</p>\n\n\n\n<p>Paragraph 2</p>';
    const result = normalizeHtmlContent(input);
    expect(result).toContain('<p>Paragraph 1</p>');
    expect(result).toContain('<p>Paragraph 2</p>');
    expect(result).not.toContain('\n\n\n');
  });

  it('should handle complex article content', () => {
    const input = `
      <h2>  Section Title  </h2>
      <p>  First paragraph.  </p>
      <p></p>
      <p><br></p>
      <p>  Second paragraph with<br><br><br>too many breaks.  </p>
      <h3>  Subsection  </h3>
      <p>More content<br></p>
    `;
    const result = normalizeHtmlContent(input);
    
    expect(result).not.toContain('<p></p>');
    expect(result).not.toContain('<p><br></p>');
    expect(result).not.toContain('<br><br><br>');
    expect(result).toContain('<h2>Section Title</h2>');
    expect(result).toContain('<h3>Subsection</h3>');
  });
});
