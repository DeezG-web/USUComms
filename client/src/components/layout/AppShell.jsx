import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  Settings,
  Shuffle,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useDirectMessages } from '../../contexts/DirectMessagesContext';
import { usePeer } from '../../contexts/PeerContext';
import { useSocket } from '../../contexts/SocketContext';
import NotificationBanner from '../common/NotificationBanner';
import StatusPill from '../common/StatusPill';
import UserAvatar from '../common/UserAvatar';

const PAGE_TITLES = {
  '/dashboard': 'Beranda',
  '/matching': 'Random Match',
  '/messages': 'Pesan',
  '/friends': 'Teman',
  '/profile': 'Profil Saya',
  '/settings': 'Pengaturan',
};

export default function AppShell() {
  const { user, logout } = useAuth();
  const { isSocketConnected } = useSocket();
  const { peerStatus, myPeerId, retryPeerConnection } = usePeer();
  const { counts, totalUnread } = useDirectMessages();
  const [mobileOpen, setMobileOpen] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle = PAGE_TITLES[location.pathname] || 'USUComm';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const mainLinks = [
    { to: '/dashboard', label: 'Beranda', icon: Home },
    { to: '/matching', label: 'Random Match', icon: Shuffle },
    { to: '/messages', label: 'Pesan', icon: MessageSquare, badge: totalUnread },
    { to: '/friends', label: 'Teman', icon: Users, badge: counts.incoming_requests },
  ];

  const personalLinks = [
    { to: '/profile', label: 'Profil Saya', icon: User },
    { to: '/settings', label: 'Pengaturan', icon: Settings },
  ];

  const peerPillVariant =
    peerStatus === 'online'
      ? 'online'
      : peerStatus === 'connecting'
        ? 'connecting'
        : 'offline';
  const peerPillLabel =
    peerStatus === 'online'
      ? `P2P · ${myPeerId}`
      : peerStatus === 'duplicate'
        ? 'NIM Aktif di Tab Lain'
        : peerStatus === 'connecting'
          ? 'Menghubungkan P2P...'
          : 'P2P Offline';

  return (
    <div className="min-h-screen bg-ivory text-heading">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-heading/25 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-border-soft bg-white px-4 py-6 shadow-[12px_0_35px_rgba(38,61,53,0.03)] transition-transform duration-200 md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-1.5">
          <NavLink
            to="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sage text-lg font-extrabold text-white shadow-[0_7px_18px_rgba(82,121,111,0.22)]">
              u
            </span>
            <strong className="text-lg font-extrabold tracking-tight text-heading">
              USU<span className="font-medium text-sage">Comm</span>
            </strong>
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-body hover:bg-sage-soft md:hidden"
            aria-label="Tutup navigasi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-7 space-y-1.5" aria-label="Navigasi utama">
          <p className="px-3 pb-1 text-[10px] font-extrabold tracking-[1.4px] text-[#98a49a]">
            NAVIGASI
          </p>
          {mainLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `relative flex h-11 items-center justify-between rounded-xl px-3 text-xs font-bold transition ${
                    isActive
                      ? 'bg-sage-soft text-sage before:absolute before:-left-4 before:h-6 before:w-1 before:rounded-r before:bg-sage'
                      : 'text-body hover:bg-sage-soft/70 hover:text-sage'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span className="grid min-w-[20px] place-items-center rounded-full bg-sage px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <nav className="mt-6 space-y-1.5" aria-label="Navigasi personal">
          <p className="px-3 pb-1 text-[10px] font-extrabold tracking-[1.4px] text-[#98a49a]">
            PERSONAL
          </p>
          {personalLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `relative flex h-11 items-center gap-3 rounded-xl px-3 text-xs font-bold transition ${
                    isActive
                      ? 'bg-sage-soft text-sage before:absolute before:-left-4 before:h-6 before:w-1 before:rounded-r before:bg-sage'
                      : 'text-body hover:bg-sage-soft/70 hover:text-sage'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Status Koneksi Global (Persisten Lintas Halaman) */}
        <div className="mt-6 rounded-xl border border-border-soft bg-ivory/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <StatusPill variant={peerPillVariant} label={peerPillLabel} className="truncate" />
            {peerStatus === 'duplicate' || peerStatus === 'offline' ? (
              <button
                type="button"
                onClick={retryPeerConnection}
                title="Hubungkan ulang PeerJS"
                className="rounded-lg p-1 text-sage hover:bg-sage-soft"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          <p className="mt-1.5 text-[10px] font-medium text-body">
            Socket.io:{' '}
            <strong className={isSocketConnected ? 'text-sage' : 'text-[#984e43]'}>
              {isSocketConnected ? 'Terhubung' : 'Terputus'}
            </strong>
          </p>
        </div>

        {/* User Footer */}
        <div className="mt-auto flex items-center gap-2.5 border-t border-border-soft pt-4">
          <UserAvatar name={user?.name} isOnline={isSocketConnected} showDot size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-extrabold text-heading">{user?.name}</p>
            <p className="truncate text-[10px] font-semibold text-body">{user?.nim}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Keluar"
            aria-label="Keluar"
            className="rounded-lg p-2 text-sage transition hover:bg-sage-soft"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="md:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border-soft bg-white/85 px-4 backdrop-blur-md md:px-9">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka navigasi"
              className="rounded-lg p-1.5 text-heading hover:bg-sage-soft md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-bold text-body">
              USUComm <span className="mx-1.5 text-[#b1bbae]">/</span>{' '}
              <span className="text-heading">{pageTitle}</span>
            </span>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <StatusPill
              variant={isSocketConnected ? 'online' : 'connecting'}
              label={isSocketConnected ? 'Campus P2P Live' : 'Menyambungkan...'}
            />
          </div>
        </header>

        <main className="mx-auto max-w-[1280px] px-4 py-6 md:px-9 md:py-8">
          <NotificationBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
