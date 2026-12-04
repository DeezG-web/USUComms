import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, MessageSquare, Shuffle, Sparkles, Users } from 'lucide-react';
import UserAvatar from '../components/common/UserAvatar';
import { useAuth } from '../contexts/AuthContext';
import { useDirectMessages } from '../contexts/DirectMessagesContext';
import { useSocket } from '../contexts/SocketContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const { onlinePeers } = useSocket();
  const { counts } = useDirectMessages();

  const firstName = (user?.name || 'Mahasiswa').split(' ')[0];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
            YOUR CAMPUS SPACE
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
            Hai, {firstName} ✦
          </h1>
          <p className="mt-1 text-xs text-body sm:text-sm">
            Satu kampus, banyak cerita. Mulai koneksi Peer-to-Peer baru hari ini.
          </p>
        </div>
        <Link
          to="/matching"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-sage px-5 text-xs font-extrabold text-white transition hover:bg-sage-dark"
        >
          <Shuffle className="h-4 w-4" />
          Mulai Random Match
        </Link>
      </div>

      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-sage px-7 py-8 text-white shadow-[0_18px_45px_rgba(82,121,111,0.16)] sm:px-10 sm:py-10">
        <div className="relative z-10 max-w-xl">
          <span className="block text-[10px] font-extrabold tracking-[1.7px] text-[#dce8df]">
            MEET · CONNECT · COMMUNICATE
          </span>
          <h2 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Koneksi baru bisa dimulai dari satu obrolan.
          </h2>
          <p className="mt-3 mb-6 text-xs leading-relaxed text-[#edf3ef] sm:text-sm">
            Temukan mahasiswa USU secara acak dengan koneksi WebRTC langsung, berbagi cerita, dan
            bangun lingkaranmu di luar circle yang sudah ada.
          </p>
          <Link
            to="/matching"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-xs font-extrabold text-sage transition hover:bg-ivory"
          >
            <span>Temukan teman baru</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-white/10"
        />
      </section>

      {/* Quick Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          to="/matching"
          className="group rounded-2xl border border-border-soft bg-white p-5 shadow-[0_8px_24px_rgba(38,61,53,0.03)] transition hover:-translate-y-0.5 hover:border-[#bdcdbf]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-soft text-sage">
            <Shuffle className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-sm font-extrabold text-heading">Random Match</h3>
          <p className="mt-1 text-xs leading-relaxed text-body">
            {onlinePeers.length} peer lain sedang online. Mulai video, audio, atau chat acak.
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-sage">
            Start matching <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link
          to="/messages"
          className="group rounded-2xl border border-border-soft bg-white p-5 shadow-[0_8px_24px_rgba(38,61,53,0.03)] transition hover:-translate-y-0.5 hover:border-[#bdcdbf]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-soft text-sage">
            <MessageSquare className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-sm font-extrabold text-heading">Pesan P2P</h3>
          <p className="mt-1 text-xs leading-relaxed text-body">
            Chat teks dan kirim file langsung ke {counts.friends} teman terverifikasi ({counts.online}{' '}
            online).
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-sage">
            Buka pesan <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>

        <Link
          to="/friends"
          className="group rounded-2xl border border-border-soft bg-white p-5 shadow-[0_8px_24px_rgba(38,61,53,0.03)] transition hover:-translate-y-0.5 hover:border-[#bdcdbf]"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-soft text-sage">
            <Users className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-sm font-extrabold text-heading">Teman</h3>
          <p className="mt-1 text-xs leading-relaxed text-body">
            Kelola koneksi dan {counts.incoming_requests} permintaan pertemanan masuk.
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-extrabold text-sage">
            Lihat teman <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.55fr)]">
        <section className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-heading">Status Koneksi &amp; Akun</h2>
            <Link to="/profile" className="text-xs font-extrabold text-sage hover:underline">
              Lihat profil →
            </Link>
          </div>
          <div className="divide-y divide-[#eef1ea]">
            <div className="flex items-center gap-3 py-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-soft text-sage">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-heading">Peer ID berbasis NIM</p>
                <p className="text-[11px] text-body">
                  Identitas P2P kamu: <strong className="font-mono text-heading">{user?.nim}</strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 py-3.5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-soft text-sage">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-heading">Arsitektur Real-Time SPA</p>
                <p className="text-[11px] text-body">
                  Koneksi PeerJS dan Socket.io tetap persisten saat berpindah antar halaman.
                </p>
              </div>
            </div>
          </div>
        </section>

        <aside className="flex flex-col items-center rounded-2xl border border-border-soft bg-white p-5 text-center shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          <UserAvatar name={user?.name} size="lg" />
          <h3 className="mt-3 text-sm font-extrabold text-heading">{user?.name}</h3>
          <p className="mt-1 text-xs text-body">
            {user?.nim} · {user?.faculty || 'Mahasiswa USU'}
          </p>
          <div className="mt-4 grid w-full grid-cols-2 gap-2">
            <Link
              to="/profile"
              className="inline-flex h-9 items-center justify-center rounded-xl bg-sage-soft text-xs font-extrabold text-sage hover:bg-surface"
            >
              Profil
            </Link>
            <Link
              to="/settings"
              className="inline-flex h-9 items-center justify-center rounded-xl border border-border-soft bg-white text-xs font-extrabold text-heading hover:bg-ivory"
            >
              Pengaturan
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
