'use client'

import { useEffect, useRef } from 'react'
import makeQrMatrix from '../wall/qrcode'
import type { ShopType } from './rules'

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

/** Calls our API. Throws ApiError with a Thai message that can be shown as is. */
export async function api<T>(path: string, body?: object, headers: Record<string, string> = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/yaan/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { ...headers, 'Content-Type': 'application/json' } : headers,
      body: body && JSON.stringify(body),
      cache: 'no-store',
    })
  } catch {
    throw new ApiError('ไม่มีสัญญาณอินเทอร์เน็ต ลองอีกครั้ง', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error || 'ระบบขัดข้อง ลองอีกครั้ง', res.status)
  return data as T
}

export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : 'ระบบขัดข้อง ลองอีกครั้ง')

export function Qr({ text }: { text: string }) {
  const m = makeQrMatrix(text)
  const path = m.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join('')
  return (
    <svg viewBox={`-2 -2 ${m.length + 4} ${m.length + 4}`} role="img" aria-label="QR ของบัตรนี้" shapeRendering="crispEdges">
      <path d={path} fill="#17261e" />
    </svg>
  )
}

const PATHS: Record<ShopType, string> = {
  cafe: 'M6 9h12l-1.5 11h-9zM5 9h14M12 9l1.5-6H17',
  food: 'M4 11h16a8 8 0 0 1-16 0zM8 21h8M9 7c0-2 1.5-2 1.5-4M14 7c0-2 1.5-2 1.5-4',
  sweet: 'M5 12h14l-2 8H7zM5 12c0-4 3-4 4-6 1-2 5-2 6 0 1 2 4 2 4 6M12 4V2',
  ice: 'M8 11l4 11 4-11M6.5 11h11M7 11a5 5 0 1 1 10 0',
  snack: 'M3 16c0-7 4-11 9-11s9 4 9 11c-2 1-4 1-5-1l-1-3M3 16c2 1 4 1 5-1l1-3M8 15h8M9 12c1-2 5-2 6 0',
}
export function ShopIcon({ type }: { type: ShopType }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[type]} />
    </svg>
  )
}

export function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return <dialog ref={ref} onClose={onClose}>{children}</dialog>
}
