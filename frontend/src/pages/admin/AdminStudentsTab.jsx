import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2, Upload } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { adminApi } from '../../api/endpoints';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Textarea';

const singleStudentSchema = z.object({
  usn: z.string().trim().min(4, 'USN is required'),
  fullName: z.string().trim().min(2, 'Full name is required'),
  department: z.string().trim().min(2, 'Department is required'),
  semester: z.coerce.number().int().min(1).max(8),
  collegeEmail: z.string().trim().email().or(z.literal('')),
});

export function AdminStudentsTab({ records, search, onSearchChange, onReload, onNotify }) {
  const [singleOpen, setSingleOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const singleForm = useForm({
    resolver: zodResolver(singleStudentSchema),
    defaultValues: { usn: '', fullName: '', department: 'CSE', semester: 5, collegeEmail: '' },
  });

  const handleAddSingle = async (values) => {
    try {
      await adminApi.createStudentRecord({
        usn: values.usn,
        fullName: values.fullName,
        department: values.department,
        semester: values.semester,
        ...(values.collegeEmail ? { collegeEmail: values.collegeEmail } : {}),
      });
      onNotify('success', `USN ${values.usn.toUpperCase()} added to authorized directory.`);
      singleForm.reset();
      setSingleOpen(false);
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Failed to add student USN record.'));
    }
  };

  const handleBulkImport = async () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      onNotify('error', 'Enter at least one CSV line: USN, Full Name, Department, Semester');
      return;
    }

    const parsed = [];
    for (const line of lines) {
      const [usn, fullName, department, semesterStr] = line.split(',').map((s) => s?.trim());
      if (!usn || !fullName || !department || !semesterStr) {
        onNotify('error', `Invalid line format: "${line}". Expected: USN, Full Name, Dept, Sem`);
        return;
      }
      parsed.push({ usn, fullName, department, semester: Number(semesterStr) });
    }

    setBulkSubmitting(true);
    try {
      const res = await adminApi.bulkCreateStudentRecords(parsed);
      onNotify(
        'success',
        `Imported ${res.data.insertedCount} student USN(s) (${res.data.skippedCount} skipped).`
      );
      setBulkText('');
      setBulkOpen(false);
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Bulk USN import failed.'));
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleToggleEligibility = async (rec) => {
    try {
      await adminApi.updateStudentRecord(rec._id, { isEligible: !rec.isEligible });
      onNotify('success', `${rec.usn} marked ${!rec.isEligible ? 'eligible' : 'ineligible'}.`);
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Could not update eligibility.'));
    }
  };

  const handleDelete = async (rec) => {
    try {
      await adminApi.deleteStudentRecord(rec._id);
      onNotify('success', `Deleted USN record ${rec.usn}.`);
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Could not delete student record.'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-72">
          <Input
            placeholder="Search by USN or student name..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            Bulk Import USNs
          </Button>
          <Button size="sm" onClick={() => setSingleOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add USN
          </Button>
        </div>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="No student USN records"
          description="Add authorized USNs so students can verify and register for EventEase."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">USN</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Sem</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => (
                  <tr key={rec._id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{rec.usn}</td>
                    <td className="px-4 py-3 text-slate-700">{rec.fullName}</td>
                    <td className="px-4 py-3 text-slate-600">{rec.department}</td>
                    <td className="px-4 py-3 text-slate-600">{rec.semester}</td>
                    <td className="px-4 py-3 space-x-1.5">
                      <Badge variant={rec.isEligible ? 'success' : 'danger'}>
                        {rec.isEligible ? 'Eligible' : 'Ineligible'}
                      </Badge>
                      <Badge variant={rec.isRegistered ? 'brand' : 'neutral'}>
                        {rec.isRegistered ? 'Claimed' : 'Unclaimed'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleEligibility(rec)}
                      >
                        {rec.isEligible ? 'Disable' : 'Enable'}
                      </Button>
                      {!rec.isRegistered && (
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(rec)}>
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={singleOpen} onClose={() => setSingleOpen(false)} title="Add Authorized Student USN" maxWidth="max-w-md">
        <form onSubmit={singleForm.handleSubmit(handleAddSingle)} className="space-y-4">
          <Input
            label="USN"
            placeholder="1MS23CS001"
            error={singleForm.formState.errors.usn?.message}
            {...singleForm.register('usn')}
          />
          <Input
            label="Full Name"
            placeholder="Aarav Sharma"
            error={singleForm.formState.errors.fullName?.message}
            {...singleForm.register('fullName')}
          />
          <div className="grid gap-4 grid-cols-2">
            <Input
              label="Department"
              error={singleForm.formState.errors.department?.message}
              {...singleForm.register('department')}
            />
            <Input
              label="Semester (1–8)"
              type="number"
              min={1}
              max={8}
              error={singleForm.formState.errors.semester?.message}
              {...singleForm.register('semester')}
            />
          </div>
          <Input
            label="College Email (Optional)"
            type="email"
            error={singleForm.formState.errors.collegeEmail?.message}
            {...singleForm.register('collegeEmail')}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSingleOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={singleForm.formState.isSubmitting}>
              Save USN
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk Import Student USNs"
        description="Paste one student per line: USN, Full Name, Department, Semester"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <Textarea
            label="CSV Rows"
            rows={6}
            placeholder={'1MS23CS001, Aarav Sharma, CSE, 5\n1MS23EC012, Priya Nair, ECE, 3'}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={bulkSubmitting} onClick={handleBulkImport}>
              Import Records
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
