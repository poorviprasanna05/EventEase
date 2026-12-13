import { Inbox } from 'lucide-react';

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#F8BBD0] bg-[#FFF1F5]/50 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#F8BBD0] bg-white text-brand-600 shadow-card">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#29212B]">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-[#716773]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
