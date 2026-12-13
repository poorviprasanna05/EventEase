import { useState } from 'react';
import { Check, PowerOff, X } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { adminApi } from '../../api/endpoints';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';

const STATUS_BADGE = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  deactivated: 'neutral',
};

export function AdminClubsTab({ clubs, statusFilter, onStatusFilterChange, onReload, onNotify }) {
  const [rejectingClub, setRejectingClub] = useState(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  const handleStatusUpdate = async (clubId, status, rejectionReason) => {
    setBusyId(clubId);
    try {
      await adminApi.updateClubStatus(clubId, {
        status,
        ...(rejectionReason ? { rejectionReason } : {}),
      });
      onNotify('success', `Club status updated to ${status}.`);
      setRejectingClub(null);
      setReason('');
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Failed to update club status.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Review club registrations, approve coordinators, or deactivate inactive clubs.
        </p>
        <div className="w-48">
          <Select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'pending', label: 'Pending Approval' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'deactivated', label: 'Deactivated' },
            ]}
          />
        </div>
      </div>

      {clubs.length === 0 ? (
        <EmptyState title="No clubs found" description="No clubs match the selected status filter." />
      ) : (
        <div className="space-y-3">
          {clubs.map((club) => (
            <Card key={club._id}>
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={STATUS_BADGE[club.status] || 'neutral'}>{club.status}</Badge>
                    <Badge variant="brand">{club.department}</Badge>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{club.name}</h3>
                  <p className="text-xs text-slate-600">{club.description}</p>
                  <p className="text-xs text-slate-500">
                    Coordinator: {club.adminUserId?.name} ({club.adminUserId?.email}) • Faculty:{' '}
                    {club.facultyCoordinatorName}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {club.status !== 'approved' && (
                    <Button
                      size="sm"
                      isLoading={busyId === club._id}
                      onClick={() => handleStatusUpdate(club._id, 'approved')}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Approve
                    </Button>
                  )}
                  {club.status === 'pending' && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setRejectingClub(club);
                        setReason('');
                      }}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </Button>
                  )}
                  {club.status === 'approved' && (
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={busyId === club._id}
                      onClick={() => handleStatusUpdate(club._id, 'deactivated')}
                    >
                      <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
                      Deactivate
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(rejectingClub)}
        onClose={() => setRejectingClub(null)}
        title={`Reject Club — ${rejectingClub?.name || ''}`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <Textarea
            label="Rejection Reason"
            rows={3}
            placeholder="Explain why the registration was rejected..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectingClub(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={reason.trim().length < 3}
              isLoading={busyId === rejectingClub?._id}
              onClick={() => handleStatusUpdate(rejectingClub._id, 'rejected', reason.trim())}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
