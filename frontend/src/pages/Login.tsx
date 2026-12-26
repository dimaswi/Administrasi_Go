import React, { useState } from 'react';
import { LoaderCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import api from '../lib/api';
import { useSettings } from '@/contexts/SettingsContext';
import AppLogoIcon from '../components/AppLogoIcon';

export default function Login() {
    const { appName, appLogo } = useSettings();
    const [nip, setNip] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setErrorMessage('');

        try {
            const response = await api.post('/auth/login', { nip, password });
            localStorage.setItem('token', response.data.token);
            window.location.href = '/hr/my-attendance';
        } catch (err: any) {
            setErrorMessage(
                err.response?.data?.error || 'Login gagal. Periksa kembali NIP dan password Anda.'
            );
            setPassword('');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <div className="min-h-dvh w-full bg-[var(--rail)] text-[var(--ink)] flex flex-col items-center justify-center p-4 font-sans">
            <div className="w-full max-w-[376px] bg-[var(--canvas)] border border-[var(--line-strong)] rounded-[7px] shadow-[0_4px_16px_rgba(24,23,21,0.06)] overflow-hidden">
                <div className="p-6">
                    {/* Brand Header */}
                    <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-[var(--line)]">
                        <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center overflow-hidden shrink-0">
                            {appLogo ? (
                                <img src={appLogo} alt="Logo" className="size-full object-contain p-0.5" />
                            ) : (
                                <ShieldCheck className="size-4" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <div className="text-[13.5px] font-bold tracking-[-0.02em] text-[var(--ink)] truncate">
                                {appName || 'Sistem Administrasi'}
                            </div>
                            <div className="text-[11px] text-[var(--ink-3)] truncate">
                                Klinik Rawat Inap Utama Muhammadiyah Kedungadem
                            </div>
                        </div>
                    </div>

                    <div className="mb-4">
                        <h1 className="text-[15px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                            Masuk ke Akun
                        </h1>
                        <p className="text-[12px] text-[var(--ink-3)] mt-0.5">
                            Masukkan NIP / Email dan password untuk melanjutkan.
                        </p>
                    </div>

                    {errorMessage && (
                        <div className="mb-3.5 px-3 py-2 rounded-[5px] bg-[var(--danger-tint)] border border-[var(--danger)]/20 text-[12px] text-[var(--danger)]">
                            {errorMessage}
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-3.5">
                        <div>
                            <label
                                htmlFor="nip"
                                className="block text-[12px] font-semibold text-[var(--ink-2)] mb-1"
                            >
                                NIP / Email
                            </label>
                            <input
                                id="nip"
                                type="text"
                                required
                                autoFocus
                                autoComplete="username"
                                value={nip}
                                onChange={(e) => setNip(e.target.value)}
                                placeholder="Nomor Induk Kepegawaian"
                                className="w-full h-9 px-2.5 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[12.5px] font-mono text-[var(--ink)] placeholder:text-[var(--ink-3)] placeholder:font-sans outline-none focus:border-[var(--ink)] transition-colors"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="password"
                                className="block text-[12px] font-semibold text-[var(--ink-2)] mb-1"
                            >
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Masukkan password"
                                    className="w-full h-9 pl-2.5 pr-9 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[12.5px] text-[var(--ink)] placeholder:text-[var(--ink-3)] outline-none focus:border-[var(--ink)] transition-colors"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-3)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                                    tabIndex={-1}
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                >
                                    {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full h-9 mt-1 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                        >
                            {processing && <LoaderCircle className="size-3.5 animate-spin" />}
                            <span>{processing ? 'Memverifikasi...' : 'Masuk'}</span>
                        </button>
                    </form>
                </div>

                <div className="px-6 py-2.5 border-t border-[var(--line)] bg-[var(--subtle)] flex items-center justify-between text-[11px] text-[var(--ink-3)]">
                    <span className="inline-flex items-center gap-1.5">
                        <AppLogoIcon className="size-3.5 opacity-60" />
                        <span>SIMKEP • Administrasi</span>
                    </span>
                    <span className="font-mono">2026</span>
                </div>
            </div>
        </div>
    );
}
