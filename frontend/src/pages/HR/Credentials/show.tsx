import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { DetailCard, FormSection } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ShieldAlert, Edit, ExternalLink, Trash2 } from 'lucide-react';
import api, { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

export default function CredentialShow() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission, isAdmin } = useAuth();
  const canEdit = isAdmin || hasPermission('credential.edit');
  const canDelete = isAdmin || hasPermission('credential.delete');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/employee-credentials/${id}`)
      .then((res) => setData(res.data))
      .catch(() => {
        toast.error('Dokumen tidak ditemukan');
        navigate('/hr/credentials');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handleDelete = async () => {
    if (!confirm('Hapus dokumen ini?')) return;
    try {
      await api.delete(`/employee-credentials/${id}`);
      toast.success('Dokumen dihapus');
      navigate('/hr/credentials');
    } catch {
      toast.error('Gagal menghapus dokumen');
    }
  };

  if (loading || !data) {
    return (
      <HrLayout>
        <div className="p-8 text-center text-xs font-mono text-[var(--ink-3)]">Memuat detail dokumen...</div>
      </HrLayout>
    );
  }

  return (
    <HrLayout>
      <DetailCard
        title={`${data.credential_type} — ${data.employee_name}`}
        subtitle={`No. ${data.document_number} • ${data.position || 'Pegawai'}`}
        icon={ShieldAlert}
        onBack={() => navigate('/hr/credentials')}
        badges={
          <Badge variant="outline" className="font-mono bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25">
            {data.credential_type}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            {data.file_path && (
              <a
                href={getApiUrl(data.file_path)}
                target="_blank"
                rel="noreferrer"
                className="h-8 px-3 rounded-[5px] border border-[var(--line-strong)] bg-[var(--canvas)] hover:bg-[var(--hover)] text-xs font-medium inline-flex items-center gap-1.5 text-[var(--ink)]"
              >
                <ExternalLink className="size-3.5" /> Lihat Berkas
              </a>
            )}
            {canDelete && (
              <Button size="sm" variant="outline" className="h-8 rounded-[5px] text-xs gap-1.5 text-[var(--danger)]" onClick={handleDelete}>
                <Trash2 className="size-3.5" /> Hapus
              </Button>
            )}
            {canEdit && (
              <Button size="sm" className="h-8 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-xs font-semibold gap-1.5" onClick={() => navigate(`/hr/credentials/${id}/edit`)}>
                <Edit className="size-3.5" /> Edit
              </Button>
            )}
          </div>
        }
      >
        <FormSection
          title="Informasi Dokumen & Pemilik"
          description="Detail kepemilikan pegawai, nomor registrasi, dan lembaga penerbit resmi"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Nama Pegawai</div>
              <div className="font-semibold text-[13px] text-[var(--ink)] mt-0.5">{data.employee_name}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">NIP / Jabatan</div>
              <div className="font-medium text-[var(--ink)] mt-0.5 font-mono">{data.nip || '-'} • {data.position || '-'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Nomor Dokumen</div>
              <div className="font-semibold font-mono text-[13px] text-[var(--ink)] mt-0.5">{data.document_number}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Lembaga Penerbit</div>
              <div className="font-medium text-[var(--ink)] mt-0.5">{data.issuer || '-'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Tanggal Terbit</div>
              <div className="font-mono text-[var(--ink)] mt-0.5">{data.issue_date || '-'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Berlaku Sampai</div>
              <div className="font-mono font-semibold text-[var(--ink)] mt-0.5">{data.expiry_date || 'Seumur Hidup'}</div>
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Catatan & Status Masa Berlaku"
          description="Keterangan tambahan dan perhitungan sisa hari berlaku dokumen"
        >
          <div className="text-xs space-y-2">
            <div>
              <span className="text-[11px] text-[var(--ink-3)] block">Sisa Masa Berlaku</span>
              <span className="font-mono font-semibold text-[var(--ink)]">
                {data.days_remaining === null || data.days_remaining === undefined
                  ? 'Seumur Hidup'
                  : data.days_remaining < 0
                  ? `Kedaluwarsa ${Math.abs(data.days_remaining)} hari lalu`
                  : `${data.days_remaining} hari lagi`}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[var(--ink-3)] block">Catatan</span>
              <p className="text-[var(--ink-2)] whitespace-pre-wrap mt-0.5">{data.notes || '-'}</p>
            </div>
          </div>
        </FormSection>
      </DetailCard>
    </HrLayout>
  );
}
