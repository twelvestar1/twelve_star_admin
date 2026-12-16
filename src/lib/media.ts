import { apiUpload } from './api'

export async function uploadAdminImage(
  file: File,
  category: 'resources' | 'career_guides' | 'spotlights',
): Promise<string> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('category', category)
  const res = await apiUpload<{ key: string; url: string | null }>(
    '/admin/media',
    fd,
  )
  if (!res.url) throw new Error('Upload succeeded but no URL returned')
  return res.url
}
