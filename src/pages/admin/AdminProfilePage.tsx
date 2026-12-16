import { useCallback, useEffect, useRef, useState } from 'react'
import { AppShell } from '../../components/layout/AppShell'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { PageHeader } from '../../components/ui/PageHeader'
import { toast } from '../../components/ui/Toast'
import { ApiError, api, apiUpload } from '../../lib/api'
import {
  PROFILE_IMAGE_ACCEPT,
  previewUrlForFile,
  revokePreviewUrl,
  validateProfileImage,
} from '../../lib/localFiles'
import { roleLabel } from '../../lib/roles'

type MePayload = {
  user: {
    id: string
    username: string
    email: string
    role: string
    status: string
    emailVerifiedAt?: string | null
    createdAt?: string
  }
  profile: { privileges?: string[] } | null
  pictureUrl: string | null
}

export function AdminProfilePage() {
  const [data, setData] = useState<MePayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null)
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const pendingPhotoUrlRef = useRef<string | null>(null)
  pendingPhotoUrlRef.current = pendingPhotoUrl

  const load = useCallback(async () => {
    try {
      const res = await api<MePayload>('/admin/me')
      setData(res)
      setError(null)
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load your profile.',
      )
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    return () => revokePreviewUrl(pendingPhotoUrlRef.current)
  }, [])

  function onPickPicture(file: File | undefined) {
    if (!file) return
    const problem = validateProfileImage(file)
    if (problem) {
      toast.error(problem)
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    revokePreviewUrl(pendingPhotoUrl)
    setPendingPhoto(file)
    setPendingPhotoUrl(previewUrlForFile(file))
    if (fileRef.current) fileRef.current.value = ''
  }

  async function onSavePhoto() {
    if (!pendingPhoto) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', pendingPhoto)
      const res = await apiUpload<{ pictureUrl: string }>(
        '/me/profile/picture',
        fd,
      )
      setData((prev) =>
        prev ? { ...prev, pictureUrl: res.pictureUrl } : prev,
      )
      revokePreviewUrl(pendingPhotoUrl)
      setPendingPhoto(null)
      setPendingPhotoUrl(null)
      toast.success('Profile photo updated.')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Upload failed.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <AppShell>
      <PageHeader
        title="My profile"
        description="Your staff account details and photo."
      />

      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {!data ? (
        <p className="mt-8 text-ink-muted">Loading…</p>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <div className="flex flex-col items-start gap-3">
            <Avatar
              src={pendingPhotoUrl ?? data.pictureUrl}
              name={data.user.username}
              size="lg"
            />
            <input
              ref={fileRef}
              type="file"
              accept={PROFILE_IMAGE_ACCEPT}
              className="hidden"
              onChange={(e) => onPickPicture(e.target.files?.[0])}
            />
            <Button
              type="button"
              variant="secondary"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              Choose photo
            </Button>
            {pendingPhoto ? (
              <Button
                type="button"
                disabled={uploading}
                onClick={() => void onSavePhoto()}
              >
                {uploading ? 'Uploading…' : 'Save photo'}
              </Button>
            ) : null}
            <p className="text-xs text-ink-muted">
              JPEG, PNG or WebP · max 5MB. The photo uploads when you save.
            </p>
          </div>

          <div>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-ink-muted">Username</dt>
                <dd className="font-medium text-ink">@{data.user.username}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Role</dt>
                <dd className="font-medium text-ink">
                  {roleLabel(data.user.role as 'admin')}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">Email</dt>
                <dd className="font-medium text-ink">{data.user.email}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Status</dt>
                <dd>
                  <Chip
                    tone={data.user.status === 'active' ? 'success' : 'danger'}
                  >
                    {data.user.status}
                  </Chip>
                </dd>
              </div>
            </dl>

            {data.profile?.privileges && data.user.role === 'moderator' ? (
              <div className="mt-8">
                <h2 className="text-sm font-semibold text-ink">Privileges</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {data.profile.privileges.length === 0 ? (
                    <li className="text-sm text-ink-muted">None granted</li>
                  ) : (
                    data.profile.privileges.map((p) => (
                      <li key={p}>
                        <Chip tone="neutral">{p}</Chip>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            ) : data.user.role === 'admin' ? (
              <p className="mt-8 text-sm text-ink-muted">
                Full admin access — all privileges apply.
              </p>
            ) : null}
          </div>
        </div>
      )}
    </AppShell>
  )
}
