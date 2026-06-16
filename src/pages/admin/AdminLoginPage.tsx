import { useState, useRef, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '@/stores/admin-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';
import type { ReCAPTCHA } from 'react-google-recaptcha';

// PERF-H3: react-google-recaptcha ships a ~70KB script. Keep it out of the
// login chunk's critical path — load it lazily and only mount once the user
// has signalled intent by focusing/editing the password field.
const ReCAPTCHAComponent = lazy(() => import('react-google-recaptcha'));

export function AdminLoginPage() {
  const [password, setPassword] = useState('');
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Activated on password focus/edit (covers autofill) so reCAPTCHA loads only
  // after the user begins interacting with the form, not on page load.
  const [formActive, setFormActive] = useState(false);
  const navigate = useNavigate();
  const login = useAdminStore((state) => state.login);
  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  const recaptchaRef = useRef<ReCAPTCHA>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!recaptchaToken) {
      toast.error('Please complete the CAPTCHA verification.');
      return;
    }

    setIsLoading(true);
    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password, recaptchaToken }),
      });
      toast.success('Login successful!');
      login();
      navigate('/admin/dashboard');
    } catch (error) {
      toast.error('Login failed. Please check your password and try again.');
      setRecaptchaToken(null);
      recaptchaRef.current?.reset();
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
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onFocus={() => setFormActive(true)}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFormActive(true);
                }}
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
              ) : formActive ? (
                <Suspense
                  fallback={
                    <div
                      className="flex items-center justify-center"
                      style={{ height: '78px' }}
                      aria-label="Memuat reCAPTCHA"
                    />
                  }
                >
                  <ReCAPTCHAComponent
                    ref={recaptchaRef}
                    sitekey={siteKey}
                    onChange={(token) => setRecaptchaToken(token)}
                  />
                </Suspense>
              ) : null}
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={isLoading || !recaptchaToken}>
              {isLoading ? 'Logging in…' : 'Login'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
