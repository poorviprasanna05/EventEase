import { Outlet } from 'react-router-dom';
import { TopNav } from './TopNav';

export function AppLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#29212B]">
      <TopNav />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="border-t border-[#F3DCE7] bg-[#FFF1F5]/70 py-5 text-center text-xs text-[#716773]">
        EventEase — Smart College-Wide Event Scheduling, Venue Management &amp; Monitoring System (IST / Asia/Kolkata)
      </footer>
    </div>
  );
}
