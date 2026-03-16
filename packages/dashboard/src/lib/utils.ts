import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function formatCost(cost: number): string {
  return `$${cost.toFixed(2)}`
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US')
}

export function formatDate(date: string): string {
  const d = new Date(date)
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
}

export function formatDateTime(date: string): string {
  const d = new Date(date)
  const datePart = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
  const timePart = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${datePart}, ${timePart}`
}

export function severityColor(severity: string): string {
  switch (severity.toLowerCase()) {
    case 'critical': return 'text-red-600 dark:text-red-500'
    case 'high': return 'text-orange-600 dark:text-orange-500'
    case 'medium': return 'text-yellow-600 dark:text-yellow-500'
    case 'low': return 'text-blue-600 dark:text-blue-400'
    default: return 'text-slate-600 dark:text-slate-400'
  }
}

export function severityBgColor(severity: string): string {
  switch (severity.toLowerCase()) {
    case 'critical': return 'bg-red-500/15 dark:bg-red-500/20'
    case 'high': return 'bg-orange-500/15 dark:bg-orange-500/20'
    case 'medium': return 'bg-yellow-500/15 dark:bg-yellow-500/20'
    case 'low': return 'bg-blue-500/15 dark:bg-blue-400/20'
    default: return 'bg-slate-500/15 dark:bg-slate-400/20'
  }
}
