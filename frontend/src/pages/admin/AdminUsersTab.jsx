import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { adminApi } from '../../api/endpoints';
import { ROLE_LABELS, ROLES } from '../../constants/roles';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';

const mgmtSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Valid email required'),
  password: z
    .string()
    .min(8, 'Minimum 8 characters')
    .regex(/[A-Z]/, 'Include uppercase')
    .regex(/[a-z]/, 'Include lowercase')
    .regex(/[0-9]/, 'Include number')
    .regex(/[^A-Za-z0-9]/, 'Include special char'),
  role: z.enum(['principal', 'dean', 'hod', 'dhod']),
  department: z.string().trim().optional(),
});

export function AdminUsersTab({ users, roleFilter, onRoleFilterChange, onReload, onNotify }) {
  const [modalOpen, setModalOpen] = useState(false);

  const form = useForm({
    resolver: zodResolver(mgmtSchema),
    defaultValues: { name: '', email: '', password: '', role: 'hod', department: '' },
  });

  const handleCreateMgmt = async (values) => {
    try {
      await adminApi.createManagementUser({
        name: values.name,
        email: values.email,
        password: values.password,
        role: values.role,
        ...(values.department ? { department: values.department } : {}),
      });
      onNotify('success', `Created ${ROLE_LABELS[values.role]} account for ${values.name}.`);
      form.reset();
      setModalOpen(false);
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Could not create management account.'));
    }
  };

  const handleToggleActive = async (targetUser) => {
    try {
      await adminApi.updateUserStatus(targetUser._id, !targetUser.isActive);
      onNotify(
        'success',
        `${targetUser.name} is now ${!targetUser.isActive ? 'active' : 'deactivated'}.`
      );
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Failed to update user status.'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-56">
          <Select
            value={roleFilter}
            onChange={(e) => onRoleFilterChange(e.target.value)}
            options={[
              { value: '', label: 'All Roles' },
              { value: 'student', label: 'Students' },
              { value: 'club_admin', label: 'Club Coordinators' },
              { value: 'principal', label: 'Principal' },
              { value: 'dean', label: 'Dean' },
              { value: 'hod', label: 'HOD' },
              { value: 'dhod', label: 'DHOD' },
              { value: 'main_admin', label: 'Main Admin' },
            ]}
          />
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Provision Management User
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name &amp; Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department / USN</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="brand">{ROLE_LABELS[u.role] || u.role}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {u.usn || u.department || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.isActive ? 'success' : 'danger'}>
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== ROLES.MAIN_ADMIN && (
                      <Button variant="outline" size="sm" onClick={() => handleToggleActive(u)}>
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Provision Management Account"
        description="Create read-only monitoring credentials for Principal, Dean, HOD, or DHOD."
        maxWidth="max-w-md"
      >
        <form onSubmit={form.handleSubmit(handleCreateMgmt)} className="space-y-4">
          <Input
            label="Full Name"
            placeholder="Dr. Anand Kumar"
            error={form.formState.errors.name?.message}
            {...form.register('name')}
          />
          <Input
            label="Email"
            type="email"
            placeholder="hod.cse@college.edu"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
          <div className="grid gap-4 grid-cols-2">
            <Select
              label="Management Role"
              options={[
                { value: 'principal', label: 'Principal' },
                { value: 'dean', label: 'Dean' },
                { value: 'hod', label: 'HOD' },
                { value: 'dhod', label: 'DHOD' },
              ]}
              error={form.formState.errors.role?.message}
              {...form.register('role')}
            />
            <Input
              label="Department (Optional)"
              placeholder="CSE"
              {...form.register('department')}
            />
          </div>
          <Input
            label="Initial Password"
            type="password"
            placeholder="Strong password (8+ chars)"
            error={form.formState.errors.password?.message}
            {...form.register('password')}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={form.formState.isSubmitting}>
              Create Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
