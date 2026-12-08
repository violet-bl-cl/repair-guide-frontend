import {
  CUSTOMER_LABEL_H,
  CUSTOMER_LABEL_MARGIN,
  CUSTOMER_LABEL_W,
  type CustomerLabelForm,
} from './customerLabelSetup'

const FONT = '"IBM Plex Sans", "Helvetica Neue", Arial, "DejaVu Sans", sans-serif'
const enc = new TextEncoder()

export interface RenderedCustomerLabel {
  dark: Uint8Array
  warnings: string[]
}

function clean(value: string) {
  return value.replace(/[\r\n]/g, ' ').trim() || '—'
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = clean(text).split(/\s+/)
  const lines: string[] = []
  let line = ''
  let truncated = false

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate
      continue
    }

    lines.push(line)
    if (lines.length === maxLines) {
      truncated = true
      break
    }
    line = word
  }

  if (!truncated && line) lines.push(line)
  if (truncated) {
    let finalLine = lines[maxLines - 1] ?? ''
    while (finalLine && ctx.measureText(`${finalLine}…`).width > maxWidth) {
      finalLine = finalLine.slice(0, -1)
    }
    lines[maxLines - 1] = `${finalLine}…`
  }

  return { lines, truncated }
}

export function renderCustomerLabel(
  canvas: HTMLCanvasElement,
  form: CustomerLabelForm,
  logo: HTMLImageElement | null,
): RenderedCustomerLabel {
  canvas.width = CUSTOMER_LABEL_W
  canvas.height = CUSTOMER_LABEL_H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Could not render the customer label preview.')

  const warnings: string[] = []
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, CUSTOMER_LABEL_W, CUSTOMER_LABEL_H)
  ctx.fillStyle = '#000'
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'

  if (logo?.complete && logo.naturalWidth > 0) {
    ctx.drawImage(logo, CUSTOMER_LABEL_MARGIN - 3, 1, 54, 54)
  } else {
    warnings.push('The company logo is still loading.')
  }

  const headerX = 70
  const rightEdge = CUSTOMER_LABEL_W - CUSTOMER_LABEL_MARGIN
  ctx.font = `bold 16px ${FONT}`
  ctx.textAlign = 'left'
  ctx.fillText('21st Century', headerX, 5)
  ctx.fillText('Electronics Limited', headerX, 27)
  ctx.textAlign = 'right'
  ctx.font = `bold 16px ${FONT}`
  ctx.fillText('09-838-7659 Landline', rightEdge, 5, rightEdge - headerX)
  ctx.fillText(`Book: ${clean(form.bookNumber)}`, rightEdge, 27, rightEdge - headerX)
  ctx.textAlign = 'left'
  ctx.fillRect(CUSTOMER_LABEL_MARGIN, 58, CUSTOMER_LABEL_W - 2 * CUSTOMER_LABEL_MARGIN, 1)

  const fields = [
    ['JobNumber', form.jobNumber],
    ['Model', form.model],
    ['Issues', form.issues],
    ['Date', form.createdDate],
  ]
  const startY = 62
  const availableHeight = CUSTOMER_LABEL_H - CUSTOMER_LABEL_MARGIN - startY

  let chosenFontSize = 17
  let chosenLayout: Array<{ label: string; valueLines: string[]; y: number; lineHeight: number }> =
    []
  let chosenWarnings: string[] = []

  for (let fontSize = 17; fontSize >= 10; fontSize--) {
    const lineHeight = fontSize + 3
    let y = startY
    const layout: typeof chosenLayout = []
    const truncatedFields: string[] = []
    ctx.font = `${fontSize}px ${FONT}`

    for (const [labelText, value] of fields) {
      const label = `${labelText}:`
      ctx.font = `bold ${fontSize}px ${FONT}`
      const labelWidth = ctx.measureText(label).width + 3
      ctx.font = `${fontSize}px ${FONT}`
      const firstLineWidth = rightEdge - CUSTOMER_LABEL_MARGIN - labelWidth
      const wrapped = wrapText(ctx, value, firstLineWidth, 2)
      layout.push({ label, valueLines: wrapped.lines, y, lineHeight })
      if (wrapped.truncated) truncatedFields.push(labelText)
      y += wrapped.lines.length * lineHeight + 1
    }

    if (y - startY <= availableHeight || fontSize === 10) {
      chosenFontSize = fontSize
      chosenLayout = layout
      chosenWarnings = truncatedFields
      if (fontSize < 17)
        warnings.push(`Customer label text was reduced to ${fontSize} dots to fit.`)
      break
    }
  }

  ctx.font = `${chosenFontSize}px ${FONT}`
  for (const field of chosenLayout) {
    ctx.font = `bold ${chosenFontSize}px ${FONT}`
    ctx.fillText(field.label, CUSTOMER_LABEL_MARGIN, field.y)
    const labelWidth = ctx.measureText(field.label).width + 3
    ctx.font = `${chosenFontSize}px ${FONT}`
    const firstLineWidth = rightEdge - CUSTOMER_LABEL_MARGIN - labelWidth
    field.valueLines.forEach((line, index) => {
      const x = index === 0 ? CUSTOMER_LABEL_MARGIN + labelWidth : CUSTOMER_LABEL_MARGIN + 18
      ctx.fillText(
        line,
        x,
        field.y + index * field.lineHeight,
        index === 0 ? firstLineWidth : undefined,
      )
    })
  }

  if (chosenWarnings.length) {
    warnings.push(`Some text was shortened to fit: ${[...new Set(chosenWarnings)].join(', ')}.`)
  }

  const image = ctx.getImageData(0, 0, CUSTOMER_LABEL_W, CUSTOMER_LABEL_H)
  const pixels = image.data
  const dark = new Uint8Array(CUSTOMER_LABEL_W * CUSTOMER_LABEL_H)
  for (let index = 0; index < dark.length; index++) {
    const luminance =
      pixels[index * 4] * 0.3 + pixels[index * 4 + 1] * 0.59 + pixels[index * 4 + 2] * 0.11
    const isDark = luminance < 150
    dark[index] = isDark ? 1 : 0
    const value = isDark ? 0 : 255
    pixels[index * 4] = pixels[index * 4 + 1] = pixels[index * 4 + 2] = value
    pixels[index * 4 + 3] = 255
  }
  ctx.putImageData(image, 0, 0)

  return { dark, warnings }
}

function packBitmap(dark: Uint8Array, invert: boolean) {
  const widthBytes = Math.ceil(CUSTOMER_LABEL_W / 8)
  const data = new Uint8Array(widthBytes * CUSTOMER_LABEL_H)
  const white = invert ? 0 : 1

  for (let y = 0; y < CUSTOMER_LABEL_H; y++) {
    for (let x = 0; x < widthBytes * 8; x++) {
      const bit =
        x < CUSTOMER_LABEL_W && (dark[y * CUSTOMER_LABEL_W + x] === 1) !== invert ? 0 : white
      if (bit) data[y * widthBytes + (x >> 3)] |= 0x80 >> (x & 7)
    }
  }
  return { widthBytes, data }
}

export function buildCustomerLabelBytes(
  form: CustomerLabelForm,
  canvas: HTMLCanvasElement,
  logo: HTMLImageElement | null,
): Uint8Array {
  const { dark } = renderCustomerLabel(canvas, form, logo)
  const bitmap = packBitmap(dark, form.invert)
  const copies = Math.min(99, Math.max(1, Math.floor(Number(form.copies) || 1)))
  const header = enc.encode(
    ['SIZE 50 mm,20 mm', 'GAP 2 mm,0 mm', 'DIRECTION 1', 'CLS'].join('\r\n') +
      `\r\nBITMAP 0,0,${bitmap.widthBytes},${CUSTOMER_LABEL_H},0,`,
  )
  const footer = enc.encode(`\r\nPRINT ${copies}\r\n`)
  const bytes = new Uint8Array(header.length + bitmap.data.length + footer.length)
  bytes.set(header)
  bytes.set(bitmap.data, header.length)
  bytes.set(footer, header.length + bitmap.data.length)
  return bytes
}
