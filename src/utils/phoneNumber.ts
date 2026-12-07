export function formatPhoneNumber(value: string): string {
  if (!/^[\d-]*$/.test(value)) return value

  const digits = value.replace(/-/g, '')
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
}
