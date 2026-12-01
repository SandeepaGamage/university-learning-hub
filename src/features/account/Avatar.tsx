import { useState } from 'react'
import { useAuth } from '@/features/auth/auth'
import { initials, useAvatarUrl } from './account'

/** The signed-in student's picture, or their initials when they have none. */
export function Avatar({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const { session, profile } = useAuth()
  const url = useAvatarUrl()
  const [broken, setBroken] = useState<string | null>(null)
  const box = size === 'lg' ? 'h-20 w-20 text-2xl' : 'h-6 w-6 text-xs'
  if (url && broken !== url) return <img src={url} alt="" className={`${box} shrink-0 rounded-full object-cover`} onError={() => setBroken(url)} />
  return (
    <span className={`${box} grid shrink-0 place-items-center rounded-full bg-accent-600 font-bold text-white`} aria-hidden="true">
      {size === 'lg' ? initials(profile?.display_name ?? '', session?.user.email) : initials(profile?.display_name ?? '', session?.user.email)[0]}
    </span>
  )
}
