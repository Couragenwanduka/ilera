

export type ModelCard = {
  model: string; version: string; name: string; kind: string; mode: 'LIVE' | 'SHADOW'; what: string; measuredBy: string; limits: string
}

export type ModelLine = { label: string; value: string }

export type ModelReport = { card: ModelCard; logged: number; measured: number; lines: ModelLine[] }

export type ResearchBuild = {
  builtAt: string; patients: number; leftOut: number
  /** Age or gender made coarser, and left out because their group stayed too small. */
  widened: number; tooRare: number; minGroup: number | null
  appointments: number; readings: number; stays: number
}

export type MlModel = { version: string; data: string; metrics: { brier?: number; ruleBrier?: number; auc?: number; news2Auc?: number; testAdmitted?: number } }

export type MlStatus = { state: 'OFF' | 'DOWN' | 'UP'; missed: MlModel | null; deterioration: MlModel | null }

export type ModelsOverview = { models: ModelReport[]; research: ResearchBuild | null; ml: MlStatus }

export type ModelRun = { logged: number; outcomes: number }
