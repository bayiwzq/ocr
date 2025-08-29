import { useEffect } from 'react';

interface UsePasteOptions {
  onPaste: (files: File[]) => void;
}

export function usePaste({ onPaste }: UsePasteOptions) {
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (e.clipboardData?.items) {
        const files: File[] = [];
        for (let i = 0, len = e.clipboardData.items.length; i < len; i++) {
          const item = e.clipboardData.items[i];
          if (item.kind === 'file') {
            const pasteFile = item.getAsFile();
            if (pasteFile) {
              files.push(pasteFile);
            }
          }
        }
        if (files.length) {
          onPaste?.(files);
        }
      }
    };

    document.addEventListener('paste', handlePaste);
    
    return () => {
      document.removeEventListener('paste', handlePaste);
    };
  }, [onPaste]);
} 