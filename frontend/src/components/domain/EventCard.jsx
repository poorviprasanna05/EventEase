import { Link } from 'react-router-dom';
import { Calendar, MapPin, ShieldAlert, Users } from 'lucide-react';
import { formatISTDateTime, resolveAssetUrl } from '../../utils/date';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardFooter } from '../ui/Card';

export function EventCard({ event, footerActions }) {
  const posterSrc = resolveAssetUrl(event.posterUrl);
  const seatsLeft = Math.max(0, (event.capacity || 0) - (event.registeredCount || 0));
  const fillPercent = event.capacity
    ? Math.min(100, Math.round(((event.registeredCount || 0) / event.capacity) * 100))
    : 0;

  return (
    <Card className="flex h-full flex-col overflow-hidden transition-shadow hover:shadow-elevated">
      <div className="relative h-44 w-full bg-gradient-to-br from-[#EC4899] via-[#F472B6] to-[#F8BBD0]">
        {posterSrc ? (
          <img
            src={posterSrc}
            alt={`${event.title} poster`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full flex-col justify-between p-5 text-white">
            <Badge variant="brand" className="w-fit bg-white/20 text-white border-white/30">
              {event.category}
            </Badge>
            <div>
              <p className="text-xs font-medium text-[#FFF1F5]">
                {event.clubId?.name || 'Campus Event'}
              </p>
              <p className="mt-1 line-clamp-2 text-lg font-bold leading-snug">{event.title}</p>
            </div>
          </div>
        )}

        <div className="absolute right-3 top-3 flex gap-1.5">
          <Badge variant={event.status === 'confirmed' ? 'success' : 'danger'}>
            {event.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
          </Badge>
          {event.isCollegeWideExclusive && (
            <Badge variant="warning">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              College-Wide
            </Badge>
          )}
        </div>
      </div>

      <CardContent className="flex-1 space-y-3 p-5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-brand-700 font-medium">
            <span>{event.clubId?.name || 'Club'}</span>
            <span>{event.department}</span>
          </div>
          <Link to={`/events/${event._id}`} className="mt-1 block">
            <h3 className="line-clamp-1 text-base font-semibold text-[#29212B] hover:text-brand-600 transition-colors">
              {event.title}
            </h3>
          </Link>
          <p className="mt-1 line-clamp-2 text-xs text-[#716773] leading-relaxed">
            {event.description}
          </p>
        </div>

        <div className="space-y-1.5 text-xs text-[#716773]">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#EC4899]" aria-hidden="true" />
            <span className="truncate">
              {event.startTimeIST || formatISTDateTime(event.startTime)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#EC4899]" aria-hidden="true" />
            <span className="truncate">
              {event.venueId?.name || 'Venue'} ({event.venueId?.building || 'Campus'})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 shrink-0 text-[#EC4899]" aria-hidden="true" />
            <span>
              {event.registeredCount || 0} / {event.capacity} registered ({seatsLeft} left)
            </span>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#FFF1F5]">
          <div
            className={`h-full rounded-full ${
              fillPercent >= 95 ? 'bg-rose-500' : 'bg-brand-600'
            }`}
            style={{ width: `${fillPercent}%` }}
          />
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2 px-5 py-3">
        <Link to={`/events/${event._id}`}>
          <Button variant="ghost" size="sm">
            Details
          </Button>
        </Link>
        {footerActions}
      </CardFooter>
    </Card>
  );
}
