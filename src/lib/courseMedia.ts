import { backendApi } from '@/lib/backendApi';
import { uploadToPresignedUrl } from '@/lib/http';

const COVER_CACHE_KEY = 'merp_course_covers_v1';

export function getCachedCourseCover(courseId: string): string | null {
  try {
    const raw = localStorage.getItem(COVER_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[courseId] || null;
  } catch {
    return null;
  }
}

export function setCachedCourseCover(courseId: string, url: string): void {
  try {
    const raw = localStorage.getItem(COVER_CACHE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[courseId] = url;
    localStorage.setItem(COVER_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export async function uploadCourseCoverImage(
  courseId: string,
  file: File,
  onProgress?: (pct: number) => void,
): Promise<string> {
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(file.name);
  if (!isImage) {
    throw new Error('Please choose a valid image file (PNG, JPG, or WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Course cover image must be 10 MB or smaller.');
  }

  const presigned = await backendApi.storageVault.presign({
    filename: file.name,
    mimeType: file.type || 'image/jpeg',
    sizeBytes: file.size,
    folderPath: '/course-covers',
  });
  await uploadToPresignedUrl(presigned.uploadUrl, file, onProgress);
  await backendApi.storageVault.confirm(presigned.storageObjectId, file.size);

  let coverUrl = '';
  try {
    const dl = await backendApi.storageVault.getDownloadUrl(presigned.storageObjectId);
    coverUrl = dl.url;
  } catch {
    coverUrl = URL.createObjectURL(file);
  }

  setCachedCourseCover(courseId, coverUrl);

  try {
    await backendApi.courses.update(courseId, { thumbnailUrl: coverUrl });
  } catch {
    // Keep cached cover URL if backend course update route is not enabled yet
  }

  return coverUrl;
}
