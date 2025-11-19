import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '@/stores/admin-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';

declare global {
  interface Window {
    turnstile?: {
      render: (selector: string, options: Record<string, unknown>) => void;
      reset: (selector: string) => void;
      remove: (selector: string) => void;
    };
  }
}

export function AdminLoginPage() {
  const [password, setPassword] = useState('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const login = useAdminStore((state) => state.login);
  const turnstileContainerId = 'turnstile-container';
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const isRenderedRef = useRef(false);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!siteKey || isRenderedRef.current) return;

    const container = document.getElementById(turnstileContainerId);
    if (!container) return;

    isRenderedRef.current = true;

    const renderTurnstile = () => {
      if (!window.turnstile) return;
      
      try {
        const widgetId = window.turnstile.render(`#${turnstileContainerId}`, {
          sitekey: siteKey,
          callback: (token: string) => {
            setTurnstileToken(token);
          },
          'error-callback': () => {
            toast.error('CAPTCHA verification failed. Please try again.');
            setTurnstileToken(null);
          },
          'expired-callback': () => {
            toast.warning('CAPTCHA expired. Please verify again.');
            setTurnstileToken(null);
          },
        });
        widgetIdRef.current = widgetId;
      } catch (error) {
        console.error('Error rendering Turnstile:', error);
        isRenderedRef.current = false;
      }
    };

    // Inject Turnstile script if not already loaded
    if (!window.turnstile) {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
      script.async = true;
      script.defer = true;
      script.onload = renderTurnstile;
      document.head.appendChild(script);
    } else {
      renderTurnstile();
    }

    return () => {
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch (error) {
          console.error('Error removing Turnstile:', error);
        }
      }
      widgetIdRef.current = null;
    };
  }, [siteKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!turnstileToken) {
      toast.error('Please complete the CAPTCHA verification.');
      return;
    }

    setIsLoading(true);
    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password, turnstileToken }),
      });
      toast.success('Login successful!');
      login();
      navigate('/admin/dashboard');
    } catch (error) {
      toast.error('Login failed. Please check your password and try again.');
      setTurnstileToken(null);
      if (window.turnstile) {
        window.turnstile.reset(`#${turnstileContainerId}`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-100">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-display">Admin Login</CardTitle>
          <CardDescription>Please complete the verification to continue.</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
              />
            </div>
            <div className="flex justify-center">
              {!siteKey ? (
                <div className="text-center p-4 bg-red-50 border border-red-200 rounded text-red-700">
                  <p className="font-semibold">CAPTCHA Configuration Error</p>
                  <p className="text-sm">Site key not found. Check .env.local file.</p>
                </div>
              ) : (
                <div id={turnstileContainerId} />
              )}
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={isLoading || !turnstileToken}>
              {isLoading ? 'Logging in...' : 'Login'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}