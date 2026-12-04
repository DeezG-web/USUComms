import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';

export default function SettingsPage() {
  const { user, updateSettings, logout } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [tab, setTab] = useState('privacy'); // 'privacy' | 'account' | 'security'
  const [prefs, setPrefs] = useState({
    show_name_in_match: user?.preferences?.show_name_in_match ?? true,
    show_nim_in_match: user?.preferences?.show_nim_in_match ?? false,
    allow_friend_requests: user?.preferences?.allow_friend_requests ?? true,
    message_notifications: user?.preferences?.message_notifications ?? true,
  });
  const [saving, setSaving] = useState(false);

  const togglePref = (key) => () => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateSettings(prefs);
      notify(res?.message || 'Pengaturan berhasil diperbarui.', 'success');
    } catch {
      notify('Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div>
      <div className="mb-6">
        <span className="block text-[10px] font-extrabold tracking-[1.6px] text-sage">
          MAKE IT YOURS
        </span>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-heading sm:text-3xl">
          Pengaturan
        </h1>
        <p className="mt-1 text-xs text-body sm:text-sm">
          Atur kenyamanan, privasi Random Match, dan keamanan akunmu.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="h-max rounded-2xl border border-border-soft bg-white p-2.5 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          {[
            { id: 'privacy', label: 'Privasi & Notifikasi' },
            { id: 'account', label: 'Informasi Akun' },
            { id: 'security', label: 'Keamanan' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex h-10 w-full items-center rounded-xl px-3 text-left text-xs font-bold transition ${
                tab === item.id
                  ? 'bg-sage-soft text-sage'
                  : 'text-body hover:bg-ivory hover:text-heading'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <section className="rounded-2xl border border-border-soft bg-white p-6 shadow-[0_10px_32px_rgba(38,61,53,0.035)]">
          {tab === 'privacy' && (
            <>
              <h2 className="text-base font-extrabold text-heading">
                Pengaturan Privasi &amp; Notifikasi
              </h2>
              <p className="mt-1 text-xs text-body">
                Pilih informasi yang ditampilkan saat Random Match dan preferensi notifikasi.
              </p>

              <form onSubmit={handleSave} className="mt-5 divide-y divide-[#eef1ea]">
                <label className="flex cursor-pointer items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-xs font-extrabold text-heading">
                      Tampilkan nama pada Random Match
                    </p>
                    <p className="mt-0.5 text-[11px] text-body">
                      Nama profilmu akan terlihat oleh pasangan pencocokan.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.show_name_in_match}
                    onChange={togglePref('show_name_in_match')}
                    className="h-4 w-4 accent-sage"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-xs font-extrabold text-heading">Tampilkan NIM</p>
                    <p className="mt-0.5 text-[11px] text-body">
                      NIM disembunyikan secara default pada tampilan nama match.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.show_nim_in_match}
                    onChange={togglePref('show_nim_in_match')}
                    className="h-4 w-4 accent-sage"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-xs font-extrabold text-heading">
                      Izinkan permintaan teman
                    </p>
                    <p className="mt-0.5 text-[11px] text-body">
                      Mahasiswa lain dapat mengirim permintaan pertemanan kepadamu.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.allow_friend_requests}
                    onChange={togglePref('allow_friend_requests')}
                    className="h-4 w-4 accent-sage"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-xs font-extrabold text-heading">Notifikasi pesan</p>
                    <p className="mt-0.5 text-[11px] text-body">
                      Tampilkan notifikasi real-time untuk pesan P2P baru.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.message_notifications}
                    onChange={togglePref('message_notifications')}
                    className="h-4 w-4 accent-sage"
                  />
                </label>

                <div className="flex justify-end pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 rounded-xl bg-sage px-5 text-xs font-extrabold text-white hover:bg-sage-dark disabled:opacity-50"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </form>
            </>
          )}

          {tab === 'account' && (
            <>
              <h2 className="text-base font-extrabold text-heading">Informasi Akun</h2>
              <p className="mt-1 text-xs text-body">
                Identitas utama yang digunakan pada profil dan koneksi PeerJS USUComm.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-border-soft pt-5 sm:grid-cols-2">
                <div>
                  <p className="text-[10px] font-bold text-body">Email</p>
                  <p className="mt-0.5 text-xs font-extrabold text-heading">{user?.email}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-body">NIM (Peer ID)</p>
                  <p className="mt-0.5 font-mono text-xs font-extrabold text-heading">
                    {user?.nim}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-body">Status Verifikasi</p>
                  <p className="mt-0.5 text-xs font-extrabold capitalize text-heading">
                    {user?.verification_status || 'approved'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-body">Status Akun</p>
                  <p className="mt-0.5 text-xs font-extrabold capitalize text-heading">
                    {user?.account_status || 'active'}
                  </p>
                </div>
              </div>
            </>
          )}

          {tab === 'security' && (
            <>
              <h2 className="text-base font-extrabold text-heading">Keamanan Akun</h2>
              <p className="mt-1 text-xs text-body">
                Akhiri sesi aktif untuk memutus koneksi Socket.io dan melepaskan Peer ID NIM kamu.
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="h-10 rounded-xl bg-[#fbeae7] px-5 text-xs font-extrabold text-[#984e43] hover:bg-[#f6dad4]"
                >
                  Keluar dari akun
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
