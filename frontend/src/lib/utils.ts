import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatRelativeTime(date: string | Date): string {
  const now = new Date()
  const then = new Date(date)
  const diffMs = now.getTime() - then.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return formatDate(date)
}

export function getScoreColor(score: number): string {
  if (score >= 80) return 'from-emerald-500 to-green-400'
  if (score >= 60) return 'from-yellow-500 to-amber-400'
  if (score >= 40) return 'from-orange-500 to-amber-500'
  return 'from-red-500 to-rose-400'
}

export function getScoreTextColor(score: number): string {
  if (score >= 80) return 'text-emerald-400'
  if (score >= 60) return 'text-yellow-400'
  if (score >= 40) return 'text-orange-400'
  return 'text-red-400'
}

export function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'new':
      return 'bg-primary-500/20 text-primary-400 border-primary-500/30'
    case 'interview':
      return 'bg-accent-violet/20 text-accent-violet border-accent-violet/30'
    case 'hired':
      return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
    case 'rejected':
      return 'bg-red-500/20 text-red-400 border-red-500/30'
    default:
      return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
  }
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength).trim() + '...'
}
