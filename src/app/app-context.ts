import { useOutletContext } from "react-router-dom"

import type { AppData, Language } from "@/lib/socials-types"

export type AppContext = {
  data: AppData
  language: Language
  isAdmin: boolean
  reload: () => Promise<void>
  setLanguage: (language: Language) => void
}

export const initialData: AppData = {
  profile: null,
  profiles: [],
  partners: [],
  roleLabels: [],
  memberships: [],
  platforms: [],
  posts: [],
}

export function useAppContext() {
  return useOutletContext<AppContext>()
}
