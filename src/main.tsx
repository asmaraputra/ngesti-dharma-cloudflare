import '@/lib/error-reporter';
import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  RouterProvider,
} from "react-router-dom";
import { UnheadProvider, createHead } from '@unhead/react/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { RouteErrorBoundary } from '@/components/RouteErrorBoundary';
import { PageLoader } from '@/components/PageLoader';
import '@/index.css'
import 'goey-toast/styles.css'

import { HomePage } from '@/pages/HomePage';

// Lazy load page components
const BlogPage = lazy(() => import('@/pages/BlogPage').then(m => ({ default: m.BlogPage })));
const ArticlePage = lazy(() => import('@/pages/ArticlePage').then(m => ({ default: m.ArticlePage })));
const GalleryPage = lazy(() => import('@/pages/GalleryPage').then(m => ({ default: m.GalleryPage })));
const BooksPage = lazy(() => import('@/pages/BooksPage').then(m => ({ default: m.BooksPage })));
const BookReaderPage = lazy(() => import('@/pages/BookReaderPage').then(m => ({ default: m.BookReaderPage })));
const AboutPage = lazy(() => import('@/pages/AboutPage').then(m => ({ default: m.AboutPage })));
const AdminLoginPage = lazy(() => import('@/pages/admin/AdminLoginPage').then(m => ({ default: m.AdminLoginPage })));
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })));
const ArticleEditorPage = lazy(() => import('@/pages/admin/ArticleEditorPage').then(m => ({ default: m.ArticleEditorPage })));
const AdminGalleryPage = lazy(() => import('@/pages/admin/AdminGalleryPage').then(m => ({ default: m.AdminGalleryPage })));
const AdminBooksPage = lazy(() => import('@/pages/admin/AdminBooksPage').then(m => ({ default: m.AdminBooksPage })));
const AdminAnalyticsPage = lazy(() => import('@/pages/admin/AdminAnalyticsPage').then(m => ({ default: m.AdminAnalyticsPage })));
const AdminErrorsPage = lazy(() => import('@/pages/admin/AdminErrorsPage').then(m => ({ default: m.AdminErrorsPage })));
const AdminStoragePage = lazy(() => import('@/pages/admin/AdminStoragePage').then(m => ({ default: m.AdminStoragePage })));

import { RootLayout } from '@/components/RootLayout';
const ProtectedRoute = lazy(() => import('@/components/ProtectedRoute').then(m => ({ default: m.ProtectedRoute })));
const AdminLayout = lazy(() => import('@/components/admin/AdminLayout').then(m => ({ default: m.AdminLayout })));
import { initWebVitals } from '@/lib/web-vitals';
import { registerPWA } from '@/lib/pwa-register';

const OfflineBooksPage = lazy(() => import('@/pages/OfflineBooksPage').then(m => ({ default: m.OfflineBooksPage })));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));
const PrivacyPage = lazy(() => import('@/pages/PrivacyPage').then(m => ({ default: m.PrivacyPage })));
const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      // Public routes
      {
        path: "/",
        element: <HomePage />,
      },
      {
        path: "/blog",
        element: <Suspense fallback={<PageLoader />}><BlogPage /></Suspense>,
      },
      {
        path: "/blog/:slug",
        element: <Suspense fallback={<PageLoader />}><ArticlePage /></Suspense>,
      },
      {
        path: "/gallery",
        element: <Suspense fallback={<PageLoader />}><GalleryPage /></Suspense>,
      },
      {
        path: "/buku",
        element: <Suspense fallback={<PageLoader />}><BooksPage /></Suspense>,
      },
      {
        path: "/buku/offline",
        element: <Suspense fallback={<PageLoader />}><OfflineBooksPage /></Suspense>,
      },
      {
        path: "/buku/:slug",
        element: <Suspense fallback={<PageLoader />}><BookReaderPage /></Suspense>,
      },
      {
        path: "/about",
        element: <Suspense fallback={<PageLoader />}><AboutPage /></Suspense>,
      },
      {
        path: "/privacy",
        element: <Suspense fallback={<PageLoader />}><PrivacyPage /></Suspense>,
      },
      // Admin login route (unprotected)
      {
        path: "/admin/login",
        element: <Suspense fallback={<PageLoader />}><AdminLoginPage /></Suspense>,
      },
      // Protected admin routes
      {
        path: "/admin",
        element: <Suspense fallback={<PageLoader />}><ProtectedRoute /></Suspense>,
        children: [
          {
            element: <Suspense fallback={<PageLoader />}><AdminLayout /></Suspense>,
            children: [
          {
            index: true,
            element: <Suspense fallback={<PageLoader />}><AdminDashboardPage /></Suspense>,
          },
          {
            path: "dashboard",
            element: <Suspense fallback={<PageLoader />}><AdminDashboardPage /></Suspense>,
          },
          {
            path: "new-article",
            element: <Suspense fallback={<PageLoader />}><ArticleEditorPage /></Suspense>,
          },
          {
            path: "edit-article/:slug",
            element: <Suspense fallback={<PageLoader />}><ArticleEditorPage /></Suspense>,
          },
          {
            path: "gallery",
            element: <Suspense fallback={<PageLoader />}><AdminGalleryPage /></Suspense>,
          },
          {
            path: "books",
            element: <Suspense fallback={<PageLoader />}><AdminBooksPage /></Suspense>,
          },
          {
            path: "analytics",
            element: <Suspense fallback={<PageLoader />}><AdminAnalyticsPage /></Suspense>,
          },
          {
            path: "errors",
            element: <Suspense fallback={<PageLoader />}><AdminErrorsPage /></Suspense>,
          },
          {
            path: "storage",
            element: <Suspense fallback={<PageLoader />}><AdminStoragePage /></Suspense>,
          },
            ],
          },
        ],
      },
      {
        path: "*",
        element: <Suspense fallback={<PageLoader />}><NotFoundPage /></Suspense>,
      },
    ]
  }
], {
  future: {
    // v7_startTransition belongs to RouterProvider, not createBrowserRouter.
    v7_relativeSplatPath: true,
  },
});

// Initialize Web Vitals tracking in production
if (!import.meta.env.DEV) {
  initWebVitals().catch(console.error);
}

// Register service worker for PWA / offline support (production only)
if (!import.meta.env.DEV) {
  registerPWA().catch(console.error);
}

// Do not touch this code
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,    // 2 min — data considered fresh for 2 min after fetch
      gcTime: 10 * 60 * 1000,      // 10 min — keep unused cache entries for 2× staleTime (PERF-M1)
      refetchOnWindowFocus: false,  // avoid refetch-on-tab-return for content that rarely changes (PERF-M2)
      retry: 1,
    },
  },
});

// SEO: head manager (per-route title/description/OG/canonical)
const head = createHead();

// Do not touch this code
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <UnheadProvider head={head}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </UnheadProvider>
    </ErrorBoundary>
  </StrictMode>,
)
