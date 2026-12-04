import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    nim: '',
    faculty: '',
    study_program: '',
    entry_year: '',
    password: '',
    password_confirmation: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const updateField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.password_confirmation) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Pendaftaran gagal. Periksa kembali data kamu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-ivory lg:grid-cols-2">
      {/* Panel Komunitas */}
      <aside className="hidden flex-col justify-between bg-sage p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-lg font-extrabold text-sage">
            u
          </span>
          <strong className="text-xl font-extrabold">USUComm</strong>
        </div>

        <div className="max-w-md">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold tracking-[1.6px]">
            01 / BUAT AKUN
          </span>
          <h2 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight">
            Temukan teman satu kampus.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#edf3ef]">
            NIM kamu menjadi identitas PeerJS yang unik untuk panggilan P2P &amp; pesan langsung
            dengan teman terverifikasi.
          </p>

          <ul className="mt-8 space-y-3 text-sm font-semibold text-[#edf3ef]">
            {[
              'Terhubung dengan mahasiswa USU lintas fakultas',
              'Temukan teman di luar circle-mu melalui Random Match',
              'Chat teks & kirim file langsung antar browser (WebRTC)',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-surface" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-[#dce8df]">Satu kampus, banyak cerita dan koneksi baru.</p>
      </aside>

      {/* Form Register */}
      <main className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-lg rounded-2xl border border-border-soft bg-white p-7 shadow-[0_18px_45px_rgba(38,61,53,0.06)] sm:p-8">
          <div className="mb-5">
            <span className="inline-block rounded-full bg-sage-soft px-3 py-1 text-[10px] font-extrabold tracking-[1.5px] text-sage">
              GABUNG KOMUNITAS
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-heading">
              Buat akunmu
            </h1>
            <p className="mt-1 text-xs text-body">
              Isi data berikut untuk mulai terhubung di USUComm.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-heading">Nama lengkap</label>
              <input
                type="text"
                value={form.name}
                onChange={updateField('name')}
                placeholder="Masukkan nama lengkap"
                maxLength={100}
                required
                className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-heading">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={updateField('email')}
                  placeholder="nama@students.usu.ac.id"
                  required
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-heading">
                  NIM (Peer ID)
                </label>
                <input
                  type="text"
                  value={form.nim}
                  onChange={updateField('nim')}
                  placeholder="Contoh: 231402001"
                  maxLength={30}
                  required
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-heading">
                  Fakultas <span className="font-normal text-body">(Opsional)</span>
                </label>
                <input
                  type="text"
                  value={form.faculty}
                  onChange={updateField('faculty')}
                  placeholder="Contoh: Fasilkom-TI"
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-heading">
                  Program Studi <span className="font-normal text-body">(Opsional)</span>
                </label>
                <input
                  type="text"
                  value={form.study_program}
                  onChange={updateField('study_program')}
                  placeholder="Contoh: Teknologi Informasi"
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-heading">
                Tahun Masuk <span className="font-normal text-body">(Opsional)</span>
              </label>
              <input
                type="number"
                value={form.entry_year}
                onChange={updateField('entry_year')}
                placeholder="Contoh: 2024"
                min={2000}
                max={2100}
                className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-heading">Password</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={updateField('password')}
                  placeholder="Minimal 6 karakter"
                  minLength={6}
                  required
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-heading">
                  Konfirmasi Password
                </label>
                <input
                  type="password"
                  value={form.password_confirmation}
                  onChange={updateField('password_confirmation')}
                  placeholder="Ulangi password"
                  minLength={6}
                  required
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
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
              <span>{submitting ? 'Membuat akun...' : 'Buat akun'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-body">
            Sudah punya akun?{' '}
            <Link to="/login" className="font-extrabold text-sage hover:underline">
              Masuk
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
