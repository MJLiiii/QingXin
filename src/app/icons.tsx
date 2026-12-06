/* 线性图标（24 格，描边随 currentColor；.icon 的样式在 glass.css）。纯装饰，一律 aria-hidden。 */
import type { ReactNode } from 'react'

function Icon({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <svg className={`icon ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

export const HomeIcon = () => (
  <Icon><path d="M4 10.4 12 4l8 6.4V19a1 1 0 0 1-1 1h-4.2v-5.6H9.2V20H5a1 1 0 0 1-1-1z" /></Icon>
)
export const BookIcon = () => (
  <Icon><path d="M12 6.5C10 5 7.2 4.6 4 5v13.5c3.2-.4 6 0 8 1.5 2-1.5 4.8-1.9 8-1.5V5c-3.2-.4-6 0-8 1.5zM12 6.5V20" /></Icon>
)
export const PoetIcon = () => (
  <Icon><circle cx="12" cy="8.5" r="3.8" /><path d="M4.8 20c.7-3.9 3.6-6.2 7.2-6.2s6.5 2.3 7.2 6.2z" /></Icon>
)
export const InfoIcon = () => (
  <Icon><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.2M12 7.8v.1" /></Icon>
)
export const ThemeIcon = () => (
  <Icon className="theme-btn__icon"><circle cx="12" cy="12" r="8" /><path className="fill" d="M12 4a8 8 0 0 1 0 16z" /></Icon>
)
export const SearchIcon = () => (
  <Icon><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></Icon>
)
export const ArrowIcon = () => <Icon><path d="M5 12h13M13 6l6 6-6 6" /></Icon>
export const FirstIcon = () => <Icon><path d="M12 6 6 12l6 6M18 6l-6 6 6 6" /></Icon>
export const PrevIcon = () => <Icon><path d="M15 6 9 12l6 6" /></Icon>
export const NextIcon = () => <Icon><path d="m9 6 6 6-6 6" /></Icon>
export const LastIcon = () => <Icon><path d="m6 6 6 6-6 6M12 6l6 6-6 6" /></Icon>
