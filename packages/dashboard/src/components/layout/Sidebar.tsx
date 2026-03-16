'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Search,
  DollarSign,
  ShieldAlert,
  Swords,
  ChevronLeft,
  ChevronRight,
  Shield,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/components/ThemeToggle'

interface NavItem {
  label: string
  icon: React.ElementType
  path: string
}

const navItems: NavItem[] = [
  { label: 'Overview', icon: LayoutDashboard, path: '/' },
  { label: 'Scanner', icon: Search, path: '/scanner' },
  { label: 'Cost Monitor', icon: DollarSign, path: '/cost' },
  { label: 'Prompt Guard', icon: ShieldAlert, path: '/prompt-guard' },
  { label: 'Attack Center', icon: Swords, path: '/attacks' },
]

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = usePathname()

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-border bg-background transition-all duration-300',
        collapsed ? 'w-[60px]' : 'w-[240px]'
      )}
    >
      {/* Logo area */}
      <div className="flex h-16 items-center gap-2 border-b border-border px-4">
        <Shield className="h-6 w-6 shrink-0 text-primary" />
        {!collapsed && (
          <span className="text-lg font-bold tracking-tight">ClawHeart</span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-2">
        {navItems.map((item) => {
          const isActive =
            item.path === '/'
              ? pathname === '/'
              : pathname.startsWith(item.path)

          return (
            <Link
              key={item.path}
              href={item.path}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'border-l-2 border-primary bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-border p-2">
        {/* Theme toggle */}
        <ThemeToggle collapsed={collapsed} />

        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex w-full items-center justify-center rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        {/* Version */}
        {!collapsed && (
          <p className="mt-1 text-center text-xs text-muted-foreground">
            v0.1.0
          </p>
        )}
      </div>
    </aside>
  )
}
