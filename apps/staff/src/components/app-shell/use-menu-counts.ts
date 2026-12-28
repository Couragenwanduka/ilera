import { useQuery } from '@tanstack/react-query'
import { request } from '@/lib/api'

export type MenuCounts = {
  /** Keyed by the menu item's path. A path that is not here has no count. */
  counts: Record<string, number>
  hospital: { departments: number; staff: number } | null
  /** The pharmacy window's hours, for pharmacists. Null when none are set. */
  window: PharmacyWindow | null
  /** For doctors: critical lab values they have not yet marked seen. */
  critical: CriticalResult[]
}

export type CriticalResult = { resultId: string; reference: string; patient: string; test: string; reportedAt: string }

export type PharmacyWindow = { place: string; opens: string; closes: string; nightCover: string | null; open: boolean }

/** What waits on each screen in the signed-in person's menu. */
const useMenuCounts = (enabled: boolean) =>
  useQuery({ queryKey: ['menu-counts'], queryFn: () => request<MenuCounts>('/menu-counts'), enabled, refetchInterval: 30_000 })

export default useMenuCounts
