import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BookOpen, Copy, Edit, FileText, LockKeyhole, Trash2 } from 'lucide-react';
import type { DigitalBookAdmin } from '@shared/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { AdminSearch, adminSelectClassName } from './AdminSearch';
import { AdminActionMenu } from './AdminActionMenu';

interface AdminBookCatalogProps {
  books: DigitalBookAdmin[];
  total: number;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onEdit: (book: DigitalBookAdmin) => void;
  onCopy: (slug: string) => void;
  onDelete: (slug: string) => void;
  isDeleting: boolean;
}

export function AdminBookCatalog({ books, total, isLoading, isError, onRetry, onEdit, onCopy, onDelete, isDeleting }: AdminBookCatalogProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const published = books.filter((book) => book.status === 'published').length;
  const partial = total > books.length;
  const pages = books.reduce((total, book) => total + (book.pageCount ?? 0), 0);
  const visible = books.filter((book) => (status === 'all' || book.status === status) &&
    `${book.title} ${book.author ?? ''}`.toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID')));

  return (
    <div className="space-y-7">
      {isLoading ? <Skeleton className="h-28" /> : !isError && (
        <section aria-label="Ringkasan perpustakaan" className="flex flex-col gap-5 rounded-lg bg-brand-tint p-5 text-brand-primary sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4"><p className="text-5xl font-semibold tabular-nums">{total}</p><p className="text-sm font-medium">buku dalam<br />perpustakaan digital</p></div>
          <dl className="grid grid-cols-3 gap-4 border-t border-brand-border pt-4 text-sm sm:w-1/2 sm:border-0 sm:pt-0">
            {[['Publik', published], ['Privat', books.length - published], ['Halaman', pages]].map(([label, value]) => (
              <div key={label} className="border-brand-border sm:border-l sm:pl-6"><dd className="text-xl font-semibold tabular-nums">{value}</dd><dt className="mt-1 text-xs">{label}{partial ? ' dimuat' : ''}</dt></div>
            ))}
          </dl>
        </section>
      )}
      <section aria-labelledby="book-catalog-title" className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h2 id="book-catalog-title" className="text-xl font-bold text-brand-text">Koleksi buku</h2>
          <div className="flex flex-col gap-3 sm:flex-row lg:w-[510px]">
            <AdminSearch label="Cari buku" placeholder="Cari buku atau penulis" value={search} onChange={setSearch} />
            <select aria-label="Status buku" className={adminSelectClassName} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="all">Semua status</option><option value="published">Publik</option><option value="private">Privat</option>
            </select>
          </div>
        </div>
        {partial && <p className="text-xs text-brand-text-muted">{books.length} buku dimuat dari {total}. Pencarian, filter, dan rincian ringkasan berlaku pada buku yang dimuat.</p>}
        {isError ? <div role="alert" className="rounded-lg border border-brand-border p-8 text-center"><p>Gagal memuat buku.</p><Button variant="outline" className="mt-4" onClick={onRetry}>Coba Lagi</Button></div> : isLoading ? (
          <div className="grid gap-6 md:grid-cols-2">{[0, 1].map((item) => <Skeleton key={item} className="h-[480px]" />)}</div>
        ) : visible.length ? (
          <div className="grid gap-6 md:grid-cols-2">
            {visible.map((book) => (
              <article key={book.slug} className="min-w-0 rounded-lg border border-brand-border bg-white">
                <div className="flex h-64 items-center justify-center rounded-t-lg bg-brand-tint p-6 sm:h-72">
                  <img src={book.coverUrl} alt={`Sampul buku ${book.title}`} loading="lazy" className="h-full max-w-full rounded-sm object-contain shadow-soft" />
                </div>
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3"><p className="text-xs font-medium uppercase tracking-wider text-brand-text-muted">{book.category || 'Pustaka Dharma'}</p><Badge variant="secondary" className="bg-brand-tint text-brand-primary">{book.status === 'published' ? 'Publik' : 'Privat'}</Badge></div>
                  <div><h3 className="text-xl font-bold leading-snug">{book.title}</h3><p className="mt-2 text-sm text-brand-text-muted">{book.author || 'Penulis belum dicantumkan'}</p></div>
                  <p className="flex items-center gap-2 text-xs text-brand-text-muted"><FileText className="h-4 w-4" aria-hidden />PDF{book.pageCount != null ? ` · ${book.pageCount} halaman` : ''}{book.year ? ` · ${book.year}` : ''}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => onEdit(book)} aria-label={`Edit buku ${book.title}`}>Edit buku<Edit className="h-4 w-4" aria-hidden /></Button>
                    {book.status === 'published' ? <Button variant="ghost" asChild><Link to={`/buku/${book.slug}`} aria-label={`Baca publik ${book.title}`}>Baca publik<ArrowUpRight className="h-4 w-4" aria-hidden /></Link></Button> : <span className="flex items-center gap-2 text-xs text-brand-text-muted"><LockKeyhole className="h-4 w-4" aria-hidden />Akses privat</span>}
                    <AdminActionMenu label={`Aksi buku ${book.title}`}>
                      <AlertDialog>
                        <AlertDialogTrigger asChild><Button variant="ghost" className="w-full justify-start text-destructive" disabled={isDeleting} aria-label={`Hapus buku ${book.title}`}><Trash2 className="h-4 w-4" aria-hidden />Hapus buku</Button></AlertDialogTrigger>
                        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Hapus buku?</AlertDialogTitle><AlertDialogDescription>Buku {book.title}, sampul, dan PDF akan dihapus permanen.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel><AlertDialogAction disabled={isDeleting} className="bg-destructive hover:bg-destructive/90" onClick={() => onDelete(book.slug)}>Hapus</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
                      </AlertDialog>
                    </AdminActionMenu>
                  </div>
                  {book.status === 'published' && <div className="flex items-center justify-between gap-2 border-t border-brand-border pt-3"><div className="min-w-0"><p className="text-xs text-brand-text-muted">Tautan publik</p><p className="break-all text-xs text-brand-primary">/buku/{book.slug}</p></div><Button variant="ghost" size="sm" onClick={() => onCopy(book.slug)} aria-label={`Salin link publik buku ${book.title}`}><Copy className="h-4 w-4" aria-hidden />Salin</Button></div>}
                </div>
              </article>
            ))}
          </div>
        ) : <div className="rounded-lg border border-dashed border-brand-border py-16 text-center"><BookOpen className="mx-auto mb-4 h-8 w-8 text-brand-primary" aria-hidden /><p>{books.length ? 'Tidak ada buku yang sesuai.' : 'Belum ada buku digital'}</p></div>}
        {!isLoading && !isError && <p role="status" className="text-xs text-brand-text-muted">{visible.length} dari {books.length} buku</p>}
      </section>
      <aside className="flex gap-4 border-t border-brand-border py-5"><BookOpen className="h-5 w-5 shrink-0 text-brand-primary" aria-hidden /><div><h2 className="text-sm font-semibold text-brand-primary">Jaga tautan baca tetap terhubung.</h2><p className="mt-2 text-sm text-brand-text-muted">Ganti PDF dan sampul melalui Edit buku. Hindari menghapus file yang masih dipakai langsung dari Penyimpanan.</p></div></aside>
    </div>
  );
}
