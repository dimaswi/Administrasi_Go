export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number | null | undefined;
}

/**
 * Exports rows to UTF-8 BOM CSV (opens cleanly in Microsoft Excel with proper Indonesian characters).
 */
export function exportToExcelCSV<T>(
  filename: string,
  columns: ExportColumn<T>[],
  rows: T[]
) {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escapeCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCell(c.accessor(row))).join(',')
  );

  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Opens a clean print-ready HTML report window so users can print or Save as PDF directly.
 */
export function exportToPrintPDF<T>(
  title: string,
  subtitle: string,
  columns: ExportColumn<T>[],
  rows: T[]
) {
  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) return;

  const esc = (v: string | number | null | undefined) =>
    String(v ?? '-')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const thead = columns.map((c) => `<th>${esc(c.header)}</th>`).join('');
  const tbody = rows
    .map(
      (r) =>
        `<tr>${columns.map((c) => `<td>${esc(c.accessor(r))}</td>`).join('')}</tr>`
    )
    .join('');

  const printedAt = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  win.document.write(`<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    body { font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif; color: #181715; margin: 24px; font-size: 11.5px; }
    .header { border-bottom: 2px solid #0e6f56; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { margin: 0; font-size: 16px; color: #0e6f56; }
    .sub { margin: 3px 0 0; color: #54514a; font-size: 11px; }
    .meta { font-size: 10px; color: #858075; text-align: right; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #d4d0c5; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f7f6f2; font-weight: 700; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.03em; }
    tr:nth-child(even) td { background: #fbfaf7; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${esc(title)}</h1>
      <p class="sub">${esc(subtitle)}</p>
    </div>
    <div class="meta">Dicetak: ${esc(printedAt)}<br/>Total: ${rows.length} baris</div>
  </div>
  <table>
    <thead><tr>${thead}</tr></thead>
    <tbody>${tbody || `<tr><td colspan="${columns.length}" style="text-align:center;color:#858075;">Tidak ada data</td></tr>`}</tbody>
  </table>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
