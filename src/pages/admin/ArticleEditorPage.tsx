import { useEffect } from 'react';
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
import { ArrowLeft, Home } from 'lucide-react';
import { RichTextEditor } from '@/components/admin/RichTextEditor';
import { CompactImageUploader } from '@/components/admin/CompactImageUploader';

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
    }
  };
  return (
    <div className="min-h-screen bg-stone-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-4 flex gap-2">
          <Button type="button" variant="ghost" asChild>
            <Link to="/admin/dashboard"><ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard</Link>
          </Button>
          <Button type="button" variant="ghost" asChild>
            <Link to="/"><Home className="mr-2 h-4 w-4" /> Home</Link>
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
                    <FormControl>
                      <CompactImageUploader
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Enter URL or upload an image"
                      />
                    </FormControl>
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
                    <FormLabel>Content</FormLabel>
                    <FormControl>
                      <RichTextEditor
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Write your article content here..."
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

    </div>
  );
}