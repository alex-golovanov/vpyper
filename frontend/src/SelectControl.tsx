import type { ComponentProps } from 'react'

export default function SelectControl(props: ComponentProps<'select'>) {
  return (
    <span className="select-control">
      <select {...props} />
      <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16">
        <path d="m3.5 6 4.5 4 4.5-4" fill="none" stroke="currentColor"
          strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
