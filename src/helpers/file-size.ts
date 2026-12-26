const KB = 1024;

/** 48 KB, or 2.4 MB. */
export const sizeInWords = (bytes: number): string =>
  bytes < KB * KB
    ? `${Math.max(1, Math.round(bytes / KB))} KB`
    : `${(bytes / KB / KB).toFixed(1)} MB`;
