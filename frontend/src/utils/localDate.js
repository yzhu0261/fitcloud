export const toLocalDate = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const shiftLocalDate = (value, days) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return ''

  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return ''

  date.setDate(date.getDate() + Number(days || 0))
  return toLocalDate(date)
}
