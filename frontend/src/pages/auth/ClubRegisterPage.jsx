import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, CheckCircle2, Lock, Mail, User } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { authApi } from '../../api/endpoints';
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
import { Textarea } from '../../components/ui/Textarea';

const clubRegisterSchema = z.object({
  coordinatorName: z.string().trim().min(2, 'Coordinator name is required'),
  email: z.string().trim().email('Valid coordinator email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[a-z]/, 'Include at least one lowercase letter')
    .regex(/[0-9]/, 'Include at least one number')
    .regex(/[^A-Za-z0-9]/, 'Include at least one special character'),
  clubName: z.string().trim().min(2, 'Club name is required'),
  department: z.string().trim().min(2, 'Department is required'),
  description: z.string().trim().min(10, 'Description must be at least 10 characters'),
  facultyCoordinatorName: z.string().trim().min(2, 'Faculty coordinator name is required'),
  facultyCoordinatorEmail: z.string().trim().email('Valid faculty coordinator email is required'),
});

export function ClubRegisterPage() {
  const [serverError, setServerError] = useState('');
  const [submittedClub, setSubmittedClub] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(clubRegisterSchema),
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await authApi.registerClub(values);
      setSubmittedClub(res.data?.club || { name: values.clubName });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Could not submit club registration.'));
    }
  };

  if (submittedClub) {
    return (
      <div className="mx-auto max-w-lg py-8">
        <Card className="shadow-elevated">
          <CardContent className="py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-semibold text-[#29212B]">
              Club Registration Submitted
            </h2>
            <p className="mt-2 text-sm text-[#716773]">
              <strong>{submittedClub.name}</strong> is now pending approval from the Main Admin.
              You will be able to log in and create events as soon as your club is approved.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to="/login">
                <Button variant="primary">Go to Login</Button>
              </Link>
              <Link to="/">
                <Button variant="outline">Back to Home</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl py-6">
      <Card className="shadow-elevated">
        <CardHeader>
          <CardTitle>Register a College Club</CardTitle>
          <CardDescription>
            Submit your club and faculty coordinator details. Main Admin approval is required before
            logging in.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {serverError && (
            <Alert variant="error" title="Registration Error" className="mb-5">
              {serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Club Name"
                placeholder="e.g. AI & Robotics Society"
                icon={Building2}
                error={errors.clubName?.message}
                {...register('clubName')}
              />
              <Input
                label="Department"
                placeholder="e.g. CSE"
                error={errors.department?.message}
                {...register('department')}
              />
            </div>

            <Textarea
              label="Club Description"
              placeholder="Describe your club's mission, activities, and focus areas..."
              rows={3}
              error={errors.description?.message}
              {...register('description')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Faculty Coordinator Name"
                placeholder="Dr. Meera Iyer"
                icon={User}
                error={errors.facultyCoordinatorName?.message}
                {...register('facultyCoordinatorName')}
              />
              <Input
                label="Faculty Coordinator Email"
                type="email"
                placeholder="faculty@college.edu"
                icon={Mail}
                error={errors.facultyCoordinatorEmail?.message}
                {...register('facultyCoordinatorEmail')}
              />
            </div>

            <div className="border-t border-[#F3DCE7] pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#716773]">
                Club Coordinator Login Credentials
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Coordinator Name"
                  placeholder="Your full name"
                  icon={User}
                  error={errors.coordinatorName?.message}
                  {...register('coordinatorName')}
                />
                <Input
                  label="Coordinator Email"
                  type="email"
                  placeholder="coordinator@college.edu"
                  icon={Mail}
                  error={errors.email?.message}
                  {...register('email')}
                />
              </div>
              <div className="mt-4">
                <Input
                  label="Password"
                  type="password"
                  placeholder="Minimum 8 chars, upper, lower, number & symbol"
                  icon={Lock}
                  error={errors.password?.message}
                  {...register('password')}
                />
              </div>
            </div>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Submit Club for Approval
            </Button>
          </form>
        </CardContent>

        <CardFooter className="text-center text-xs text-[#716773]">
          Already approved?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Sign in here
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
