import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { api } from '@/lib/api-client';
import type { Article } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { toast } from 'sonner';
import { ArrowLeft, Image as ImageIcon } from 'lucide-react';
import { ImageInserterDialog } from '@/components/admin/ImageInserterDialog';
const articleSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  slug: z.string().min(1, 'Slug is required').regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase with hyphens, e.g., "my-article-slug"'),
  author: z.string().min(1, 'Author is required'),
  date: z.string().min(1, 'Date is required'),
  imageUrl: z.string().url('Must be a valid URL'),
  excerpt: z.string().min(1, 'Excerpt is required'),
  content: z.string().min(1, 'Content is required'),
});
export function ArticleEditorPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const isEditMode = !!slug;
  const [isImageDialogOpen, setIsImageDialogOpen] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const form = useForm<z.infer<typeof articleSchema>>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      title: '',
      slug: '',
      author: '',
      date: new Date().toISOString().split('T')[0], // YYYY-MM-DD
      imageUrl: '',
      excerpt: '',
      content: '',
    },
  });
  useEffect(() => {
    if (isEditMode) {
      const fetchArticle = async () => {
        try {
          const data = await api<Article>(`/api/articles/${slug}`);
          form.reset(data);
        } catch (error) {
          toast.error('Failed to fetch article data.');
          navigate('/admin/dashboard');
        }
      };
      fetchArticle();
    }
  }, [isEditMode, slug, form, navigate]);
  const handleInsertImage = (imageTag: string) => {
    const textarea = contentRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentValue = form.getValues('content');
    const newValue =
      currentValue.substring(0, start) +
      imageTag +
      currentValue.substring(end);
    form.setValue('content', newValue, { shouldDirty: true, shouldValidate: true });
    // After update, focus and set cursor position
    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + imageTag.length;
    }, 0);
  };
  const onSubmit = async (values: z.infer<typeof articleSchema>) => {
    try {
      if (isEditMode) {
        await api(`/api/articles/${slug}`, {
          method: 'PUT',
          body: JSON.stringify(values),
        });
        toast.success('Article updated successfully!');
      } else {
        const articleData: Article = { ...values, id: values.slug };
        await api('/api/articles', {
          method: 'POST',
          body: JSON.stringify(articleData),
        });
        toast.success('Article created successfully!');
      }
      navigate('/admin/dashboard');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An error occurred.';
      toast.error(errorMessage);
      console.error(error);
    }
  };
  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-4">
          <Button variant="ghost" asChild>
            <Link to="/admin/dashboard"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard</Link>
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-2xl">{isEditMode ? 'Edit Article' : 'Create New Article'}</CardTitle>
            <CardDescription>Fill out the form below to {isEditMode ? 'update the' : 'create a new'} article.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl><Input placeholder="Article Title" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="slug" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Slug</FormLabel>
                    <FormControl><Input placeholder="article-title-slug" {...field} disabled={isEditMode} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="author" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Author</FormLabel>
                      <FormControl><Input placeholder="Author Name" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="date" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date</FormLabel>
                      <FormControl><Input type="date" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="imageUrl" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Image URL</FormLabel>
                    <FormControl><Input placeholder="https://images.unsplash.com/..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="excerpt" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Excerpt</FormLabel>
                    <FormControl><Textarea placeholder="A short summary of the article..." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="content" render={({ field }) => (
                  <FormItem>
                    <div className="flex justify-between items-center">
                      <FormLabel>Content (HTML)</FormLabel>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIsImageDialogOpen(true)}
                      >
                        <ImageIcon className="mr-2 h-4 w-4" />
                        Insert Image
                      </Button>
                    </div>
                    <FormControl>
                      <Textarea
                        placeholder="<h2>Title</h2><p>Content...</p>"
                        {...field}
                        ref={contentRef}
                        rows={20}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? 'Saving...' : (isEditMode ? 'Update Article' : 'Create Article')}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
      <ImageInserterDialog
        open={isImageDialogOpen}
        onOpenChange={setIsImageDialogOpen}
        onInsertImage={handleInsertImage}
      />
    </div>
  );
}