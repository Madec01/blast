const paths = {
  menu: 'M5 6H27M5 16H27M5 26H27',
  settings:
    'M14 3H18L19 7L22 8L26 6L29 11L26 14V18L29 21L26 26L22 24L19 25L18 29H14L13 25L10 24L6 26L3 21L6 18V14L3 11L6 6L10 8L13 7Z M21 16A5 5 0 1 1 11 16A5 5 0 1 1 21 16',
  hint: 'M12 23C12 18 7 19 7 12A9 9 0 0 1 25 12C25 19 20 18 20 23Z M13 27H19M15 30H17',
  turn: 'M2 12L14 2V8C32 6 36 27 14 29C28 25 27 14 14 15V21Z',
  ice: 'M16 2V30M4 9L28 23M4 23L28 9',
  block: 'M4 4H28V28H4ZM5 5L27 27M27 5L5 27',
  key: 'M16 10A6 6 0 1 1 4 10A6 6 0 1 1 16 10M14 14L27 27L30 24M22 22L25 19',
  special: 'M16 2Q18 14 30 16Q18 18 16 30Q14 18 2 16Q14 14 16 2Z',
  clear: 'M2 11L9 4H23L30 11L16 28ZM2 11H30L16 28L10 11L16 4L22 11L16 28',
}
export function icon(name) {
  const fill = {
    hint: '#ffde48',
    settings: 'white',
    turn: 'white',
    key: '#ffc73b',
    block: '#dd8031',
    special: '#ffdd51',
  }
  return (
    '<svg viewBox="0 0 32 32" fill-rule="evenodd" stroke-linejoin="round" stroke-linecap="round" stroke-width="' +
    (name === 'menu' ? 4 : name === 'turn' ? 1 : 2.2) +
    '" fill="' +
    (fill[name] || 'none') +
    '" stroke="white"><path d="' +
    paths[name] +
    '"/></svg>'
  )
}
