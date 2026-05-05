import type { ReactNode } from 'react';

interface PdfFlipbookProps {
  pdfUrl: string;
  pdfData?: ArrayBuffer | Uint8Array;
  title: string;
  expectedPageCount?: number;
  onShare?: () => void;
  initialPage?: number;
  onPageChange?: (page: number, totalPages: number) => void;
  extraToolbarSlot?: ReactNode;
}

export function PdfFlipbook(_props: PdfFlipbookProps) {
  return (
    <div className="flex h-full items-center justify-center text-stone-400">
      <p>Reader sedang dalam pengembangan</p>
    </div>
  );
}
