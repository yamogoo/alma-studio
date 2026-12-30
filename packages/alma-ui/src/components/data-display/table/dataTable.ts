export interface DataTableColumn<Row extends object> {
  key: string
  label: string
  value: (row: Row) => string | number | null | undefined
  sortable?: boolean
}
