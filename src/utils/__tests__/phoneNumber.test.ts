import { describe, expect, it } from 'vitest'
import { formatPhoneNumber } from '@/utils/phoneNumber'

describe('formatPhoneNumber', () => {
  it('formats digits progressively in 3-3-remaining groups', () => {
    expect(formatPhoneNumber('123')).toBe('123')
    expect(formatPhoneNumber('1234')).toBe('123-4')
    expect(formatPhoneNumber('1234567')).toBe('123-456-7')
    expect(formatPhoneNumber('123456789012')).toBe('123-456-789012')
  })

  it('normalizes previously formatted numeric values', () => {
    expect(formatPhoneNumber('123-456-789012')).toBe('123-456-789012')
  })

  it('leaves international or otherwise non-numeric input unchanged', () => {
    expect(formatPhoneNumber('+64123456789')).toBe('+64123456789')
  })
})
