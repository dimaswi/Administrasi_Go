import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileText, ZoomIn, ZoomOut, RotateCcw, ExternalLink, X } from 'lucide-react';

interface LetterFilePreviewProps {
    previewUrl: string | null;
    fileName?: string;
    fileType?: string;
    isExistingFile?: boolean;
    onClearFile?: () => void;
    className?: string;
}

export function LetterFilePreview({
    previewUrl,
    fileName,
    fileType,
    isExistingFile = false,
    onClearFile,
    className = 'lg:col-span-7',
}: LetterFilePreviewProps) {
    const [previewScale, setPreviewScale] = useState(1);

    const lowerName = (fileName || previewUrl || '').toLowerCase();
    const isPdf = fileType === 'application/pdf' || lowerName.endsWith('.pdf');
    const isImage =
        (fileType ? fileType.startsWith('image/') : false) ||
        /\.(jpg|jpeg|png|webp|gif|bmp)(\?.*)?$/i.test(lowerName);

    return (
        <div className={`flex flex-col bg-neutral-100/80 dark:bg-neutral-900/50 min-h-0 ${className}`}>
            <div className="border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-2 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider font-mono shrink-0">
                        Pratinjau Surat
                    </span>
                    {fileName && (
                        <span className="text-[11px] font-mono text-neutral-500 truncate border-l border-neutral-200 dark:border-neutral-800 pl-2">
                            {isExistingFile ? `Tersimpan: ${fileName}` : fileName}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400 shrink-0">
                    {previewUrl && isImage && (
                        <>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 rounded-none text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
                                onClick={() => setPreviewScale((s) => Math.max(0.25, Number((s - 0.15).toFixed(2))))}
                                title="Perkecil"
                            >
                                <ZoomOut className="h-3.5 w-3.5" />
                            </Button>
                            <span className="text-xs font-mono w-10 text-center">
                                {Math.round(previewScale * 100)}%
                            </span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 rounded-none text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
                                onClick={() => setPreviewScale((s) => Math.min(2.5, Number((s + 0.15).toFixed(2))))}
                                title="Perbesar"
                            >
                                <ZoomIn className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 rounded-none text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white border-l border-neutral-200 dark:border-neutral-800 pl-1"
                                onClick={() => setPreviewScale(1)}
                                title="Reset Zoom"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                        </>
                    )}
                    {previewUrl && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 rounded-none text-xs font-mono text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white gap-1"
                            onClick={() => window.open(previewUrl, '_blank')}
                            title="Buka di Tab Baru"
                        >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Buka</span>
                        </Button>
                    )}
                    {previewUrl && !isExistingFile && onClearFile && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 rounded-none text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            onClick={() => {
                                setPreviewScale(1);
                                onClearFile();
                            }}
                            title="Hapus file terpilih"
                        >
                            <X className="h-3.5 w-3.5" />
                        </Button>
                    )}
                </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 md:p-6 flex justify-center custom-scrollbar">
                {previewUrl ? (
                    isPdf ? (
                        <iframe
                            src={previewUrl}
                            title="Pratinjau Surat Masuk"
                            className="w-full h-full min-h-[520px] border border-neutral-200 dark:border-neutral-800 bg-white"
                        />
                    ) : isImage ? (
                        <div className="w-full flex justify-center items-start">
                            <img
                                src={previewUrl}
                                alt="Pratinjau Surat Masuk"
                                style={{
                                    transform: `scale(${previewScale})`,
                                    transformOrigin: 'top center',
                                }}
                                className="max-w-full h-auto border border-neutral-200 dark:border-neutral-800 bg-white shadow-sm transition-transform"
                            />
                        </div>
                    ) : (
                        <div className="text-neutral-500 flex items-center justify-center h-full min-h-[300px]">
                            <div className="text-center font-mono text-xs space-y-2">
                                <FileText className="w-10 h-10 mx-auto text-neutral-400" />
                                <p>Pratinjau langsung tidak tersedia untuk format ini.</p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="rounded-none text-xs"
                                    onClick={() => window.open(previewUrl, '_blank')}
                                >
                                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                                    Buka Berkas
                                </Button>
                            </div>
                        </div>
                    )
                ) : (
                    <div className="text-neutral-400 flex items-center justify-center h-full min-h-[300px]">
                        <div className="text-center font-mono text-xs">
                            <FileText className="w-10 h-10 mx-auto text-neutral-300 dark:text-neutral-700 mb-2" />
                            <p>Unggah file scan surat (PDF / Gambar) untuk melihat pratinjau.</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
