import type { ReactNode } from 'react';
import type { BookPageImageManifest } from '@shared/types';

interface WebGLFlipbookProps {
  manifest: BookPageImageManifest;
  title: string;
  pdfUrl: string;
  initialPage?: number;
  onPageChange?: (page: number, totalPages: number) => void;
  extraToolbarSlot?: ReactNode;
}

export function WebGLFlipbook(_props: WebGLFlipbookProps) {
  return (
    <div className="flex h-full items-center justify-center text-stone-400">
      <p>Reader sedang dalam pengembangan</p>
    </div>
  );
}

export default WebGLFlipbook;
