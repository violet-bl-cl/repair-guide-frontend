import { H, MARGIN, W } from './labelSetup'
import type { SalesLabelForm } from './salesLabelSetup'

const enc = new TextEncoder()

const clean = (value: unknown) => String(value ?? '—').replace(/[\r\n]/g, ' ').trim() || '—'

function formatLabelAmount(value: string) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
}

function fitText(context: CanvasRenderingContext2D, value: string, maxWidth: number) {
  let text = clean(value)
  while (text.length > 1 && context.measureText(text).width > maxWidth) {
    text = `${text.slice(0, -2)}…`
  }
  return text
}

export function renderSalesLabel(canvas: HTMLCanvasElement, form: SalesLabelForm) {
  canvas.width = W
  canvas.height = H
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, W, H)
  context.fillStyle = '#000'
  context.textBaseline = 'top'
  context.textAlign = 'left'

  const maxWidth = W - MARGIN * 2
  const line = (value: string, y: number, size = 16) => {
    context.font = `bold ${size}px Arial, sans-serif`
    context.fillText(fitText(context, value, maxWidth), MARGIN, y)
  }

  context.textAlign = 'center'
  context.font = 'bold 28px Arial, sans-serif'
  context.fillText('SALES', W / 2, 4)
  context.textAlign = 'left'
  line(`By: ${form.reportBy}`, 38, 21)
  line(
    `EFTPOS: $${formatLabelAmount(form.efposAmount)}  Cash: $${formatLabelAmount(form.cashAmount)}`,
    68,
    18,
  )
  context.font = 'bold 25px Arial, sans-serif'
  context.fillText(
    fitText(context, `TOTAL: $${formatLabelAmount(form.totalAmount)}`, maxWidth),
    MARGIN,
    96,
  )
  line(form.createdTime, 132, 16)

  const image = context.getImageData(0, 0, W, H)
  const dark = new Uint8Array(W * H)
  for (let index = 0; index < W * H; index++) {
    const pixel = index * 4
    const luminance = image.data[pixel] * 0.3 + image.data[pixel + 1] * 0.59 + image.data[pixel + 2] * 0.11
    const isDark = luminance < 150
    dark[index] = isDark ? 1 : 0
    const color = isDark ? 0 : 255
    image.data[pixel] = color
    image.data[pixel + 1] = color
    image.data[pixel + 2] = color
    image.data[pixel + 3] = 255
  }
  context.putImageData(image, 0, 0)
  return { dark }
}

export function buildSalesLabelBytes(form: SalesLabelForm, canvas?: HTMLCanvasElement) {
  const { dark } = renderSalesLabel(canvas ?? document.createElement('canvas'), form)
  const widthBytes = Math.ceil(W / 8)
  const bitmap = new Uint8Array(widthBytes * H)

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < widthBytes * 8; x++) {
      const bit = x < W && dark[y * W + x] === 0 ? 1 : 0
      if (bit) bitmap[y * widthBytes + (x >> 3)] |= 0x80 >> (x & 7)
    }
  }

  const copies = Math.min(99, Math.max(1, Math.floor(Number(form.copies) || 1)))
  const header = enc.encode(
    `SIZE 50 mm,20 mm\r\nGAP 2 mm,0 mm\r\nDIRECTION 1\r\nCLS\r\nBITMAP 0,0,${widthBytes},${H},0,`,
  )
  const footer = enc.encode(`\r\nPRINT ${copies}\r\n`)
  const output = new Uint8Array(header.length + bitmap.length + footer.length)
  output.set(header)
  output.set(bitmap, header.length)
  output.set(footer, header.length + bitmap.length)
  return output
}
