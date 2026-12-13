import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, BadgeCheck, CheckCircle2, Lock, Mail, UserPlus } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { authApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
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

const usnSchema = z.object({
  usn: z.string().trim().min(4, 'Enter your college USN (at least 4 characters)').max(25),
});

const studentAccountSchema = z
  .object({
    email: z.string().trim().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[a-z]/, 'Include at least one lowercase letter')
      .regex(/[0-9]/, 'Include at least one number')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function StudentRegisterPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [verifiedStudent, setVerifiedStudent] = useState(null);
  const [serverError, setServerError] = useState('');

  const usnForm = useForm({
    resolver: zodResolver(usnSchema),
    defaultValues: { usn: '' },
  });

  const accountForm = useForm({
    resolver: zodResolver(studentAccountSchema),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  const handleVerifyUsn = async (values) => {
    setServerError('');
    try {
      const res = await authApi.verifyUsn(values.usn);
      setVerifiedStudent(res.data);
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Unable to verify USN.'));
    }
  };

  const handleCreateAccount = async (values) => {
    if (!verifiedStudent) return;
    setServerError('');
    try {
      const res = await authApi.registerStudent({
        usn: verifiedStudent.usn,
        email: values.email,
        password: values.password,
      });
      setSession(res.data);
      navigate('/events', { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Failed to create student account.'));
    }
  };

  return (
    <div className="mx-auto max-w-lg py-6">
      <Card className="shadow-elevated">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Student Registration</CardTitle>
            <Badge variant={verifiedStudent ? 'success' : 'brand'}>
              Step {verifiedStudent ? '2 of 2' : '1 of 2'}
            </Badge>
          </div>
          <CardDescription>
            Verify your authorized USN first, then create a dedicated EventEase password (never use
            your college portal password).
          </CardDescription>
        </CardHeader>

        <CardContent>
          {serverError && (
            <Alert variant="error" title="Verification / Registration Error" className="mb-5">
              {serverError}
            </Alert>
          )}

          {!verifiedStudent ? (
            <form onSubmit={usnForm.handleSubmit(handleVerifyUsn)} className="space-y-4" noValidate>
              <Input
                label="University Seat Number (USN)"
                placeholder="e.g. 1MS23CS001"
                icon={BadgeCheck}
                error={usnForm.formState.errors.usn?.message}
                helperText="Only USNs pre-authorized by Main Admin can create a student account."
                {...usnForm.register('usn')}
              />
              <Button
                type="submit"
                className="w-full"
                isLoading={usnForm.formState.isSubmitting}
              >
                Verify USN
              </Button>
            </form>
          ) : (
            <div className="space-y-5">
              <Alert variant="success" title="USN Verified">
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span>
                    <strong>Name:</strong> {verifiedStudent.fullName}
                  </span>
                  <span>
                    <strong>USN:</strong> {verifiedStudent.usn}
                  </span>
                  <span>
                    <strong>Dept:</strong> {verifiedStudent.department} (Sem {verifiedStudent.semester})
                  </span>
                </div>
              </Alert>

              <form
                onSubmit={accountForm.handleSubmit(handleCreateAccount)}
                className="space-y-4"
                noValidate
              >
                <Input
                  label="Email Address"
                  type="email"
                  placeholder="student@college.edu"
                  icon={Mail}
                  error={accountForm.formState.errors.email?.message}
                  {...accountForm.register('email')}
                />
                <Input
                  label="EventEase Password"
                  type="password"
                  placeholder="Minimum 8 chars, upper, lower, number & symbol"
                  icon={Lock}
                  error={accountForm.formState.errors.password?.message}
                  {...accountForm.register('password')}
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  placeholder="Re-enter your EventEase password"
                  icon={CheckCircle2}
                  error={accountForm.formState.errors.confirmPassword?.message}
                  {...accountForm.register('confirmPassword')}
                />

                <div className="flex items-center gap-3 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setVerifiedStudent(null);
                      setServerError('');
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Change USN
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1"
                    isLoading={accountForm.formState.isSubmitting}
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Create Student Account
                  </Button>
                </div>
              </form>
            </div>
          )}
        </CardContent>

        <CardFooter className="text-center text-xs text-[#716773]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Sign in here
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
