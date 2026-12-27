/** Hand a file over: to the share sheet on a phone, which is where pictures go to the photos, and as a download elsewhere. False when someone changed their mind. */
export async function hand(file: File): Promise<boolean> {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}
export const keep = (picture: Blob, name: string): Promise<boolean> => hand(new File([picture], name, { type: 'image/png' }));
