import { useState } from 'react'
import { useWards } from './use-ward'

/** The ward a nurse is looking at: their pick, else Ward 2, else the first ward. */
export const useWardPick = () => {
  const wards = useWards()
  const [picked, setPicked] = useState<string | null>(null)
  const id = picked ?? wards.data?.find((w) => w.code === 'W2')?.id ?? wards.data?.[0]?.id ?? null
  return { wards, id, setId: setPicked }
}
