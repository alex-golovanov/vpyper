const symbols = {
  upload: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
  download: 'M12 4v12m-5-5 5 5 5-5M4 17v3h16v-3',
  play: 'm7 4 13 8-13 8Z', pause: 'M8 5v14m8-14v14',
  replay: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  back: 'm16 5-10 7 10 7Z M4 5v14', next: 'm8 5 10 7-10 7Z M20 5v14',
  layers: 'm3 8 9-5 9 5-9 5Zm0 5 9 5 9-5',
  file: 'M6 3h8l4 4v14H6ZM14 3v5h4',
  mark: 'm2 8 8 13L23 2M7 5l4 7 6-10',
}
export default function Icon({ name }: { name: keyof typeof symbols }) {
  return <svg viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={symbols[name]} />
  </svg>
}
