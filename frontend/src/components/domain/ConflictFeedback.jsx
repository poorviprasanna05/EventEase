import { AlertTriangle, CalendarClock, Info, Sparkles } from 'lucide-react';
import { Button } from '../ui/Button';

export function ConflictFeedback({
  reason,
  conflictingEvent,
  conflictingEvents,
  suggestedSlot,
  noSlotMessage,
  onApplySuggestedSlot,
}) {
  if (!reason) return null;

  const eventsToDisplay =
    Array.isArray(conflictingEvents) && conflictingEvents.length > 0
      ? conflictingEvents
      : conflictingEvent
        ? [conflictingEvent]
        : [];

  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div className="flex-1 space-y-2">
          <p className="font-semibold">Scheduling Conflict Detected</p>
          <p className="text-xs leading-relaxed text-amber-900">{reason}</p>

          {eventsToDisplay.length > 0 && (
            <div className="space-y-1.5">
              {eventsToDisplay.map((ev, idx) => (
                <div
                  key={ev.id || idx}
                  className="rounded-lg border border-[#F3DCE7] bg-white/90 px-3 py-2 text-xs text-[#716773]"
                >
                  <p className="font-semibold text-[#29212B]">
                    Conflicting Event: {ev.title}
                    {ev.venue ? ` (${ev.venue})` : ''}
                  </p>
                  <p className="mt-0.5">
                    {ev.startTimeIST} – {ev.endTimeIST}
                  </p>
                </div>
              ))}
            </div>
          )}

          {suggestedSlot ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>
                  <strong>Earliest Available:</strong> {suggestedSlot.startTimeIST} –{' '}
                  {suggestedSlot.endTimeIST}
                </span>
              </div>
              {onApplySuggestedSlot && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => onApplySuggestedSlot(suggestedSlot)}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Apply Suggested Slot
                </Button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              <Info className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>
                {noSlotMessage ||
                  'No suitable time slot is currently available. Please try another date or time.'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
