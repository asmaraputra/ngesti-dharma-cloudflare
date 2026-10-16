import { Editor } from '@tinymce/tinymce-react';
import { uploadFormData } from '@/lib/api-client';


interface RichTextEditorProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}

type BlobInfo = {
    id: () => string;
    name: () => string;
    filename: () => string;
    blob: () => Blob;
    base64: () => string;
    blobUri: () => string;
    uri: () => string | undefined;
};

const ALLOWED_TAGS = new Set([
    'p',
    'br',
    'strong',
    'b',
    'em',
    'i',
    'u',
    'ul',
    'ol',
    'li',
    'blockquote',
    'a',
    'img',
    'code',
    'pre',
    'h1',
    'h2',
    'h3',
    'h4',
]);

const ALLOWED_ATTRIBUTES: Record<string, string[]> = {
    a: ['href'],
    img: ['src', 'alt'],
};

/**
 * Clean Microsoft Word HTML before sanitization
 * Word generates very messy HTML with lots of proprietary styles and tags
 */
function cleanWordHtml(html: string): string {
    return html
        // Remove Word-specific XML declarations and namespaces
        .replace(/<\?xml[^>]*>/gi, '')
        .replace(/<\/?o:[^>]*>/gi, '')
        .replace(/<\/?v:[^>]*>/gi, '')
        .replace(/<\/?w:[^>]*>/gi, '')
        .replace(/<\/?m:[^>]*>/gi, '')
        // Remove Word conditional comments
        .replace(/<!--\[if[^\]]*\]>[\s\S]*?<!\[endif\]-->/gi, '')
        .replace(/<!--\[if[^\]]*\]-->/gi, '')
        .replace(/<!--\[endif\]-->/gi, '')
        // Remove mso-* styles (Microsoft Office styles)
        .replace(/mso-[^:;'"]+:[^;'"]+;?/gi, '')
        // Remove empty style attributes
        .replace(/\s*style\s*=\s*["']\s*["']/gi, '')
        // Remove Word class names (MsoNormal, MsoListParagraph, etc.)
        .replace(/\s*class\s*=\s*["'][^"']*Mso[^"']*["']/gi, '')
        // Remove empty spans that Word adds
        .replace(/<span\s*>\s*<\/span>/gi, '')
        // Remove font tags (deprecated)
        .replace(/<\/?font[^>]*>/gi, '')
        // Clean up excessive whitespace
        .replace(/\s+/g, ' ')
        // Remove empty paragraphs
        .replace(/<p[^>]*>\s*(&nbsp;|\u00a0)?\s*<\/p>/gi, '')
        // Convert Word's bullet lists (sometimes uses weird characters)
        .replace(/·\s*/g, '')
        .replace(/^\s*o\s+/gm, '');
}

function sanitizePastedHtml(html: string): string {
    if (typeof window === 'undefined') {
        return html;
    }

    // First, clean Word-specific formatting
    const cleanedHtml = cleanWordHtml(html);

    const temp = window.document.createElement('div');
    temp.innerHTML = cleanedHtml;

    const sanitizeElement = (el: Element) => {
        const tagName = el.tagName.toLowerCase();

        if (!ALLOWED_TAGS.has(tagName)) {
            const parent = el.parentNode;
            if (!parent) {
                el.remove();
                return;
            }

            const children = Array.from(el.childNodes);
            children.forEach((child) => {
                parent.insertBefore(child, el);
                if (child.nodeType === Node.ELEMENT_NODE) {
                    sanitizeElement(child as Element);
                }
            });
            parent.removeChild(el);
            return;
        }

        const allowedAttrs = ALLOWED_ATTRIBUTES[tagName] || [];
        Array.from(el.attributes).forEach((attr) => {
            const attrName = attr.name.toLowerCase();
            if (!allowedAttrs.includes(attrName)) {
                el.removeAttribute(attr.name);
                return;
            }

            if (attrName === 'href' && attr.value.trim().startsWith('javascript:')) {
                el.removeAttribute(attr.name);
            }
        });

        Array.from(el.childNodes).forEach((child) => {
            if (child.nodeType === Node.ELEMENT_NODE) {
                sanitizeElement(child as Element);
            }
        });
    };

    Array.from(temp.childNodes).forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE) {
            sanitizeElement(node as Element);
        }
    });

    return temp.innerHTML;
}

export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
    const handleImageUpload = async (
        blobInfo: BlobInfo,
        progress: (percent: number) => void
    ): Promise<string> => {
        const formData = new FormData();
        formData.append('file', blobInfo.blob(), blobInfo.filename());
        formData.append('folder', 'articles');

        progress(10);

        const { url } = await uploadFormData<{ url: string }>(
            '/api/v1/upload/image',
            formData,
        );

        progress(100);

        if (!url) {
            throw new Error('Invalid response from server');
        }

        return url;
    };

    return (
        <Editor
            apiKey={import.meta.env.VITE_TINYMCE_API_KEY || 'no-api-key'}
            value={value}
            onEditorChange={(newValue: string) => onChange(newValue)}
            init={{
                height: 500,
                menubar: false,
                plugins: [
                    'advlist', 'autolink', 'lists', 'link', 'image', 'charmap', 'preview',
                    'anchor', 'searchreplace', 'visualblocks', 'code', 'fullscreen',
                    'insertdatetime', 'media', 'table', 'help', 'wordcount'
                ],
                toolbar: 'undo redo | blocks | ' +
                    'bold italic forecolor | alignleft aligncenter ' +
                    'alignright alignjustify | bullist numlist outdent indent | ' +
                    'link image | code | removeformat | help',
                // SEO: Restrict heading levels to H2-H4 inside article body.
                // The article page already provides the page-level <h1>; allowing
                // editors to insert another H1 (or skip levels) breaks heading hierarchy.
                block_formats: 'Paragraph=p; Heading 2=h2; Heading 3=h3; Heading 4=h4; Blockquote=blockquote; Code=pre',
                placeholder: placeholder,
                content_style: '@font-face { font-family: Montserrat; font-style: normal; font-weight: 400 700; font-display: swap; src: url(/fonts/montserrat-normal-latin.woff2) format("woff2"); } body { font-family: Montserrat, Arial, sans-serif; font-size: 17px; line-height: 1.8; color: #5F6969; } h1 { font-size: 2.5rem; font-weight: 800; color: #262626; } h2 { font-size: 2rem; font-weight: 700; color: #262626; } h3 { font-size: 1.5rem; font-weight: 600; color: #262626; } h4 { font-size: 1.25rem; font-weight: 600; color: #262626; } p { margin-bottom: 0.75rem; } ul { list-style-type: disc; margin-left: 1.5rem; } ol { list-style-type: decimal; margin-left: 1.5rem; } li { margin-bottom: 0.5rem; display: list-item; } strong, b { font-weight: 700; } blockquote { border-left: 4px solid #0A6160; padding-left: 1rem; font-style: italic; } code { background: #E6EDED; padding: 0.25rem; border-radius: 0.25rem; } pre { background: #134F4E; color: #E6EDED; padding: 1rem; border-radius: 0.5rem; }',
                // R2 Image Upload Handler
                images_upload_handler: handleImageUpload,
                automatic_uploads: true,
                images_reuse_filename: false,

                // Paste configuration - TinyMCE 8 handles Word content automatically
                paste_data_images: true,
                paste_as_text: false,             // Keep HTML formatting
                paste_remove_styles_if_webkit: true,  // Clean WebKit styles
                paste_merge_formats: true,        // Merge similar formats
                paste_tab_spaces: 4,              // Convert tabs to spaces

                paste_preprocess: (_plugin: unknown, args: { content: string }) => {
                    args.content = sanitizePastedHtml(args.content);
                },

                // SEO: only allow H2-H4 in article body. H1 is reserved for the page title.
                valid_elements: 'p,br,strong/b,em/i,u,ul,ol,li,blockquote,a[href],img[src|alt],code,pre,h2,h3,h4',
            }}
        />
    );
}
