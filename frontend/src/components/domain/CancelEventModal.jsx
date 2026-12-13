import { useState } from 'react';
import { getApiErrorMessage } from '../../api/axios';
import { eventsApi } from '../../api/endpoints';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Textarea } from '../ui/Textarea';

export function CancelEventModal({ open, onClose, event, onSuccess }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please enter a cancellation reason (at least 3 characters).');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await eventsApi.cancel(event._id, reason.trim());
      setReason('');
      onSuccess();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not cancel event.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Cancel Event — ${event?.title || ''}`}
      description="Cancelling releases the venue slot immediately and notifies all registered students."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        <Textarea
          label="Cancellation Reason"
          rows={3}
          placeholder="e.g. Speaker unavailable or rescheduled..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Keep Event
          </Button>
          <Button type="submit" variant="danger" isLoading={submitting}>
            Confirm Cancellation
          </Button>
        </div>
      </form>
    </Modal>
  );
}
