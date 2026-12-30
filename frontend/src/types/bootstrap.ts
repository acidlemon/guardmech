export type BSelectItem = {
  label: string
  value: string
  tips?: string
  disabled?: boolean
}

export type BTableColumn = {
  key: string
  label: string
}

export type BTableRow = {
  // Rows of any payload type are passed, and the cell slots read their fields directly.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [index: string]: any
}