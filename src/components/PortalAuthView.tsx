import React, { useState } from 'react';
import { signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import {
  Building2,
  Eye,
  EyeOff,
  Laptop,
  Lock,
  Mail,
  Play,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider } from '../lib/firebase';
import { getDemoState } from '../services/demoStore';
import type { AppPortalMode } from '../types/hrm';
import { formatDateDDMMMYYYY, getIndonesianDayName, getTodayDateKey } from '../utils/dateFormat';
import { PWAInstallButton } from './PWAInstallButton';

interface PortalAuthViewProps {
  portalMode: AppPortalMode;
  onChangePortalMode: (mode: AppPortalMode) => void;
  onEnterDemoEmployee: (employeeUid: string) => void;
  onEnterDemoAdmin: () => void;
  authNotice?: string | null;
}

export const PortalAuthView: React.FC<PortalAuthViewProps> = ({
  portalMode,
  onChangePortalMode,
  onEnterDemoEmployee,
  onEnterDemoAdmin,
  authNotice,
}) => {
  const demoEmployees = getDemoState().employees;
  const [selectedDemoUid, setSelectedDemoUid] = useState(
    demoEmployees[0]?.uid ?? 'demo_emp_budi'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayKey = getTodayDateKey();
  const todayLabel = `${getIndonesianDayName(todayKey)}, ${formatDateDDMMMYYYY(todayKey)}`;

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return 'Email atau kata sandi tidak sesuai. Periksa kembali kredensial ESS Anda.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Login Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method → Email/Password). Gunakan tombol Demo 1-Klik di atas untuk mencoba langsung.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Jendela login Google ditutup sebelum selesai.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat.';
    }
    return err instanceof Error ? err.message : 'Gagal melakukan autentikasi.';
  };

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Masukkan email dan kata sandi karyawan.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Compact Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-display font-bold text-lg">
            K
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            KaryaPay HRM
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline text-xs font-mono tabular-nums text-slate-500">
            {todayLabel}
          </span>
          <PWAInstallButton variant="compact" />
        </div>
      </header>

      {/* Main Split Grid */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Brand Context */}
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase">
              Platform Manajemen SDM &amp; ESS
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              Presensi selfie real-time dan payroll harian dalam satu sumber kebenaran.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Coba langsung pengalaman <strong>Mobile PWA Potret</strong> untuk karyawan dan{' '}
              <strong>Backoffice Lanskap</strong> untuk manajemen lewat Demo 1-Klik, atau hubungkan akun produksi Firebase Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm mb-1.5">
                <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Mobile PWA · Potret HP</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tampilan potret smartphone untuk Clock-In/Out wajib selfie, cuti, laporan kehadiran, dan estimasi gaji harian.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm mb-1.5">
                <Laptop className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Backoffice · Lanskap Laptop</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Workspace lanskap lebar untuk kelola karyawan, akun ESS, jadwal kerja, verifikasi selfie, cuti, dan payroll harian.
              </p>
            </div>
          </div>
        </section>

        {/* Right Switch & Auth Card */}
        <section className="lg:col-span-6">
          <div className="w-full max-w-md mx-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
            {/* Switch Tampilan Awal: Mobile Karyawan vs Backoffice Admin */}
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-2">
                Pilih Mode Akses Portal
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    onChangePortalMode('employee');
                  }}
                  className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                    portalMode === 'employee'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Mobile Karyawan</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    onChangePortalMode('admin');
                  }}
                  className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                    portalMode === 'admin'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span>Backoffice Admin</span>
                </button>
              </div>
            </div>

            {authNotice && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 leading-relaxed">
                {authNotice}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 leading-relaxed">
                {errorMsg}
              </div>
            )}

            {portalMode === 'employee' ? (
              <div className="space-y-5">
                {/* 1-Click Demo Employee Card */}
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-900">
                      Demo Login Karyawan (1-Klik)
                    </div>
                    <p className="text-[11px] text-emerald-800/80 mt-0.5">
                      Masuk instan dalam tampilan potret HP dengan data presensi, cuti, dan gaji siap pakai.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="demo-emp-select" className="block text-[11px] font-semibold text-emerald-900 mb-1">
                      Pilih Profil Demo
                    </label>
                    <select
                      id="demo-emp-select"
                      value={selectedDemoUid}
                      onChange={(e) => setSelectedDemoUid(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-emerald-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600"
                    >
                      {demoEmployees.map((emp) => (
                        <option key={emp.uid} value={emp.uid}>
                          {emp.fullName} — {emp.positionTitle}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEnterDemoEmployee(selectedDemoUid)}
                    className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Masuk Demo Karyawan (Potret HP)</span>
                  </button>
                </div>

                {/* Divider */}
                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-[11px] font-medium text-slate-400">
                    atau login akun ESS Cloud
                  </span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>

                {/* Production Firebase Email/Password Form */}
                <form onSubmit={handleEmployeeLogin} className="space-y-3.5">
                  <div>
                    <label htmlFor="ess-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Karyawan
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="ess-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@perusahaan.com"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ess-password" className="block text-xs font-semibold text-slate-700 mb-1">
                      Kata Sandi
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="ess-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white pl-10 pr-11 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors"
                  >
                    {loading ? 'Memverifikasi...' : 'Masuk Akun ESS Terdaftar'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-5">
                {/* 1-Click Demo Admin Card */}
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-900">
                      Demo Login Backoffice Admin (1-Klik)
                    </div>
                    <p className="text-[11px] text-emerald-800/80 mt-0.5">
                      Masuk instan dalam mode lanskap laptop dengan data 4 karyawan, jabatan, jadwal kerja, presensi, dan approval cuti.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onEnterDemoAdmin}
                    className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Masuk Demo Backoffice (Lanskap)</span>
                  </button>
                </div>

                {/* Divider */}
                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-[11px] font-medium text-slate-400">
                    atau login Admin Cloud Firebase
                  </span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGoogleAdminLogin()}
                  className="w-full min-h-[46px] flex items-center justify-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{loading ? 'Menghubungkan Google...' : 'Masuk Admin dengan Google'}</span>
                </button>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
                  Admin cloud terdaftar: <span className="font-mono text-slate-900">{BOOTSTRAP_ADMIN_EMAIL}</span>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
