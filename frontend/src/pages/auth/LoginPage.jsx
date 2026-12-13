import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { getDefaultRouteForRole } from '../../constants/roles';
import { useAuth } from '../../context/AuthContext';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const data = await login(values);
      const fromPath = location.state?.from?.pathname;
      const target = fromPath || getDefaultRouteForRole(data.user.role);
      navigate(target, { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Unable to sign in. Please check your credentials.'));
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle>Sign in to EventEase</CardTitle>
          <CardDescription>
            Use your Student, approved Club Coordinator, Management, or Admin credentials.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {serverError && (
            <Alert variant="error" title="Sign-in failed" className="mb-5">
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email Address"
              type="email"
              placeholder="name@college.edu"
              icon={Mail}
              error={errors.email?.message}
              {...register('email')}
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your EventEase password"
                icon={Lock}
                error={errors.password?.message}
                {...register('password')}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-[34px] text-[#716773] hover:text-brand-600 transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Sign In
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex flex-col gap-2 text-center text-xs text-[#716773]">
          <p>
            New student?{' '}
            <Link to="/register/student" className="font-semibold text-brand-600 hover:underline">
              Verify your USN &amp; create account
            </Link>
          </p>
          <p>
            Representing a college club?{' '}
            <Link to="/register/club" className="font-semibold text-brand-600 hover:underline">
              Register your club for approval
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
