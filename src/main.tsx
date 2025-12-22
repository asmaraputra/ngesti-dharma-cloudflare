import '@/lib/errorReporter';
import { enableMapSet } from "immer";
enableMapSet();

if (import.meta.env.DEV) {
  import('react-grab').catch(() => {});
}
import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  RouterProvider,
} from "react-router-dom";
import { ThemeProvider } from 'next-themes';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { RouteErrorBoundary } from '@/components/RouteErrorBoundary';
import { PageLoader } from '@/components/PageLoader';
import '@/index.css'

// Lazy load page components
const HomePage = lazy(() => import('@/pages/HomePage').then(m => ({ default: m.HomePage })));
const BlogPage = lazy(() => import('@/pages/BlogPage').then(m => ({ default: m.BlogPage })));
const ArticlePage = lazy(() => import('@/pages/ArticlePage').then(m => ({ default: m.ArticlePage })));
const GalleryPage = lazy(() => import('@/pages/GalleryPage').then(m => ({ default: m.GalleryPage })));
const AboutPage = lazy(() => import('@/pages/AboutPage').then(m => ({ default: m.AboutPage })));
const AdminLoginPage = lazy(() => import('@/pages/admin/AdminLoginPage').then(m => ({ default: m.AdminLoginPage })));
const AdminDashboardPage = lazy(() => import('@/pages/admin/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })));
const ArticleEditorPage = lazy(() => import('@/pages/admin/ArticleEditorPage').then(m => ({ default: m.ArticleEditorPage })));
const AdminGalleryPage = lazy(() => import('@/pages/admin/AdminGalleryPage').then(m => ({ default: m.AdminGalleryPage })));

import { RootLayout } from '@/components/RootLayout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { initWebVitals } from '@/lib/web-vitals';
const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      // Public routes
      {
        path: "/",
        element: <Suspense fallback={<PageLoader />}><HomePage /></Suspense>,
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
        path: "/about",
        element: <Suspense fallback={<PageLoader />}><AboutPage /></Suspense>,
      },
      // Admin login route (unprotected)
      {
        path: "/admin/login",
        element: <Suspense fallback={<PageLoader />}><AdminLoginPage /></Suspense>,
      },
      // Protected admin routes
      {
        path: "/admin",
        element: <ProtectedRoute />,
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
        ],
      },
    ]
  }
], {
  future: {
    v7_startTransition: true,
  },
});
// Initialize Web Vitals tracking in production
if (!import.meta.env.DEV) {
  initWebVitals().catch(console.error);
}

// Do not touch this code
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme" enableColorScheme={false}>
        <RouterProvider router={router} />
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
)