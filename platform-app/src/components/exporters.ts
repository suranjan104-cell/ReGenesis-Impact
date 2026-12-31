// Export + color helpers shared by tables and charts.

/** Download helper for CSV exports. */
export function downloadCsv(filename: string, rows: (string | number | null)[][]) {
  const esc = (v: string | number | null) => {
    let s = v == null ? '' : String(v)
    // Neutralize formula injection: a cell starting with =, +, -, @ or a tab
    // is interpreted as a formula by Excel/Sheets when the CSV is opened.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = rows.map(r => r.map(esc).join(',')).join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

/** Serialize an inline SVG element to a PNG download. */
export function downloadSvgAsPng(svg: SVGSVGElement, filename: string, scale = 2) {
  // A standalone image cannot see the page's custom properties, so every
  // colour and font is written out as its computed value first.
  const css = getComputedStyle(document.documentElement)
  const xml = new XMLSerializer().serializeToString(svg)
    .replace(/var\((--[\w-]+)\)/g, (_, name: string) => css.getPropertyValue(name).trim().replace(/"/g, "'"))
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)
  const img = new Image()
  const vb = svg.viewBox.baseVal
  const w = (vb?.width || svg.clientWidth || 600) * scale
  const h = (vb?.height || svg.clientHeight || 300) * scale
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = css.getPropertyValue('--paper').trim() || '#FFFFFF'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    URL.revokeObjectURL(url)
    canvas.toBlob(blob => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = filename
      a.click()
      URL.revokeObjectURL(a.href)
    }, 'image/png')
  }
  img.src = url
}

/** A score below 40 is drawn in red; any other score is ink. */
export function scoreColor(score: number | null, mark = false): string {
  if (score != null && score < 40) return mark ? 'var(--heat)' : 'var(--heat-tx)'
  return mark ? 'var(--series)' : 'var(--ink)'
}
