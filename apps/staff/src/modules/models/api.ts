import { post, request } from '@/lib/api'
import type { ModelRun, ModelsOverview, ResearchBuild } from './types'

export const modelsApi = {
  models: () => request<ModelsOverview>('/admin/models'),
  runModels: () => post<ModelRun>('/admin/models/run'),
  rebuildResearch: () => post<ResearchBuild>('/admin/research/rebuild'),
}
