import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HrLayout from '@/layouts/hr-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IndexPage } from '@/components/ui/index-page';
import { Award, UserCheck, Eye } from 'lucide-react';
import api from '@/lib/api';

interface MyReview {
  id: number;
  period_name: string;
  reviewer_name: string | null;
  status: string;
  status_label: string;
  self_score: number | null;
  final_score: number | null;
  final_grade: string | null;
}

export default function MyPerformanceIndex() {
  const navigate = useNavigate();
  const [data, setData] = useState<MyReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  useEffect(() => {
    setLoading(true);
    api
      .get('/performance-reviews?scope=mine')
      .then((res) => setData(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = data.filter(
    (item) =>
      (item.period_name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (item.reviewer_name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (item.status_label?.toLowerCase() || '').includes(searchTerm.toLowerCase())
  );

  const total = filtered.length;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(page, lastPage);
  const paginated = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const renderStatus = (status: string) => {
    if (status === 'draft' || status === 'self_review') {
      return (
        <Badge variant="outline" className="bg-[var(--warn-tint)] text-[var(--warn-ink)] border-[var(--warn-ink)]/25">
          Perlu Isi Self Review
        </Badge>
      );
    }
    if (status === 'manager_review' || status === 'calibration') {
      return (
        <Badge variant="outline" className="bg-[var(--staff-tint)] text-[var(--staff-ink)] border-[var(--staff-ink)]/25">
          Menunggu Evaluasi Atasan
        </Badge>
      );
    }
    if (status === 'completed') {
      return (
        <Badge variant="outline" className="bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25">
          Selesai
        </Badge>
      );
    }
    return <Badge variant="outline">{status}</Badge>;
  };

  const columns = [
    {
      key: 'period_name',
      label: 'Periode Penilaian',
      render: (item: MyReview) => (
        <span className="font-semibold text-[var(--ink)] whitespace-nowrap">{item.period_name}</span>
      ),
    },
    {
      key: 'reviewer_name',
      label: 'Penilai / Atasan',
      render: (item: MyReview) => (
        <span className="text-[var(--ink-2)] whitespace-nowrap">{item.reviewer_name || '-'}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status Anda',
      render: (item: MyReview) => renderStatus(item.status),
    },
    {
      key: 'self_score',
      label: 'Skor Mandiri',
      className: 'text-center',
      render: (item: MyReview) => (
        <span className="font-mono font-semibold text-[var(--ink)]">
          {item.self_score !== null ? item.self_score : '-'}
        </span>
      ),
    },
    {
      key: 'final_score',
      label: 'Hasil Akhir',
      className: 'text-center',
      render: (item: MyReview) =>
        item.status === 'completed' && item.final_score !== null ? (
          <Badge variant="outline" className="bg-[var(--wa-tint)] text-[var(--wa)] border-[var(--wa)]/25 font-mono">
            {item.final_score} {item.final_grade ? `(${item.final_grade})` : ''}
          </Badge>
        ) : (
          <span className="text-[11.5px] text-[var(--ink-3)]">Menunggu finalisasi</span>
        ),
    },
    {
      key: 'actions',
      label: 'Aksi',
      sortable: false,
      className: 'text-right',
      render: (item: MyReview) => {
        const needsSelfReview = item.status === 'draft' || item.status === 'self_review';
        return needsSelfReview ? (
          <Button
            size="sm"
            onClick={() => navigate(`/hr/my-performance/${item.id}`)}
            className="h-7 px-2.5 rounded-[5px] bg-[var(--wa)] hover:bg-[var(--wa-hover)] text-white text-[11.5px] font-semibold gap-1.5"
          >
            <UserCheck className="size-3.5" /> Isi Self Review
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/hr/my-performance/${item.id}`)}
            className="h-7 px-2.5 rounded-[5px] text-[11.5px] gap-1.5"
          >
            <Eye className="size-3.5" /> Lihat Hasil
          </Button>
        );
      },
    },
  ];

  return (
    <HrLayout>
      <IndexPage
        title="Penilaian Kinerja Saya"
        description="Isi evaluasi mandiri (Self Review) dan pantau hasil penilaian kinerja Anda pada setiap periode"
        data={paginated}
        columns={columns}
        pagination={{
          current_page: safePage,
          last_page: lastPage,
          per_page: perPage,
          total,
        }}
        onPageChange={setPage}
        onPerPageChange={(pp) => {
          setPerPage(pp);
          setPage(1);
        }}
        searchValue={searchTerm}
        searchPlaceholder="Cari periode atau nama penilai..."
        onSearchChange={(v) => {
          setSearchTerm(v);
          setPage(1);
        }}
        emptyMessage="Belum ada sesi penilaian kinerja untuk Anda"
        emptyIcon={Award}
        isLoading={loading}
      />
    </HrLayout>
  );
}
