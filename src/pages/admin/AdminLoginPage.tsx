import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '@/stores/admin-store';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { api } from '@/lib/api-client';
import { generateCaptcha, verifyCaptcha, type CaptchaChallenge } from '@/lib/captcha';
export function AdminLoginPage() {
  const [password, setPassword] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const login = useAdminStore((state) => state.login);

  useEffect(() => {
    setCaptcha(generateCaptcha());
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!captcha) {
      toast.error('CAPTCHA not loaded. Please refresh.');
      return;
    }

    if (!verifyCaptcha(captchaAnswer, captcha.answer)) {
      toast.error('Incorrect CAPTCHA answer. Try again.');
      setCaptcha(generateCaptcha());
      setCaptchaAnswer('');
      return;
    }

    setIsLoading(true);
    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      toast.success('Login successful!');
      login();
      navigate('/admin/dashboard');
    } catch (error) {
      toast.error('Login failed. Please check your password.');
      setCaptcha(generateCaptcha());
      setCaptchaAnswer('');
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
              <Label className="text-sm font-medium">Security Challenge</Label>
              <div className="bg-gradient-to-r from-brand-accent/10 to-yellow-200/10 p-4 rounded-lg border border-brand-accent/20">
                <p className="text-center text-lg font-semibold text-brand-text">
                  {captcha?.question} = ?
                </p>
              </div>
              <Input
                type="number"
                value={captchaAnswer}
                onChange={(e) => setCaptchaAnswer(e.target.value)}
                placeholder="Enter your answer"
                required
                className="text-center text-lg"
              />
            </div>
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
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Logging in...' : 'Login'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}