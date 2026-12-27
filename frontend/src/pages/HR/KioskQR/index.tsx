import React, { useEffect, useState, useCallback } from 'react';
import HrLayout from '@/layouts/hr-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, RefreshCw, Maximize2, Minimize2, ShieldCheck, MapPin, Clock } from 'lucide-react';
import api from '@/lib/api';

interface WorkLocation {
  id: number;
  name: string;
}

export default function KioskQRDisplay() {
  const [locations, setLocations] = useState<WorkLocation[]>([]);
  const [selectedLocId, setSelectedLocId] = useState<string>('');
  const [token, setToken] = useState<string>('');
  const [locationName, setLocationName] = useState<string>('Lokasi Utama');
  const [countdown, setCountdown] = useState<number>(30);
  const [serverTime, setServerTime] = useState<string>('--:--:--');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    api.get('/work-locations').then((res) => {
      const list = res.data?.data || res.data || [];
      const active = Array.isArray(list) ? list.filter((l: any) => l.is_active !== false) : [];
      setLocations(active);
      if (active.length > 0) setSelectedLocId(String(active[0].id));
    }).catch(() => {});
  }, []);

  const fetchToken = useCallback(async () => {
    try {
      const qs = selectedLocId ? `?location_id=${selectedLocId}` : '';
      const res = await api.get(`/attendances/kiosk-token${qs}`);
      setToken(res.data?.token || '');
      setLocationName(res.data?.location_name || 'Lokasi Utama');
      setCountdown(res.data?.expires_in_seconds || 30);
      setServerTime(res.data?.server_time || '');
    } catch (err) {
      console.error(err);
    }
  }, [selectedLocId]);

  useEffect(() => {
    fetchToken();
  }, [fetchToken]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchToken();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [fetchToken]);

  const progressPct = Math.max(0, Math.min(100, (countdown / 30) * 100));

  const kioskCard = (
    <div className={`w-full border border-[var(--line)] rounded-[6px] bg-[var(--canvas)] overflow-hidden ${fullscreen ? 'fixed inset-0 z-50 rounded-none border-0 flex flex-col' : ''}`}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--line)] bg-[var(--canvas)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-[6px] bg-[var(--wa-tint)] text-[var(--wa)] border border-[var(--wa)]/15 flex items-center justify-center shrink-0">
            <QrCode className="size-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[14px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                Layar Kiosk QR Presensi (Tanpa GPS)
              </h1>
              <Badge variant="outline" className="bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25 font-mono text-[10px]">
                ROTASI 30 DETIK
              </Badge>
            </div>
            <p className="text-[11.5px] text-[var(--ink-3)]">
              Tampilkan di monitor/tablet pos jaga. QR berganti otomatis tiap 30 detik sehingga anti-screenshot &amp; membuktikan kehadiran fisik di lokasi.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {locations.length > 0 && (
            <select
              value={selectedLocId}
              onChange={(e) => setSelectedLocId(e.target.value)}
              className="h-8 px-2.5 text-[12px] rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] text-[var(--ink)]"
            >
              {locations.map((loc) => (
                <option key={loc.id} value={String(loc.id)}>
                  {loc.name}
                </option>
              ))}
            </select>
          )}
          <Button variant="outline" size="sm" onClick={fetchToken} className="h-8 rounded-[5px] text-[12px] gap-1.5">
            <RefreshCw className="size-3.5" /> Segarkan
          </Button>
          <Button
            size="sm"
            onClick={() => setFullscreen(!fullscreen)}
            className="h-8 px-3 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[12px] font-semibold gap-1.5"
          >
            {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            {fullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
          </Button>
        </div>
      </div>

      {/* Main Kiosk Center */}
      <div className="flex-1 p-6 sm:p-10 bg-[var(--subtle)] flex flex-col items-center justify-center text-center gap-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[5px] border border-[var(--line)] bg-[var(--canvas)] text-[12px] font-semibold text-[var(--ink)]">
          <MapPin className="size-3.5 text-[var(--wa)]" />
          <span>{locationName}</span>
          <span className="text-[var(--ink-3)] font-mono border-l border-[var(--line)] pl-2 flex items-center gap-1">
            <Clock className="size-3" /> {serverTime}
          </span>
        </div>

        <div className="p-5 sm:p-6 rounded-[8px] border border-[var(--line-strong)] bg-white shadow-[0_10px_28px_rgba(24,23,21,0.08)]">
          {token ? (
            <QRCodeSVG value={token} size={fullscreen ? 300 : 240} level="H" includeMargin />
          ) : (
            <div className="size-60 flex items-center justify-center text-xs font-mono text-[var(--ink-3)]">
              Membuat QR...
            </div>
          )}
        </div>

        {/* Countdown Progress Bar */}
        <div className="w-full max-w-xs space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px] font-mono text-[var(--ink-2)]">
            <span>QR berganti otomatis dalam</span>
            <span className="font-bold text-[var(--wa)] tabular-nums">{countdown} detik</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--line)] overflow-hidden">
            <div
              className="h-full bg-[var(--wa)] transition-all duration-1000 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="max-w-md flex items-center justify-center gap-2 text-[11.5px] text-[var(--ink-3)]">
          <ShieldCheck className="size-4 text-[var(--wa)] shrink-0" />
          <span>
            Karyawan cukup buka menu <strong className="text-[var(--ink)]">Presensi QR (Tanpa GPS)</strong>, scan QR di layar ini, lalu ambil foto selfie untuk verifikasi identitas.
          </span>
        </div>
      </div>
    </div>
  );

  if (fullscreen) return kioskCard;
  return <HrLayout>{kioskCard}</HrLayout>;
}
