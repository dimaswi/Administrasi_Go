import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { FormCard, FormSection } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { QRScanner } from '@/components/attendance/QRScanner';
import { WebcamCapture } from '@/components/attendance/WebcamCapture';
import { ScanLine, CheckCircle2, Camera, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';
import { toast } from 'sonner';

export default function KioskQRScanPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'scan' | 'selfie' | 'done'>('scan');
  const [scannedToken, setScannedToken] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [action, setAction] = useState<'check_in' | 'check_out'>('check_in');
  const [photo, setPhoto] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState('');

  const handleTokenDetected = (raw: string) => {
    const clean = raw.trim();
    if (!clean.startsWith('KIOSK:')) {
      toast.error('QR Code tidak dikenali sebagai QR Kiosk Presensi.');
      return;
    }
    setScannedToken(clean);
    setStep('selfie');
    toast.success('QR Kiosk terbaca! Lanjutkan dengan foto selfie.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedToken) {
      toast.error('Scan QR Kiosk terlebih dahulu');
      return;
    }
    if (!photo) {
      toast.error('Ambil foto selfie terlebih dahulu untuk verifikasi identitas');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/attendances/kiosk-checkin', {
        token: scannedToken,
        action,
        photo,
        notes,
      });
      setResultMsg(res.data?.message || 'Presensi QR Kiosk berhasil dicatat!');
      toast.success(res.data?.message || 'Presensi berhasil!');
      setStep('done');
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Gagal mencatat presensi QR Kiosk';
      toast.error(msg);
      if (msg.toLowerCase().includes('kedaluwarsa') || msg.toLowerCase().includes('tidak valid')) {
        setScannedToken('');
        setStep('scan');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <HrLayout>
      <FormCard
        title="Presensi QR Kiosk (Tanpa GPS)"
        subtitle="Verifikasi kehadiran fisik di lokasi dengan memindai QR dinamis 30-detik pada layar Kiosk + foto selfie"
        icon={ScanLine}
        onBack={() => navigate('/hr/presensi')}
        footer={null}
      >
        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2 pb-2">
          {[
            { id: 'scan', num: '1', label: 'Scan QR Kiosk' },
            { id: 'selfie', num: '2', label: 'Selfie & Kirim' },
            { id: 'done', num: '3', label: 'Selesai' },
          ].map((s) => {
            const active = step === s.id;
            return (
              <div
                key={s.id}
                className={`px-3 py-2 rounded-[5px] border text-xs flex items-center gap-2 ${
                  active
                    ? 'bg-[var(--wa-tint)] border-[var(--wa)]/30 text-[var(--wa)] font-semibold'
                    : 'bg-[var(--subtle)] border-[var(--line)] text-[var(--ink-3)]'
                }`}
              >
                <span className={`size-5 rounded-full text-[11px] font-mono flex items-center justify-center shrink-0 ${active ? 'bg-[var(--wa)] text-white' : 'bg-[var(--rail)] text-[var(--ink-2)]'}`}>
                  {s.num}
                </span>
                <span className="truncate">{s.label}</span>
              </div>
            );
          })}
        </div>

        {step === 'scan' && (
          <FormSection
            title="Langkah 1: Pindai QR Kiosk di Lokasi"
            description="Arahkan kamera ke layar Kiosk QR di pos jaga/lobby (tidak memerlukan akses GPS)"
          >
            <div className="max-w-md mx-auto space-y-4">
              <div className="rounded-[6px] border border-[var(--line)] overflow-hidden bg-[var(--subtle)]">
                <QRScanner onScan={handleTokenDetected} />
              </div>

              <div className="pt-2 border-t border-[var(--line)] space-y-2">
                <Label className="text-[11.5px] text-[var(--ink-3)]">Atau masukkan kode token Kiosk secara manual:</Label>
                <div className="flex gap-2">
                  <Input
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    placeholder="KIOSK:1:..."
                    className="h-9 font-mono text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 shrink-0"
                    onClick={() => handleTokenDetected(manualToken)}
                  >
                    Lanjut
                  </Button>
                </div>
              </div>
            </div>
          </FormSection>
        )}

        {step === 'selfie' && (
          <form onSubmit={handleSubmit} className="space-y-5">
            <FormSection
              title="Langkah 2: Pilih Jenis Presensi & Foto Selfie"
              description="QR Kiosk sudah tervalidasi — ambil foto selfie wajah untuk membuktikan identitas Anda"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[5px] bg-[var(--wa-tint)] border border-[var(--wa)]/25 text-[12px] text-[var(--wa)] font-medium">
                <ShieldCheck className="size-4 shrink-0" />
                <span>QR Kiosk lokasi terdeteksi (berlaku 30 detik)</span>
              </div>

              <div className="grid grid-cols-2 gap-2 max-w-md">
                <button
                  type="button"
                  onClick={() => setAction('check_in')}
                  className={`h-10 px-3 rounded-[5px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    action === 'check_in'
                      ? 'bg-[var(--wa)] text-white border-[var(--wa)]'
                      : 'bg-[var(--canvas)] text-[var(--ink-2)] border-[var(--line-strong)]'
                  }`}
                >
                  <LogIn className="size-3.5" /> Presensi Masuk
                </button>
                <button
                  type="button"
                  onClick={() => setAction('check_out')}
                  className={`h-10 px-3 rounded-[5px] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    action === 'check_out'
                      ? 'bg-[var(--danger)] text-white border-[var(--danger)]'
                      : 'bg-[var(--canvas)] text-[var(--ink-2)] border-[var(--line-strong)]'
                  }`}
                >
                  <LogOut className="size-3.5" /> Presensi Pulang
                </button>
              </div>

              <div className="max-w-md space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Camera className="size-3.5 text-[var(--wa)]" /> Foto Selfie Verifikasi *
                </Label>
                <WebcamCapture onCapture={(img) => setPhoto(img)} />
              </div>

              <div className="max-w-md space-y-1.5">
                <Label>Catatan (Opsional)</Label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: Shift Pagi Lobby" />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => { setScannedToken(''); setStep('scan'); }}>
                  Scan Ulang QR
                </Button>
                <Button type="submit" disabled={submitting || !photo} className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold">
                  {submitting ? 'Menyimpan...' : action === 'check_in' ? 'Kirim Presensi Masuk' : 'Kirim Presensi Pulang'}
                </Button>
              </div>
            </FormSection>
          </form>
        )}

        {step === 'done' && (
          <div className="py-10 text-center space-y-3">
            <CheckCircle2 className="size-12 mx-auto text-[var(--wa)]" />
            <h2 className="text-[16px] font-bold text-[var(--ink)]">{resultMsg}</h2>
            <p className="text-xs text-[var(--ink-3)]">
              Kehadiran fisik Anda telah terverifikasi di lokasi tanpa memerlukan GPS.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button variant="outline" onClick={() => navigate('/hr/dashboard')}>
                Ke Dashboard HR
              </Button>
              <Button className="bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white font-semibold" onClick={() => navigate('/hr/presensi')}>
                Lihat Portal Presensi
              </Button>
            </div>
          </div>
        )}
      </FormCard>
    </HrLayout>
  );
}
