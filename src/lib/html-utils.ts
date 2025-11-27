/**
 * Normalize HTML content from rich text editors
 * Removes excessive whitespace, empty paragraphs, and cleans up formatting
 */
export function normalizeHtmlContent(html: string): string {
  if (!html || typeof html !== 'string') return '';

  let normalized = html;

  // Remove empty paragraphs (with or without br tags)
  normalized = normalized.replace(/<p>(\s|<br\s*\/?>)*<\/p>/gi, '');

  // Remove standalone br tags that are excessive (3+ consecutive br tags)
  normalized = normalized.replace(/(<br\s*\/?>\s*){3,}/gi, '<br><br>');

  // Remove leading/trailing whitespace in paragraphs
  normalized = normalized.replace(/<p>\s+/gi, '<p>');
  normalized = normalized.replace(/\s+<\/p>/gi, '</p>');

  // Remove multiple consecutive spaces (but preserve nbsp)
  normalized = normalized.replace(/(?!&nbsp;)\s{2,}/g, ' ');

  // Clean up whitespace around heading tags
  normalized = normalized.replace(/<(h[1-6])>\s+/gi, '<$1>');
  normalized = normalized.replace(/\s+<\/(h[1-6])>/gi, '</$1>');

  // Remove trailing br before closing tags
  normalized = normalized.replace(/<br\s*\/?>\s*<\/(p|h[1-6]|li|blockquote)>/gi, '</$1>');

  // Normalize line breaks to unix style
  normalized = normalized.replace(/\r\n/g, '\n');

  // Remove excessive blank lines in content
  normalized = normalized.replace(/\n{3,}/g, '\n\n');

  return normalized.trim();
}
