import { lazy, Suspense, useEffect, useState, useRef, useDeferredValue, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { useCategoryList } from '@/lib/queries/categories';
import { useParams, useNavigate, useBlocker } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAdminMutation } from '@/lib/admin-mutation';
import { api } from '@/lib/api-client';
import type { Article, Category, ArticleStatus } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/goey-toaster';
import { Sparkles, Loader2, Plus, Trash2, Save, Send } from 'lucide-react';
import { CompactImageUploader } from '@/components/admin/CompactImageUploader';
import { MobilePreview } from '@/components/admin/MobilePreview';
import { CategorySuggestButton } from '@/components/admin/CategorySuggestButton';
import { ArticleQualityGate } from '@/components/admin/ArticleQualityGate';
import { Container } from '@/components/Container';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';

const RichTextEditor = lazy(() =>
  import('@/components/admin/RichTextEditor').then((module) => ({ default: module.RichTextEditor }))
);

// Helper to generate slug from title
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special chars
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, ''); // Remove leading/trailing hyphens
}

const articleSchema = z.object({
  title: z.string().min(1, 'Judul wajib diisi'),
  category: z.string().optional(),
  author: z.string().min(1, 'Penulis wajib diisi'),
  date: z.string().min(1, 'Tanggal wajib diisi'),
  imageUrl: z.string().min(1, 'Gambar sampul wajib diisi').refine(
    (val) => val.startsWith('/') || val.startsWith('http://') || val.startsWith('https://'),
    'URL gambar tidak valid'
  ),
  excerpt: z.string().min(1, 'Ringkasan wajib diisi'),
  content: z.string().min(1, 'Konten wajib diisi'),
});

export function ArticleEditorPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const isEditMode = !!slug;
  
  // Article status state
  const [articleStatus, setArticleStatus] = useState<ArticleStatus>('draft');
  // Holds the form values while we confirm an irreversible slug change with the
  // admin. When the title no longer matches the existing slug, publishing
  // under a new slug breaks the old public URL — so we ask first.
  const [slugChangeRequest, setSlugChangeRequest] = useState<{
    oldSlug: string;
    newSlug: string;
    values: z.infer<typeof articleSchema>;
  } | null>(null);
  
  const queryClient = useQueryClient();
  const { data: categories = [], isLoading: isLoadingCategories } =
    useCategoryList();
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  // Category deletion confirmation state
  const [categoryToDelete, setCategoryToDelete] = useState<{ id: string; name: string } | null>(null);

  const form = useForm<z.infer<typeof articleSchema>>({
    resolver: zodResolver(articleSchema),
    defaultValues: {
      title: '',
      category: '',
      author: '',
      date: new Date().toISOString().split('T')[0], // YYYY-MM-DD
      imageUrl: '',
      excerpt: '',
      content: '',
    },
  });

  // Fetch article data in edit mode
  useEffect(() => {
    if (isEditMode) {
      const fetchArticle = async () => {
        try {
          const data = await api<Article>(`/api/v1/articles/${slug}?include_drafts=true`);
          form.reset({
            title: data.title,
            category: data.category || '',
            author: data.author,
            date: data.date,
            imageUrl: data.imageUrl,
            excerpt: data.excerpt,
            content: data.content,
          });
          setArticleStatus(data.status || 'published');
        } catch (error) {
          toast.error('Gagal memuat data artikel.');
          navigate('/admin/dashboard');
        }
      };
      fetchArticle();
    }
  }, [isEditMode, slug, navigate, form]);

  const addCategoryMutation = useAdminMutation<Category, string>({
    run: (name) =>
      api<Category>('/api/v1/categories', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    invalidates: [queryKeys.categories.all],
    success: 'Kategori berhasil ditambahkan',
    error: 'Gagal menambah kategori',
    onDone: (newCategory) => {
      form.setValue('category', newCategory.name);
      setNewCategoryName('');
      setShowAddCategory(false);
    },
  });

  const handleAddCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    addCategoryMutation.mutate(name);
  };

  // Delete category
  const handleDeleteCategory = (categoryId: string, categoryName: string) => {
    setCategoryToDelete({ id: categoryId, name: categoryName });
  };

  const deleteCategoryMutation = useAdminMutation<
    unknown,
    { id: string; name: string }
  >({
    run: ({ id }) => api(`/api/v1/categories/${id}`, { method: 'DELETE' }),
    invalidates: [queryKeys.categories.all],
    success: 'Kategori berhasil dihapus',
    error: 'Gagal menghapus kategori',
    onDone: (_data, { name }) => {
      // Clear selection if deleted category was selected
      if (form.getValues('category') === name) {
        form.setValue('category', '');
      }
    },
  });

  const confirmDeleteCategory = () => {
    if (!categoryToDelete) return;
    const target = categoryToDelete;
    setCategoryToDelete(null);
    deleteCategoryMutation.mutate(target);
  };

  // Watch form values for real-time preview
  const watchedValues = useWatch({ control: form.control });
  // Debounce preview updates — only recalculate after user pauses typing
  const deferredWatched = useDeferredValue(watchedValues);
  const previewData = useMemo(
    () => ({
      title: deferredWatched.title || '',
      imageUrl: deferredWatched.imageUrl || '',
      author: deferredWatched.author || '',
      date: deferredWatched.date || '',
      excerpt: deferredWatched.excerpt || '',
      content: deferredWatched.content || '',
    }),
    [
      deferredWatched.title,
      deferredWatched.imageUrl,
      deferredWatched.author,
      deferredWatched.date,
      deferredWatched.excerpt,
      deferredWatched.content,
    ],
  );
  // Unsaved changes warning (Q6)
  // Read during render so React Hook Form subscribes before the first navigation.
  const { isDirty } = form.formState;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname
  );

  // AI Summary Generation. Writes into the form, not to a resource, so there is
  // nothing to invalidate.
  const summaryMutation = useAdminMutation<
    { summary: string },
    { content: string; title: string }
  >({
    run: (body) =>
      api<{ summary: string }>('/api/v1/ai/summary', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    invalidates: [],
    success: 'Ringkasan berhasil dibuat!',
    error: 'Gagal membuat ringkasan',
    onDone: ({ summary }) => {
      if (summary) form.setValue('excerpt', summary);
    },
  });

  const generateSummary = () => {
    const content = form.getValues('content');
    const title = form.getValues('title');

    if (!content || content.trim().length < 50) {
      toast.error('Tulis konten artikel terlebih dahulu (minimal 50 karakter)');
      return;
    }

    summaryMutation.mutate({ content, title });
  };

  const saveDraftMutation = useAdminMutation<
    { saved: Article | null; generatedSlug: string },
    z.infer<typeof articleSchema>
  >({
    run: async (values) => {
      const generatedSlug = generateSlug(values.title.trim());
      const draftData = {
        ...values,
        id: isEditMode ? slug : generatedSlug,
        slug: isEditMode ? slug : generatedSlug,
        status: 'draft' as ArticleStatus,
        author: values.author || 'Anonymous',
        date: values.date || new Date().toISOString().split('T')[0],
        imageUrl: values.imageUrl || '',
        excerpt: values.excerpt || '',
        content: values.content || '',
      };

      if (isEditMode) {
        const saved = await api<Article>(`/api/v1/articles/${slug}`, {
          method: 'PUT',
          body: JSON.stringify(draftData),
        });
        return { saved, generatedSlug };
      }

      await api('/api/v1/articles', {
        method: 'POST',
        body: JSON.stringify(draftData),
      });
      return { saved: null, generatedSlug };
    },
    invalidates: [queryKeys.articles.all, queryKeys.analytics.overview],
    success: 'Draft berhasil disimpan!',
    error: 'Gagal menyimpan draft',
    onDone: ({ saved, generatedSlug }, values) => {
      setArticleStatus('draft');
      if (saved) {
        // Reset to the server-returned record so the form's dirty flag clears
        // against the true persisted state (covers AI-generated excerpt, etc).
        form.reset({
          title: saved.title,
          category: saved.category || '',
          author: saved.author,
          date: saved.date,
          imageUrl: saved.imageUrl,
          excerpt: saved.excerpt,
          content: saved.content,
        });
        return;
      }
      // Commit the pristine form before the Router evaluates its blocker.
      flushSync(() => form.reset(values));
      navigate(`/admin/edit-article/${generatedSlug}`);
    },
  });

  const saveDraft = () => {
    const values = form.getValues();
    if (!values.title?.trim()) {
      toast.error('Judul wajib diisi untuk menyimpan draft');
      return;
    }
    saveDraftMutation.mutate(values);
  };

  // Publish keeps the existing slug by default (no URL breakage). Renaming is
  // opt-in and irreversible: it creates the article under the new slug, then
  // deletes the old one, so the old public URL stops working.
  const publishMutation = useAdminMutation<
    void,
    {
      values: z.infer<typeof articleSchema>;
      newSlug: string;
      renameFrom?: string;
    }
  >({
    run: async ({ values, newSlug, renameFrom }) => {
      if (renameFrom) {
        await api('/api/v1/articles', {
          method: 'POST',
          body: JSON.stringify({
            ...values,
            id: newSlug,
            slug: newSlug,
            status: 'published' as ArticleStatus,
          }),
        });
        await api(`/api/v1/articles/${renameFrom}`, { method: 'DELETE' });
        return;
      }

      if (isEditMode) {
        await api(`/api/v1/articles/${slug}`, {
          method: 'PUT',
          body: JSON.stringify({ ...values, slug, status: 'published' as ArticleStatus }),
        });
        return;
      }

      const articleData: Article = {
        ...values,
        id: newSlug,
        slug: newSlug,
        status: 'published',
      };
      await api('/api/v1/articles', {
        method: 'POST',
        body: JSON.stringify(articleData),
      });
    },
    invalidates: [queryKeys.articles.all, queryKeys.analytics.overview],
    success: (_data, { renameFrom }) =>
      renameFrom
        ? 'Artikel dipublikasikan dengan URL baru.'
        : 'Artikel berhasil dipublikasikan!',
    error: 'Gagal mempublikasikan artikel',
    onDone: (_data, { values }) => {
      flushSync(() => form.reset(values));
      navigate('/admin/dashboard');
    },
  });

  const onSubmit = (values: z.infer<typeof articleSchema>) => {
    const generatedSlug = generateSlug(values.title);

    // In edit mode, if the title now maps to a different slug, renaming would
    // break the existing public URL. Ask before doing anything irreversible.
    if (isEditMode && generatedSlug !== slug) {
      setSlugChangeRequest({ oldSlug: slug!, newSlug: generatedSlug, values });
      return;
    }

    publishMutation.mutate({ values, newSlug: generatedSlug });
  };
  return (
    <>
      {/* Sticky action bar: keeps save/publish reachable over the long form */}
      <div className="sticky top-[80px] lg:top-0 z-30 border-b bg-brand-surface/95 backdrop-blur supports-[backdrop-filter]:bg-brand-surface/80">
        <Container className="py-3 lg:px-8 xl:px-8 2xl:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-semibold text-brand-text truncate">
                {isEditMode ? 'Edit Artikel' : 'Buat Artikel Baru'}
              </h1>
              {isEditMode && (
                <Badge variant={articleStatus === 'draft' ? 'secondary' : 'default'} className="shrink-0">
                  {articleStatus === 'draft' ? 'Draf' : 'Dipublikasikan'}
                </Badge>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-touch sm:min-h-0"
                disabled={saveDraftMutation.isPending || publishMutation.isPending}
                onClick={saveDraft}
              >
                {saveDraftMutation.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Menyimpan…</>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> Simpan Draft</>
                )}
              </Button>
              <Button
                type="submit"
                form="article-editor-form"
                size="sm"
                className="min-h-touch sm:min-h-0"
                disabled={publishMutation.isPending || saveDraftMutation.isPending}
              >
                {publishMutation.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Mempublikasikan…</>
                ) : (
                  <><Send className="mr-2 h-4 w-4" /> Publikasikan</>
                )}
              </Button>
            </div>
          </div>
        </Container>
      </div>

      <Container className="px-5 py-5 sm:py-6 lg:px-8 lg:py-8 xl:px-8 2xl:px-8">
      <div className="max-w-screen-2xl mx-auto">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Editor Form */}
          <div className="xl:col-span-8">
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="font-display text-xl">Konten</CardTitle>
                <CardDescription>Lengkapi formulir di bawah untuk {isEditMode ? 'memperbarui' : 'membuat'} artikel.</CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form id="article-editor-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    {/* Row 1: Judul & Kategori */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <FormField control={form.control} name="title" render={({ field }) => (
                        <FormItem className="md:col-span-8">
                          <FormLabel>Judul</FormLabel>
                          <FormControl><Input placeholder="Judul artikel" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="category" render={({ field }) => (
                        <FormItem className="md:col-span-4">
                          <FormLabel>Kategori</FormLabel>
                          <div className="flex gap-2">
                            <Select onValueChange={field.onChange} value={field.value || ''} disabled={isLoadingCategories}>
                              <FormControl>
                                <SelectTrigger className="flex-1">
                                  <SelectValue placeholder={isLoadingCategories ? "Memuat…" : "Pilih kategori"} />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {categories.map((cat) => (
                                  <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => setShowAddCategory(true)}
                              aria-label="Kelola kategori"
                              title="Kelola kategori"
                              className="h-9 w-9 shrink-0"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                          <CategorySuggestButton
                            title={watchedValues.title || ''}
                            content={`${watchedValues.excerpt || ''}\n${watchedValues.content || ''}`}
                            contentKind="artikel"
                            onSelect={(cat) => form.setValue('category', cat, { shouldDirty: true })}
                          />
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    {/* Row 2: Penulis, Tanggal, Gambar */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <FormField control={form.control} name="author" render={({ field }) => (
                        <FormItem className="md:col-span-3">
                          <FormLabel>Penulis</FormLabel>
                          <FormControl><Input placeholder="Nama penulis" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="date" render={({ field }) => (
                        <FormItem className="md:col-span-3">
                          <FormLabel>Tanggal</FormLabel>
                          <FormControl><Input type="date" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={form.control} name="imageUrl" render={({ field }) => (
                        <FormItem className="md:col-span-6">
                          <FormLabel>Gambar Sampul</FormLabel>
                          <FormControl>
                            <CompactImageUploader
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="URL atau unggah gambar"
                              folder="articles"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>

                    {/* Row 3: Ringkasan */}
                    <FormField control={form.control} name="excerpt" render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel>Ringkasan</FormLabel>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={generateSummary}
                            disabled={summaryMutation.isPending}
                            className="h-7 text-xs text-brand-accent hover:text-brand-accent/80 hover:bg-brand-accent/10"
                          >
                            {summaryMutation.isPending ? (
                              <>
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                Membuat…
                              </>
                            ) : (
                              <>
                                <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                                Buat dengan AI
                              </>
                            )}
                          </Button>
                        </div>
                        <FormControl><Textarea placeholder="Ringkasan singkat artikel…" className="h-20 resize-none" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    {/* Row 4: Konten (larger) */}
                    <FormField control={form.control} name="content" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Konten Artikel</FormLabel>
                        <FormControl>
                          <Suspense
                            fallback={<div className="h-[500px] w-full rounded-md border border-brand-accent/15 bg-brand-surface-muted animate-pulse" />}
                          >
                            <RichTextEditor
                              value={field.value}
                              onChange={field.onChange}
                              placeholder="Tulis konten artikel di sini…"
                            />
                          </Suspense>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <ArticleQualityGate
                      title={watchedValues.title || ''}
                      author={watchedValues.author || ''}
                      category={watchedValues.category || ''}
                      excerpt={watchedValues.excerpt || ''}
                      content={watchedValues.content || ''}
                      imageUrl={watchedValues.imageUrl || ''}
                      disabled={saveDraftMutation.isPending || publishMutation.isPending}
                    />

                  </form>
                </Form>
              </CardContent>
            </Card>
          </div>

          {/* Mobile Preview - Hidden on smaller screens */}
          <aside className="hidden xl:block xl:col-span-4">
            <div className="sticky top-20">
              <MobilePreview data={previewData} />
            </div>
          </aside>
        </div>
      </div>
      </Container>

      {/* Manage Categories Dialog */}
      <Dialog open={showAddCategory} onOpenChange={setShowAddCategory}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Kelola Kategori</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Add new category */}
            <div className="flex gap-2">
              <Input
                placeholder="Nama kategori baru"
                aria-label="Nama kategori baru"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    // Guard IME composition confirmation (including Safari's keyCode 229 ordering quirk).
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                    e.preventDefault();
                    handleAddCategory();
                  }
                }}
                className="flex-1"
              />
              <Button 
                type="button" 
                onClick={handleAddCategory} 
                aria-label="Tambah kategori baru"
                disabled={addCategoryMutation.isPending || !newCategoryName.trim()}
                size="sm"
              >
                {addCategoryMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              </Button>
            </div>

            {/* Existing categories list */}
            {categories.length > 0 && (
              <div className="border rounded-md divide-y max-h-48 overflow-y-auto">
                {categories.map((cat) => (
                  <div key={cat.id} className="flex items-center justify-between px-3 py-2 hover:bg-muted/50">
                    <span className="text-sm">{cat.name}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteCategory(cat.id, cat.name)}
                      aria-label={`Hapus kategori ${cat.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {categories.length === 0 && !isLoadingCategories && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Belum ada kategori. Tambahkan kategori pertama!
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setShowAddCategory(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete category confirmation dialog (B14) */}
      {categoryToDelete && (
        <AlertDialog open onOpenChange={(open) => { if (!open) setCategoryToDelete(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Hapus Kategori?</AlertDialogTitle>
              <AlertDialogDescription>
                Kategori <strong>{categoryToDelete.name}</strong> akan dihapus secara permanen.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDeleteCategory} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Hapus
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* Confirm an irreversible slug (URL) change before publishing */}
      {slugChangeRequest && (
        <AlertDialog open>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Judul berubah. Ganti URL artikel?</AlertDialogTitle>
              <AlertDialogDescription>
                Judul baru menghasilkan URL berbeda:{" "}
                <span className="block mt-2 font-mono text-xs break-all">
                  /blog/{slugChangeRequest.newSlug}
                </span>{" "}
                URL lama <span className="font-mono text-xs break-all">/blog/{slugChangeRequest.oldSlug}</span>{" "}
                akan berhenti berfungsi (berdampak pada tautan & SEO). Anda bisa
                mempertahankan URL lama, atau menggantinya.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setSlugChangeRequest(null)}>
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  const req = slugChangeRequest;
                  setSlugChangeRequest(null);
                  publishMutation.mutate({
                    values: req.values,
                    newSlug: req.oldSlug,
                  });
                }}
              >
                Pertahankan URL lama
              </AlertDialogAction>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  const req = slugChangeRequest;
                  setSlugChangeRequest(null);
                  publishMutation.mutate({
                    values: req.values,
                    newSlug: req.newSlug,
                    renameFrom: req.oldSlug,
                  });
                }}
              >
                Ganti URL
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {/* Unsaved changes navigation blocker (Q6) */}
      {blocker.state === 'blocked' && (
        <AlertDialog open>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Tinggalkan halaman?</AlertDialogTitle>
              <AlertDialogDescription>
                Artikel belum disimpan. Perubahan akan hilang jika Anda meninggalkan halaman ini.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => blocker.reset()}>Tetap di sini</AlertDialogCancel>
              <AlertDialogAction onClick={() => blocker.proceed()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Tinggalkan
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
