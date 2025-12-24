import { Editor } from '@tinymce/tinymce-react';
import { useRef } from 'react';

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
        .replace(/o\s+/g, '');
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
    const editorRef = useRef<unknown>(null);

    const handleImageUpload = async (
        blobInfo: BlobInfo,
        progress: (percent: number) => void
    ): Promise<string> => {
        const formData = new FormData();
        formData.append('file', blobInfo.blob(), blobInfo.filename());
        formData.append('folder', 'articles');

        try {
            progress(10);

            const response = await fetch('/api/upload/image', {
                method: 'POST',
                body: formData,
            });

            progress(80);

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Upload failed');
            }

            const result = await response.json();
            progress(100);

            if (result.success && result.data?.url) {
                return result.data.url;
            }

            throw new Error('Invalid response from server');
        } catch (error) {
            console.error('Image upload error:', error);
            throw error;
        }
    };

    return (
        <Editor
            apiKey={import.meta.env.VITE_TINYMCE_API_KEY || 'no-api-key'}
            onInit={(_evt, editor) => editorRef.current = editor}
            value={value}
            onEditorChange={(newValue) => onChange(newValue)}
            init={{
                height: 500,
                menubar: false,
                plugins: [
                    'advlist', 'autolink', 'lists', 'link', 'image', 'charmap', 'preview',
                    'anchor', 'searchreplace', 'visualblocks', 'code', 'fullscreen',
                    'insertdatetime', 'media', 'table', 'code', 'help', 'wordcount'
                ],
                toolbar: 'undo redo | blocks | ' +
                    'bold italic forecolor | alignleft aligncenter ' +
                    'alignright alignjustify | bullist numlist outdent indent | ' +
                    'link image | code | removeformat | help',
                placeholder: placeholder,
                content_style: 'body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; font-size: 17px; line-height: 1.8; color: #4a4a4a; } h1 { font-size: 2.5rem; font-weight: 800; color: #111; } h2 { font-size: 2rem; font-weight: 700; color: #222; } h3 { font-size: 1.5rem; font-weight: 600; color: #333; } h4 { font-size: 1.25rem; font-weight: 600; color: #444; } p { margin-bottom: 0.75rem; } ul { list-style-type: disc; margin-left: 1.5rem; } ol { list-style-type: decimal; margin-left: 1.5rem; } li { margin-bottom: 0.5rem; display: list-item; } strong, b { font-weight: 700; } blockquote { border-left: 4px solid #d97706; padding-left: 1rem; font-style: italic; } code { background: #f3f4f6; padding: 0.25rem; border-radius: 0.25rem; } pre { background: #1f2937; color: #f3f4f6; padding: 1rem; border-radius: 0.5rem; }',
                // R2 Image Upload Handler
                images_upload_handler: handleImageUpload,
                automatic_uploads: true,
                images_reuse_filename: false,

                // Paste configuration - optimized for Word content
                paste_data_images: true,
                paste_as_text: false,             // Keep HTML formatting
                paste_remove_styles_if_webkit: true,  // Clean WebKit styles
                paste_retain_style_properties: 'font-weight,font-style,text-decoration', // Keep important formatting
                paste_merge_formats: true,        // Merge similar formats
                paste_tab_spaces: 4,              // Convert tabs to spaces

                // Word-specific paste settings
                paste_word_valid_elements: 'p,b,strong,i,em,u,ol,ul,li,h1,h2,h3,h4,a[href],img[src|alt],blockquote,code,pre,br',
                paste_enable_default_filters: true,   // Enable built-in Word filters

                paste_preprocess: (_plugin, args) => {
                    args.content = sanitizePastedHtml(args.content);
                },

                valid_elements: 'p,br,strong/b,em/i,u,ul,ol,li,blockquote,a[href],img[src|alt],code,pre,h1,h2,h3,h4',
            }}
        />
    );
}
