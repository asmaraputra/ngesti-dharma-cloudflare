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
]);

const ALLOWED_ATTRIBUTES: Record<string, string[]> = {
    a: ['href'],
    img: ['src', 'alt'],
};

function sanitizePastedHtml(html: string): string {
    if (typeof window === 'undefined') {
        return html;
    }

    const temp = window.document.createElement('div');
    temp.innerHTML = html;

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
                content_style: 'body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.6; }',
                // R2 Image Upload Handler
                images_upload_handler: handleImageUpload,
                automatic_uploads: true,
                images_reuse_filename: false,
                // Allow paste and drag-drop of images
                paste_data_images: true,
                paste_as_text: true,
                paste_remove_styles: true,
                paste_webkit_styles: 'none',
                paste_preprocess: (_plugin, args) => {
                    args.content = sanitizePastedHtml(args.content);
                },
                valid_elements: 'p,br,strong/b,em/i,u,ul,ol,li,blockquote,a[href],img[src|alt],code,pre',
            }}
        />
    );
}
