import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, MessageSquare, ShieldCheck, Shuffle, Video } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-ivory text-heading">
      {/* Top Navbar */}
      <header className="border-b border-border-soft/70 bg-ivory/90 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-[1160px] items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-sage text-lg font-extrabold text-white shadow-sm">
              u
            </span>
            <strong className="text-lg font-extrabold tracking-tight">
              USU<span className="font-medium text-sage">Comm</span>
            </strong>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="rounded-xl px-4 py-2 text-xs font-extrabold text-body transition hover:bg-sage-soft hover:text-sage"
            >
              Masuk
            </Link>
            <Link
              to="/register"
              className="inline-flex h-10 items-center rounded-xl bg-sage px-4 text-xs font-extrabold text-white transition hover:bg-sage-dark"
            >
              Daftar Akun
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-[1160px] grid-cols-1 items-center gap-12 px-5 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
        <div>
          <span className="inline-flex rounded-full border border-sage/10 bg-sage-soft px-3.5 py-1.5 text-[10px] font-extrabold tracking-[1.6px] text-sage">
            PEER-TO-PEER CAMPUS NETWORK · USU
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-heading sm:text-6xl">
            Bertemu teman <span className="text-sage">satu kampus</span> secara langsung.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-body sm:text-base">
            Platform komunikasi real-time berbasis WebRTC (PeerJS) dan Socket.io untuk mahasiswa
            Universitas Sumatera Utara. Video call, chat teks, dan transfer file langsung antar
            browser tanpa disimpan di server.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/register"
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-sage px-6 text-sm font-extrabold text-white shadow-sm transition hover:bg-sage-dark"
            >
              <span>Mulai Sekarang</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex h-12 items-center rounded-xl border border-border-soft bg-white px-6 text-sm font-extrabold text-heading transition hover:bg-sage-soft"
            >
              Sudah punya akun
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_18px_45px_rgba(38,61,53,0.06)]">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sage-soft text-sage">
              <Shuffle className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-extrabold text-heading">Random Match Real-Time</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-body">
              Antrean matchmaking instan berbasis Socket.io dengan fitur Next/Skip auto-requeue.
            </p>
          </div>

          <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_18px_45px_rgba(38,61,53,0.06)]">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sage-soft text-sage">
              <Video className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-extrabold text-heading">Fallback Media Adaptif</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-body">
              Otomatis beradaptasi dari Video+Audio ke Audio saja atau mode Chat Teks &amp; File.
            </p>
          </div>

          <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_18px_45px_rgba(38,61,53,0.06)]">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sage-soft text-sage">
              <MessageSquare className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-extrabold text-heading">Direct P2P Chat</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-body">
              Pesan teks dan kirim file hingga 10 MB langsung antar teman terverifikasi via
              DataChannel.
            </p>
          </div>

          <div className="rounded-2xl border border-border-soft bg-white p-5 shadow-[0_18px_45px_rgba(38,61,53,0.06)]">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-sage-soft text-sage">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-sm font-extrabold text-heading">Privasi &amp; Identitas NIM</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-body">
              Peer ID unik berbasis NIM mahasiswa dengan kontrol privasi nama dan NIM saat match.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-border-soft py-6">
        <div className="mx-auto flex max-w-[1160px] flex-col items-center justify-between gap-2 px-5 text-xs text-body sm:flex-row">
          <span>© {new Date().getFullYear()} USUComm · Peer-to-Peer Campus Platform</span>
          <span>React (Vite) · Tailwind CSS · Express · Socket.io · PeerJS</span>
        </div>
      </footer>
    </div>
  );
}
