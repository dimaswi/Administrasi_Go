import React, { useEffect, useRef, useState } from 'react';
import { FileText, Upload, Link2, X, ExternalLink, Loader2, Paperclip, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/SearchableSelect';
import api, { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';

export type LeaveLetterMode = 'none' | 'upload' | 'letter';

export interface LeaveLetterValue {
  letter_source: 'none' | 'upload' | 'outgoing_letter' | 'incoming_letter';
  letter_ref_id: number | null;
  attachment: string | null;
  attachment_name?: string | null;
}

interface AvailableLetter {
  source: 'outgoing_letter' | 'incoming_letter';
  id: number;
  number: string;
  subject: string;
  date: string;
  status: string;
}

interface LeaveLetterAttachmentPickerProps {
  value: LeaveLetterValue;
  onChange: (next: LeaveLetterValue) => void;
}

export function LeaveLetterAttachmentPicker({ value, onChange }: LeaveLetterAttachmentPickerProps) {
  const [letters, setLetters] = useState<AvailableLetter[]>([]);
  const [loadingLetters, setLoadingLetters] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mode: LeaveLetterMode =
    value.letter_source === 'upload'
      ? 'upload'
      : value.letter_source === 'outgoing_letter' || value.letter_source === 'incoming_letter'
        ? 'letter'
        : 'none';

  useEffect(() => {
    if (mode === 'letter' && letters.length === 0) {
      fetchLetters();
    }
  }, [mode]);

  const fetchLetters = async () => {
    setLoadingLetters(true);
    try {
      const res = await api.get('/leaves/available-letters');
      const list = res.data?.data ?? [];
      setLetters(Array.isArray(list) ? list : []);
    } catch {
      // handled by global interceptor
    } finally {
      setLoadingLetters(false);
    }
  };

  const handleModeChange = (nextMode: LeaveLetterMode) => {
    if (nextMode === 'none') {
      onChange({ letter_source: 'none', letter_ref_id: null, attachment: null, attachment_name: null });
    } else if (nextMode === 'upload') {
      onChange({
        letter_source: 'upload',
        letter_ref_id: null,
        attachment: value.letter_source === 'upload' ? value.attachment : null,
        attachment_name: value.letter_source === 'upload' ? value.attachment_name : null,
      });
    } else {
      onChange({
        letter_source:
          value.letter_source === 'outgoing_letter' || value.letter_source === 'incoming_letter'
            ? value.letter_source
            : 'outgoing_letter',
        letter_ref_id:
          value.letter_source === 'outgoing_letter' || value.letter_source === 'incoming_letter'
            ? value.letter_ref_id
            : null,
        attachment: null,
        attachment_name: null,
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Ukuran file maksimal 10 MB');
      e.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      const res = await api.post('/leaves/upload-attachment', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onChange({
        letter_source: 'upload',
        letter_ref_id: null,
        attachment: res.data?.url || null,
        attachment_name: res.data?.filename || file.name,
      });
      toast.success('File surat berhasil diunggah');
    } catch {
      // global interceptor already shows toast
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const selectedLetterKey =
    (value.letter_source === 'outgoing_letter' || value.letter_source === 'incoming_letter') &&
    value.letter_ref_id
      ? `${value.letter_source}:${value.letter_ref_id}`
      : '';

  const selectedLetter = letters.find((l) => `${l.source}:${l.id}` === selectedLetterKey);

  const handleLetterSelect = (val: string) => {
    if (!val) {
      onChange({ letter_source: 'outgoing_letter', letter_ref_id: null, attachment: null, attachment_name: null });
      return;
    }
    const [src, idStr] = val.split(':');
    const id = parseInt(idStr, 10);
    if ((src === 'outgoing_letter' || src === 'incoming_letter') && !Number.isNaN(id)) {
      onChange({
        letter_source: src,
        letter_ref_id: id,
        attachment: null,
        attachment_name: null,
      });
    }
  };

  return (
    <div className="space-y-2 rounded-[6px] border border-[var(--line-strong)] bg-[var(--subtle)]/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5">
          <Paperclip className="size-3.5 text-[var(--wa)]" />
          Sisipkan Surat / Dokumen Pendukung (Opsional)
        </Label>

        <div className="inline-flex rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] p-0.5 text-[11px]">
          {[
            { key: 'none' as const, label: 'Tanpa Surat' },
            { key: 'upload' as const, label: 'Upload File' },
            { key: 'letter' as const, label: 'Embed Surat' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleModeChange(tab.key)}
              className={`rounded-[4px] px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                mode === tab.key
                  ? 'bg-[var(--wa)] text-white'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'upload' && (
        <div className="space-y-2 pt-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
            onChange={handleFileChange}
            className="hidden"
          />

          {value.attachment ? (
            <div className="flex items-center justify-between gap-2 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="size-4 text-[var(--wa)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--ink)] truncate">
                    {value.attachment_name || value.attachment.split('/').pop()}
                  </div>
                  <a
                    href={getApiUrl(value.attachment)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--wa)] hover:underline"
                  >
                    Lihat / Unduh Lampiran <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-[var(--ink-3)] hover:text-[var(--danger)]"
                onClick={() =>
                  onChange({ letter_source: 'upload', letter_ref_id: null, attachment: null, attachment_name: null })
                }
                title="Hapus file"
              >
                <X className="size-3.5" />
              </Button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex flex-col items-center justify-center gap-1.5 rounded-[5px] border border-dashed border-[var(--line-strong)] bg-[var(--canvas)] px-4 py-4 text-center hover:border-[var(--wa)] hover:bg-[var(--wa-tint)]/30 transition-colors cursor-pointer disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="size-4 animate-spin text-[var(--wa)]" />
                  <span className="text-xs font-medium text-[var(--ink-2)]">Mengunggah dokumen...</span>
                </>
              ) : (
                <>
                  <Upload className="size-4 text-[var(--wa)]" />
                  <span className="text-xs font-medium text-[var(--ink)]">
                    Klik untuk unggah surat dokter / dokumen pendukung
                  </span>
                  <span className="text-[11px] text-[var(--ink-3)]">
                    Format PDF, JPG, PNG, DOC, DOCX (Maks. 10 MB)
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {mode === 'letter' && (
        <div className="space-y-2 pt-1">
          <SearchableSelect
            options={letters.map((l) => ({
              value: `${l.source}:${l.id}`,
              label: `[${l.source === 'outgoing_letter' ? 'Surat Keluar' : 'Surat Masuk'}] ${l.number} — ${l.subject}`,
            }))}
            value={selectedLetterKey}
            onValueChange={(val) => handleLetterSelect(val || '')}
            placeholder={loadingLetters ? 'Memuat daftar surat...' : '-- Pilih Surat dari Modul Persuratan --'}
            searchPlaceholder="Cari nomor surat atau perihal..."
            className="h-9 text-xs bg-[var(--canvas)]"
          />

          {selectedLetter && (
            <div className="flex items-center justify-between gap-2 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <Link2 className="size-4 text-[var(--wa)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--ink)] truncate">
                    {selectedLetter.number}
                  </div>
                  <div className="text-[11px] text-[var(--ink-3)] truncate">
                    {selectedLetter.subject}
                  </div>
                </div>
              </div>
              <a
                href={
                  selectedLetter.source === 'outgoing_letter'
                    ? `/admin/outgoing-letters/${selectedLetter.id}`
                    : `/admin/incoming-letters/${selectedLetter.id}`
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line-strong)] px-2 py-1 text-[11px] font-medium text-[var(--wa)] hover:bg-[var(--wa-tint)] shrink-0"
              >
                Buka <ExternalLink className="size-3" />
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface LeaveLetterBadgeProps {
  attachment?: string | null;
  letterSource?: string | null;
  letterRefId?: number | null;
  letterNumber?: string | null;
  letterSubject?: string | null;
  compact?: boolean;
}

export function LeaveLetterBadge({
  attachment,
  letterSource,
  letterRefId,
  letterNumber,
  letterSubject,
  compact = false,
}: LeaveLetterBadgeProps) {
  const isOutgoing = letterSource === 'outgoing_letter' && letterRefId;
  const isIncoming = letterSource === 'incoming_letter' && letterRefId;
  const hasUpload = Boolean(attachment) && (!letterSource || letterSource === 'upload' || letterSource === 'none');

  if (!isOutgoing && !isIncoming && !hasUpload) {
    return <span className="text-[var(--ink-3)] text-xs">-</span>;
  }

  if (isOutgoing || isIncoming) {
    const detailUrl = isOutgoing
      ? `/admin/outgoing-letters/${letterRefId}`
      : `/admin/incoming-letters/${letterRefId}`;
    const printUrl = isOutgoing ? `/admin/outgoing-letters/print/${letterRefId}` : null;
    const tag = isOutgoing ? 'Surat Keluar' : 'Surat Masuk';

    if (compact) {
      return (
        <a
          href={detailUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--wa)]/30 bg-[var(--wa-tint)] px-2 py-0.5 text-[11px] font-medium text-[var(--wa)] hover:underline max-w-[180px]"
          title={`${tag}: ${letterNumber || `#${letterRefId}`}${letterSubject ? ` — ${letterSubject}` : ''}`}
        >
          <Link2 className="size-3 shrink-0" />
          <span className="truncate">{letterNumber || `${tag} #${letterRefId}`}</span>
        </a>
      );
    }

    return (
      <div className="rounded-[5px] border border-[var(--line-strong)] bg-[var(--subtle)]/60 p-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-mono uppercase tracking-wider text-[var(--wa)] font-semibold">
            <Link2 className="size-3" /> Embed {tag}
          </span>
          <div className="flex items-center gap-1.5">
            {printUrl && (
              <a
                href={printUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line-strong)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--ink)]"
              >
                <Printer className="size-3" /> Cetak
              </a>
            )}
            <a
              href={detailUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--wa)] px-2 py-0.5 text-[11px] font-medium text-white hover:bg-[var(--wa-hover)]"
            >
              Lihat Surat <ExternalLink className="size-3" />
            </a>
          </div>
        </div>
        <div className="text-xs font-semibold text-[var(--ink)]">{letterNumber || `${tag} #${letterRefId}`}</div>
        {letterSubject && <div className="text-[11.5px] text-[var(--ink-2)]">{letterSubject}</div>}
      </div>
    );
  }

  // Uploaded file
  const fileUrl = getApiUrl(attachment!);
  const fileName = attachment!.split('/').pop() || 'Lampiran Surat';

  if (compact) {
    return (
      <a
        href={fileUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--line-strong)] bg-[var(--subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-2)] hover:text-[var(--wa)] hover:border-[var(--wa)]/40 max-w-[160px]"
        title={fileName}
      >
        <Paperclip className="size-3 shrink-0" />
        <span className="truncate">Lampiran File</span>
      </a>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-[5px] border border-[var(--line-strong)] bg-[var(--subtle)]/60 p-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <FileText className="size-4 text-[var(--wa)] shrink-0" />
        <div className="min-w-0">
          <div className="text-[10.5px] font-mono uppercase tracking-wider text-[var(--ink-3)]">Lampiran Upload</div>
          <div className="text-xs font-medium text-[var(--ink)] truncate">{fileName}</div>
        </div>
      </div>
      <a
        href={fileUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--wa)] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[var(--wa-hover)] shrink-0"
      >
        Buka File <ExternalLink className="size-3" />
      </a>
    </div>
  );
}
