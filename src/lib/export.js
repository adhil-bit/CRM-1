// CSV text and real .xlsx files, without a library.
const text = (v) => (v === null || v === undefined ? '' : String(v))
export function toCSV(cols, rows) {
  const cell = (v) => {
    let s = text(v)
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}` // stops spreadsheets running text as a formula
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  }
  return [cols, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

const xml = (s) => text(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const colName = (i) => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))

export function toXLSX(title, cols, rows) {
  const cell = (v, r, c, bold) => {
    const at = `${colName(c)}${r}`
    if (v === null || v === undefined || v === '') return ''
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${at}" s="${Number.isInteger(v) ? 2 : 3}"><v>${v}</v></c>`
    return `<c r="${at}" t="inlineStr" s="${bold ? 1 : 0}"><is><t xml:space="preserve">${xml(v)}</t></is></c>`
  }
  const lines = [cols, ...rows].map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i + 1, c, i === 0)).join('')}</row>`).join('')
  const widths = cols.map((h, c) => Math.min(48, Math.max(10, ...[h, ...rows.map((r) => r[c])].map((v) => text(v).length + 3))))
  const sheet = xml(title).replace(/[[\]:*?/\\]/g, ' ').slice(0, 31)
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006'
  return zip({
    '[Content_Types].xml': `${head}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${head}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${head}<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="${sheet}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${head}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${head}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${head}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${lines}</sheetData></worksheet>`,
  })
}

function crc32(b) {
  let c = -1
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) }
  return (c ^ -1) >>> 0
}
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []
  let at = 0
  const le = (v, n) => Array.from({ length: n }, (_, i) => (v >>> (8 * i)) & 255)
  for (const [name, body] of Object.entries(files)) {
    const nm = enc.encode(name), data = enc.encode(body), crc = crc32(data)
    const meta = [...le(20, 2), ...le(0x0800, 2), ...le(0, 2), ...le(0, 2), ...le(0x21, 2), ...le(crc, 4), ...le(data.length, 4), ...le(data.length, 4), ...le(nm.length, 2), ...le(0, 2)]
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4, ...meta]), nm, data)
    dir.push(new Uint8Array([0x50, 0x4b, 1, 2, ...le(20, 2), ...meta, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(at, 4)]), nm)
    at += 30 + nm.length + data.length
  }
  const size = dir.reduce((a, x) => a + x.length, 0), n = Object.keys(files).length
  return new Blob([...parts, ...dir, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...le(n, 2), ...le(n, 2), ...le(size, 4), ...le(at, 4), 0, 0])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

export async function saveFile(blob, filename) {
  if (window.claude?.use) { // running as a claude.ai preview, where normal downloads are blocked
    const d = await window.claude.use('downloads')
    if (!d) throw new Error('This preview cannot save files. Use Copy as CSV, or run the app on its own site.')
    return d.save({ filename, data: blob })
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: filename })
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
