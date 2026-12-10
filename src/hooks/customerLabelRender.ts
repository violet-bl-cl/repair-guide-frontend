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

  const leftX = CUSTOMER_LABEL_MARGIN
  const rightX = 208
  const leftWidth = rightX - leftX - 8
  const rightWidth = rightEdge - rightX
  const truncatedFields: string[] = []
  ctx.fillRect(rightX - 8, 62, 1, CUSTOMER_LABEL_H - 62 - CUSTOMER_LABEL_MARGIN)

  const requestedTextSize = Math.min(64, Math.max(12, Number(form.textSize) || 24))
  const bodyHeight = CUSTOMER_LABEL_H - 62 - CUSTOMER_LABEL_MARGIN
  const fieldGap = 1
  const columnGap = 1
  let textSize = requestedTextSize
  let compactTextSize = Math.max(15, Math.min(19, textSize + 3))

  // Keep the selected size where possible, then step it down so all fields fit.
  while (
    textSize > 12 &&
    ((textSize + 11) * 2 + columnGap > bodyHeight ||
      11 + textSize + fieldGap + (compactTextSize + fieldGap) * 3 > bodyHeight)
  ) {
    textSize -= 1
    compactTextSize = Math.max(15, Math.min(19, textSize + 3))
  }
  if (textSize < requestedTextSize) {
    warnings.push(`Text size was reduced to ${textSize}px to fit the label.`)
  }

  function drawField(
    label: string,
    value: string,
    x: number,
    y: number,
    width: number,
    valueFontSize: number,
    maxLines = 1,
  ) {
    if (!ctx) throw new Error('Could not render the customer label preview.')
    ctx.font = `bold 10px ${FONT}`
    ctx.fillText(`${label}:`, x, y)
    ctx.font = `bold ${valueFontSize}px ${FONT}`
    const wrapped = wrapText(ctx, value, width, maxLines)
    wrapped.lines.forEach((line, index) =>
      ctx.fillText(line, x, y + 11 + index * (valueFontSize + 2)),
    )
    if (wrapped.truncated) truncatedFields.push(label)
  }

  function drawInlineField(
    label: string,
    value: string,
    x: number,
    y: number,
    width: number,
    valueFontSize: number,
  ) {
    if (!ctx) throw new Error('Could not render the customer label preview.')
    const labelFontSize = Math.max(10, Math.round(valueFontSize * 0.8))
    ctx.font = `bold ${labelFontSize}px ${FONT}`
    const labelText = `${label}: `
    const labelWidth = ctx.measureText(labelText).width
    const valueWidth = width - labelWidth
    ctx.fillText(labelText, x, y)

    ctx.font = `bold ${valueFontSize}px ${FONT}`
    const fullValue = clean(value)
    let displayValue = fullValue
    while (displayValue.length > 1 && ctx.measureText(displayValue).width > valueWidth) {
      displayValue = `${displayValue.slice(0, -2)}…`
    }
    if (displayValue !== fullValue) truncatedFields.push(label)
    ctx.fillText(displayValue, x + labelWidth, y)
  }

  // The job number and customer contact details are intentionally larger and bold.
  drawField('Job Number', form.jobNumber, leftX, 62, leftWidth, textSize)
  const compactStartY = 62 + 11 + textSize + fieldGap
  drawInlineField('Model', form.model, leftX, compactStartY, leftWidth, compactTextSize)
  drawInlineField(
    'Issues',
    form.issues,
    leftX,
    compactStartY + compactTextSize + fieldGap,
    leftWidth,
    compactTextSize,
  )
  drawInlineField(
    'Date',
    form.createdDate,
    leftX,
    compactStartY + (compactTextSize + fieldGap) * 2,
    leftWidth,
    compactTextSize,
  )

  // Keep customer details in a dedicated right-hand column for quick identification.
  drawField('Customer Name', form.customerName, rightX, 62, rightWidth, textSize)
  drawField(
    'Customer Phone',
    form.phoneNumber,
    rightX,
    62 + 11 + textSize + columnGap,
    rightWidth,
    textSize,
  )

  if (truncatedFields.length) {
    warnings.push(`Some text was shortened to fit: ${[...new Set(truncatedFields)].join(', ')}.`)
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
