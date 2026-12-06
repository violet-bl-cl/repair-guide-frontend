import { brandNames } from '@/constants/brand'

export const generalCustomerBrands = Object.values(brandNames)

export const generalCustomerDeviceTypes = [
  'Tablet',
  'Laptop',
  'Phone',
  'Headphone',
  'Speaker',
  'Desktop',
  'Etc',
] as const

export const commonGeneralCustomerIssues = [
  'Screen Replacement',
  'Battery Replacement',
  'Virus Removal',
] as const
