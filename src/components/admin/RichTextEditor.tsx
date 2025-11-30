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
            }}
        />
    );
}
