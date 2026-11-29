import { saveAs } from 'file-saver'

const HEADER_FILL = 'FFEA580C'
const HEADER_TEXT = 'FFFFFFFF'
const ZEBRA_FILL = 'FFF9FAFB'

/**
 * One sheet from plain rows (the keys of the first row are the headers) and a
 * download as .xlsx. ExcelJS is loaded on demand: it is the heaviest thing on
 * the page and only the export needs it.
 */
export async function downloadSheet({
  filename,
  sheetName,
  title,
  period,
  rows
}: {
  filename: string
  sheetName: string
  title: string
  period: string
  rows: Record<string, unknown>[]
}): Promise<void> {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Kandengue Admin'
  workbook.created = new Date()
  const sheet = workbook.addWorksheet(sheetName)

  sheet.addRow([title]).font = { bold: true, size: 14 }
  sheet.addRow([`Período: ${period}`])
  sheet.addRow([`Gerado em: ${new Date().toLocaleString('pt-PT')}`])
  sheet.addRow([])

  const headers = rows.length ? Object.keys(rows[0]) : []
  const headerRow = sheet.addRow(headers)
  headerRow.font = { bold: true, color: { argb: HEADER_TEXT } }
  headerRow.eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } }
  })
  sheet.views = [{ state: 'frozen', ySplit: headerRow.number }]

  rows.forEach((row, index) => {
    const added = sheet.addRow(headers.map(h => row[h] as ExcelJSValue))
    if (index % 2 === 1) {
      added.eachCell({ includeEmpty: true }, cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_FILL } }
      })
    }
  })
  headers.forEach((_, i) => {
    sheet.getColumn(i + 1).width = 22
  })

  const buffer = await workbook.xlsx.writeBuffer()
  saveAs(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    }),
    `${filename}.xlsx`
  )
}

type ExcelJSValue = string | number | boolean | Date | null | undefined
