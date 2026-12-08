export const CUSTOMER_LABEL_DPI = 200
export const CUSTOMER_LABEL_MM_TO_DOTS = CUSTOMER_LABEL_DPI / 25.4
export const CUSTOMER_LABEL_W = Math.round(50 * CUSTOMER_LABEL_MM_TO_DOTS)
export const CUSTOMER_LABEL_H = Math.round(20 * CUSTOMER_LABEL_MM_TO_DOTS)
export const CUSTOMER_LABEL_MARGIN = 10

export interface CustomerLabelForm {
  jobNumber: string
  customerName: string
  phoneNumber: string
  textSize: number
  model: string
  issues: string
  createdDate: string
  bookNumber: string
  copies: number
  chunk: number
  invert: boolean
}
