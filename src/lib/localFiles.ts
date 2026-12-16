export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

export const PROFILE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'

const PROFILE_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

function mimeForLocalFile(file: File): string | null {
  if (file.type.trim()) return file.type.trim()
  const ext = file.name.split('.').pop()?.toLowerCase()
  return ext ? (EXT_TO_MIME[ext] ?? null) : null
}

export function validateProfileImage(file: File): string | null {
  if (file.size > MAX_UPLOAD_BYTES) return 'Image is too large (max 5MB).'
  const mime = mimeForLocalFile(file)
  if (!mime || !PROFILE_IMAGE_MIMES.has(mime)) {
    return 'Use a JPEG, PNG, or WebP image.'
  }
  return null
}

export function previewUrlForFile(file: File): string {
  return URL.createObjectURL(file)
}

export function revokePreviewUrl(url: string | null | undefined) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
}
