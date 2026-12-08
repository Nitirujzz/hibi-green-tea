// Storage for Wish Wall drawings.
// Uses the database (Prisma) when DATABASE_URL is set; otherwise keeps drawings
// in memory so the activity can be tried locally without a database.

import { prisma } from '@/lib/prisma'

export type WallDrawingRecord = {
  id: string
  shape: string
  color: string
  image: string
  name: string | null
  createdAt: string
}

type NewDrawing = {
  shape: string
  color: string
  image: string
  name: string | null
}

const useDatabase = Boolean(process.env.DATABASE_URL)

type MemoryRow = WallDrawingRecord & { hidden: boolean }
const memory = globalThis as unknown as { __wallDrawings?: MemoryRow[] }
function memoryRows() {
  if (!memory.__wallDrawings) memory.__wallDrawings = []
  return memory.__wallDrawings
}

function toRecord(row: {
  id: string
  shape: string
  color: string
  image: string
  name: string | null
  createdAt: Date | string
}): WallDrawingRecord {
  return {
    id: row.id,
    shape: row.shape,
    color: row.color,
    image: row.image,
    name: row.name,
    createdAt: new Date(row.createdAt).toISOString(),
  }
}

/** Drawings created after `since` (oldest first), or the latest `limit` drawings. */
export async function listDrawings(since: Date | null, limit: number) {
  if (useDatabase) {
    const rows = await prisma.wallDrawing.findMany({
      where: { hidden: false, ...(since ? { createdAt: { gt: since } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
    return rows.reverse().map(toRecord)
  }
  return memoryRows()
    .filter((r) => !r.hidden && (!since || new Date(r.createdAt) > since))
    .slice(-limit)
    .map(toRecord)
}

export async function createDrawing(input: NewDrawing) {
  if (useDatabase) {
    const row = await prisma.wallDrawing.create({ data: input })
    return toRecord(row)
  }
  const row: MemoryRow = {
    ...input,
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    hidden: false,
  }
  memoryRows().push(row)
  return toRecord(row)
}

export async function hideDrawing(id: string) {
  if (useDatabase) {
    await prisma.wallDrawing.update({ where: { id }, data: { hidden: true } })
    return
  }
  const row = memoryRows().find((r) => r.id === id)
  if (row) row.hidden = true
}

/** IDs hidden by staff, so open wall screens can remove them. */
export async function listHiddenIds(limit: number) {
  if (useDatabase) {
    const rows = await prisma.wallDrawing.findMany({
      where: { hidden: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true },
    })
    return rows.map((r) => r.id)
  }
  return memoryRows()
    .filter((r) => r.hidden)
    .slice(-limit)
    .map((r) => r.id)
}
