export type PartsSearchQuery = {
  page: number
  pageSize: number
  brand?: string
  name?: string
  model?: string
  partId?: number // new
}
