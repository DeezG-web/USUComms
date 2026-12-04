import { useState } from 'react';
import UserAvatar from '../components/common/UserAvatar';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { notify } = useNotification();

  const [form, setForm] = useState({
    name: user?.name || '',
    nim: user?.nim || '',
    faculty: user?.faculty || '',
    study_program: user?.study_program || '',
    entry_year: user?.entry_year || '',
    bio: user?.bio || '',
  });
  const [saving, setSaving] = useState(false);

  const updateField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateProfile(form);
      notify(res?.message || 'Profil berhasil diperbarui.', 'success');
    } catch (err) {
      notify(err.response?.data?.message || 'Gagal memperbarui profil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
          YOUR IDENTITY
        </span>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
          Profil Saya
        </h1>
        <p className="mt-1 text-xs text-body sm:text-sm">
          Kenalkan dirimu kepada komunitas mahasiswa USU. NIM digunakan sebagai PeerJS ID.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Preview Kartu Profil */}
        <section className="overflow-hidden rounded-2xl border border-border-soft bg-white shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          <div className="h-36 bg-gradient-to-br from-[#dce7d7] to-[#eff2e9]" />
          <div className="px-6 pb-6">
            <div className="-mt-9 inline-block rounded-[22px] border-4 border-white shadow-md">
              <UserAvatar name={user?.name} size="lg" />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-heading">{user?.name}</h2>
              <span className="rounded-full bg-sage-soft px-3 py-1 text-[10px] font-extrabold text-sage">
                {user?.verification_status === 'approved'
                  ? '✓ Verified Student'
                  : `Status: ${user?.verification_status || 'pending'}`}
              </span>
            </div>

            <p className="mt-2.5 max-w-xl text-xs leading-relaxed text-body">
              {user?.bio ||
                'Mahasiswa Universitas Sumatera Utara. Tambahkan bio singkat untuk membantu orang lain mengenalmu.'}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-border-soft pt-5 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold text-body">NIM (Peer ID)</p>
                <p className="mt-0.5 font-mono text-xs font-extrabold text-heading">{user?.nim}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-body">Email</p>
                <p className="mt-0.5 text-xs font-extrabold text-heading">{user?.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-body">Fakultas</p>
                <p className="mt-0.5 text-xs font-extrabold text-heading">
                  {user?.faculty || 'Belum diisi'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-body">Program Studi</p>
                <p className="mt-0.5 text-xs font-extrabold text-heading">
                  {user?.study_program || 'Belum diisi'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-body">Tahun Masuk</p>
                <p className="mt-0.5 text-xs font-extrabold text-heading">
                  {user?.entry_year || 'Belum diisi'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-body">Status Akun</p>
                <p className="mt-0.5 text-xs font-extrabold capitalize text-heading">
                  {user?.account_status || 'active'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Form Edit Profil */}
        <aside className="h-max rounded-2xl border border-border-soft bg-white p-5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          <h3 className="text-sm font-extrabold text-heading">Edit Profil</h3>
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-body">Nama lengkap</label>
              <input
                type="text"
                value={form.name}
                onChange={updateField('name')}
                maxLength={100}
                required
                className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-body">
                NIM (PeerJS ID)
              </label>
              <input
                type="text"
                value={form.nim}
                onChange={updateField('nim')}
                maxLength={30}
                required
                className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 font-mono text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-body">Fakultas</label>
                <input
                  type="text"
                  value={form.faculty}
                  onChange={updateField('faculty')}
                  maxLength={120}
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-body">Program studi</label>
                <input
                  type="text"
                  value={form.study_program}
                  onChange={updateField('study_program')}
                  maxLength={120}
                  className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-body">Tahun masuk</label>
              <input
                type="number"
                value={form.entry_year}
                onChange={updateField('entry_year')}
                min={2000}
                max={2100}
                className="h-10 w-full rounded-xl border border-border-soft bg-[#fbfcf8] px-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-body">Bio</label>
              <textarea
                value={form.bio}
                onChange={updateField('bio')}
                maxLength={500}
                rows={3}
                className="w-full rounded-xl border border-border-soft bg-[#fbfcf8] p-3 text-xs text-heading outline-none focus:border-sage focus:ring-2 focus:ring-sage/15"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-10 w-full rounded-xl bg-sage text-xs font-extrabold text-white transition hover:bg-sage-dark disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
