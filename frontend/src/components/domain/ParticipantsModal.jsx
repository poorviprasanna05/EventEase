import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { registrationsApi } from '../../api/endpoints';
import { formatISTDateTime } from '../../utils/date';
import { Alert } from '../ui/Alert';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { LoadingState } from '../ui/LoadingState';
import { Modal } from '../ui/Modal';

export function ParticipantsModal({ open, onClose, event }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [participants, setParticipants] = useState([]);
  const [eventMeta, setEventMeta] = useState(null);

  useEffect(() => {
    if (!open || !event?._id) return;
    let active = true;
    setLoading(true);
    setError('');
    registrationsApi
      .listEventParticipants(event._id)
      .then((res) => {
        if (!active) return;
        setEventMeta(res.data?.event || null);
        setParticipants(res.data?.participants || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to load participant list.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, event]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Registered Participants — ${event?.title || 'Event'}`}
      description={
        eventMeta
          ? `${eventMeta.registeredCount} / ${eventMeta.capacity} seats filled`
          : undefined
      }
    >
      {loading ? (
        <LoadingState message="Loading registered students..." />
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : participants.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No participants yet"
          description="Students who register for this event will appear here."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#F3DCE7]">
          <table className="min-w-full divide-y divide-[#F3DCE7] text-sm">
            <thead className="bg-[#FFF1F5] text-left text-xs font-semibold uppercase text-[#29212B]">
              <tr>
                <th className="px-3 py-2.5">Student Name</th>
                <th className="px-3 py-2.5">USN</th>
                <th className="px-3 py-2.5">Department</th>
                <th className="px-3 py-2.5">Registered At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3DCE7]/70 bg-white">
              {participants.map((row) => (
                <tr key={row._id} className="hover:bg-[#FFF1F5]/40 transition-colors">
                  <td className="px-3 py-2.5 font-medium text-[#29212B]">
                    {row.studentId?.name || 'Student'}
                    <p className="text-xs font-normal text-[#716773]">{row.studentId?.email}</p>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant="brand">{row.studentId?.usn || '—'}</Badge>
                  </td>
                  <td className="px-3 py-2.5 text-[#716773]">{row.studentId?.department || '—'}</td>
                  <td className="px-3 py-2.5 text-xs text-[#716773]">
                    {formatISTDateTime(row.registeredAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
