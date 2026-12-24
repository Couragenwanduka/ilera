import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'quiet'
type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }

const styles: Record<Variant, string> = {
  primary: 'bg-indigo text-white hover:bg-indigo-deep disabled:bg-mist disabled:text-muted',
  secondary: 'border-[1.5px] border-line bg-white text-ink hover:border-indigo',
  quiet: 'bg-transparent text-indigo underline-offset-4 hover:underline',
}

const Button = ({ variant = 'primary', busy = false, className = '', children, disabled, ...rest }: Props) => (
  <button
    {...rest}
    disabled={disabled || busy}
    aria-busy={busy || undefined}
    className={`inline-flex h-[52px] items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-semibold transition-colors ${styles[variant]} ${className}`}
  >
    {busy ? 'One moment…' : children}
  </button>
)

export default Button
