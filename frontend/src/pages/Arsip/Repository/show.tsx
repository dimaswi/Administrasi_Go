import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '@/layouts/admin-layout';
import { DetailCard, FormSection } from '@/components/ui/form-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FolderArchive, Edit, ExternalLink, Trash2 } from 'lucide-react';
import api, { getApiUrl } from '@/lib/api';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

export default function DocumentRepositoryShow() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission, isAdmin } = useAuth();
  const canEdit = isAdmin || hasPermission('document_repository.edit');
  const canDelete = isAdmin || hasPermission('document_repository.delete');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/document-repository/${id}`)
      .then((res) => setData(res.data))
      .catch(() => {
        toast.error('Dokumen tidak ditemukan');
        navigate('/arsip/repository');
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handleDelete = async () => {
    if (!confirm('Hapus dokumen ini dari arsip?')) return;
    try {
      await api.delete(`/document-repository/${id}`);
      toast.success('Dokumen dihapus');
      navigate('/arsip/repository');
    } catch {
      toast.error('Gagal menghapus dokumen');
    }
  };

  if (loading || !data) {
    return (
      <AdminLayout>
        <div className="p-8 text-center text-xs font-mono text-[var(--ink-3)]">Memuat detail dokumen...</div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <DetailCard
        title={data.title}
        subtitle={`${data.document_number || 'Tanpa Nomor'} • Versi v${data.version || '1.0'}`}
        icon={FolderArchive}
        onBack={() => navigate('/arsip/repository')}
        badges={
          <Badge variant="outline" className="font-mono bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25">
            {data.category}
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
                <ExternalLink className="size-3.5" /> Unduh / Buka Berkas
              </a>
            )}
            {canDelete && (
              <Button size="sm" variant="outline" className="h-8 rounded-[5px] text-xs gap-1.5 text-[var(--danger)]" onClick={handleDelete}>
                <Trash2 className="size-3.5" /> Hapus
              </Button>
            )}
            {canEdit && (
              <Button size="sm" className="h-8 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-xs font-semibold gap-1.5" onClick={() => navigate(`/arsip/repository/${id}/edit`)}>
                <Edit className="size-3.5" /> Edit
              </Button>
            )}
          </div>
        }
      >
        <FormSection
          title="Metadata Dokumen"
          description="Informasi pengarsipan, unit pemilik, versi, dan tanggal mulai berlaku"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Nomor Dokumen</div>
              <div className="font-mono font-semibold text-[13px] text-[var(--ink)] mt-0.5">{data.document_number || '-'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Kategori</div>
              <div className="font-semibold text-[var(--ink)] mt-0.5">{data.category}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Unit Terkait</div>
              <div className="font-medium text-[var(--ink)] mt-0.5">{data.org_unit_name || 'Umum / Seluruh Unit'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Versi</div>
              <div className="font-mono text-[var(--ink)] mt-0.5">v{data.version || '1.0'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Tanggal Berlaku</div>
              <div className="font-mono text-[var(--ink)] mt-0.5">{data.effective_date || '-'}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Diunggah Oleh</div>
              <div className="font-medium text-[var(--ink)] mt-0.5">{data.uploader_name || '-'}</div>
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Ringkasan & Lampiran Berkas"
          description="Penjelasan isi dokumen serta berkas digital yang tersimpan di server"
        >
          <div className="space-y-3 text-xs">
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Deskripsi</div>
              <p className="text-[var(--ink-2)] whitespace-pre-wrap mt-0.5">{data.description || 'Tidak ada ringkasan tambahan.'}</p>
            </div>
            <div>
              <div className="text-[11px] text-[var(--ink-3)]">Nama Berkas</div>
              <div className="font-mono text-[var(--ink)] mt-0.5">{data.file_name || 'Belum ada berkas terlampir'}</div>
            </div>
          </div>
        </FormSection>
      </DetailCard>
    </AdminLayout>
  );
}
