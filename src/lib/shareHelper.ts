export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function saveOrShareBlob(params: {
  blob: Blob;
  filename: string;
  title: string;
  mode: 'download' | 'share';
}): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { blob, filename, title, mode } = params;

  if (mode === 'share' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;

      if (canShareFiles) {
        await navigator.share({
          files: [file],
          title,
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to direct download when native file sharing isn't supported
    }
  }

  triggerBlobDownload(blob, filename);
  return 'downloaded';
}

export function buildSafeFilename(
  athleteName: string,
  year: number,
  suffix: string,
  ext: string
): string {
  const safeName =
    athleteName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'athlete';
  return `year-in-motion-${year}-${safeName}-${suffix}.${ext}`;
}
