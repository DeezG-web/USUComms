import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal masuk. Periksa email dan password kamu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-ivory lg:grid-cols-2">
      {/* Panel Komunitas (Kiri) */}
      <aside className="hidden flex-col justify-between bg-sage p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-lg font-extrabold text-sage">
            u
          </span>
          <strong className="text-xl font-extrabold">USUComm</strong>
        </div>

        <div className="max-w-md">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold tracking-[1.6px]">
            WELCOME BACK
          </span>
          <h2 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight">
            Senang melihatmu kembali.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#edf3ef]">
            Percakapan kampusmu menunggumu. Terhubung langsung secara Peer-to-Peer dengan sesama
            mahasiswa USU.
          </p>

          <ul className="mt-8 space-y-3 text-sm font-semibold text-[#edf3ef]">
            {[
              'Lanjutkan obrolan P2P langsung tanpa penyimpanan server',
              'Kenalan baru lewat Random Match video, audio & chat',
              'Tetap terhubung dengan teman kampus secara real-time',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-surface" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-[#dce8df]">
          Ruang aman untuk komunitas Universitas Sumatera Utara.
        </p>
      </aside>

      {/* Form Login (Kanan) */}
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border-soft bg-white p-8 shadow-[0_18px_45px_rgba(38,61,53,0.06)]">
          <div className="mb-6">
            <span className="inline-block rounded-full bg-sage-soft px-3 py-1 text-[10px] font-extrabold tracking-[1.5px] text-sage">
              SELAMAT DATANG KEMBALI
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-heading">
              Masuk ke USUComm
            </h1>
            <p className="mt-1 text-xs text-body">
              Gunakan akunmu untuk terhubung dengan komunitas USU.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-bold text-heading">
                Email USU
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@students.usu.ac.id"
                autoComplete="email"
                required
                className="h-11 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3.5 text-sm text-heading outline-none transition focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-heading">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                autoComplete="current-password"
                required
                className="h-11 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3.5 text-sm text-heading outline-none transition focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#f2ccc5] bg-[#fbeae7] px-3.5 py-2.5 text-xs font-semibold text-[#984e43]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sage text-sm font-extrabold text-white transition hover:bg-sage-dark disabled:opacity-50"
            >
              <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-body">
            Belum punya akun?{' '}
            <Link to="/register" className="font-extrabold text-sage hover:underline">
              Daftar sekarang
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
