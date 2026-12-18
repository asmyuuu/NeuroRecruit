import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
    Brain, Plus, LayoutDashboard, LogOut, Search, FileText,
    Sun, Moon, Globe, Menu, X,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { resolveAssetUrl } from '@/services/api'

const LANGUAGES: { code: 'ru' | 'kk' | 'en'; label: string; short: string }[] = [
    { code: 'ru', label: 'Русский', short: 'RU' },
    { code: 'kk', label: 'Қазақша', short: 'KK' },
    { code: 'en', label: 'English', short: 'EN' },
]

function ThemeToggle() {
    const { theme, toggle } = useTheme()
    const { t } = useTranslation()
    return (
        <button
            onClick={toggle}
            className="flex items-center justify-center w-9 h-9 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
            title={t('nav.toggleTheme')}
            aria-label="Toggle theme"
        >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
    )
}

function LanguageSwitcher() {
    const { i18n } = useTranslation()
    const [open, setOpen] = useState(false)
    const current = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0]

    const change = (code: string) => {
        i18n.changeLanguage(code)
        setOpen(false)
    }

    return (
        <div className="relative">
            <button
                onClick={() => setOpen((o) => !o)}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                className="flex items-center gap-1.5 h-9 px-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
                aria-label="Change language"
            >
                <Globe className="w-4 h-4" />
                <span className="text-xs font-semibold">{current.short}</span>
            </button>
            {open && (
                <div className="absolute right-0 mt-1 min-w-[140px] glass rounded-lg overflow-hidden shadow-glow border border-white/10 z-50">
                    {LANGUAGES.map((l) => (
                        <button
                            key={l.code}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => change(l.code)}
                            className={cn(
                                "w-full text-left px-3 py-2 text-sm hover:bg-white/10 transition-colors",
                                i18n.language === l.code ? "bg-primary-500/20 text-primary-400" : "text-gray-300",
                            )}
                        >
                            <span className="text-[10px] font-semibold mr-2 opacity-70">{l.short}</span>
                            {l.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}

export default function Navbar() {
    const location = useLocation()
    const { user, logout, isRecruiter } = useAuth()
    const { t } = useTranslation()
    const [mobileOpen, setMobileOpen] = useState(false)

    const recruiterLinks = [
        { path: '/', label: t('nav.dashboard'), icon: LayoutDashboard },
        { path: '/create', label: t('nav.createJob'), icon: Plus },
    ]
    const seekerLinks = [
        { path: '/', label: t('nav.findJobs'), icon: Search },
        { path: '/my-applications', label: t('nav.myApplications'), icon: FileText },
    ]
    const navLinks = isRecruiter ? recruiterLinks : seekerLinks

    if (!user) {
        return (
            <header className="sticky top-0 z-50 glass border-b border-white/10">
                <nav className="container mx-auto px-4">
                    <div className="flex items-center justify-between h-16 gap-2">
                        <Link to="/" className="flex items-center gap-2 group">
                            <div className="relative">
                                <div className="absolute inset-0 bg-primary-500 blur-lg opacity-50 group-hover:opacity-75 transition-opacity" />
                                <Brain className="relative w-7 h-7 sm:w-8 sm:h-8 text-primary-400" />
                            </div>
                            <span className="text-base sm:text-xl font-bold gradient-text">
                                NeuroRecruit
                            </span>
                        </Link>
                        <div className="flex items-center gap-1">
                            <LanguageSwitcher />
                            <ThemeToggle />
                        </div>
                    </div>
                </nav>
            </header>
        )
    }

    return (
        <header className="sticky top-0 z-50 glass border-b border-white/10">
            <nav className="container mx-auto px-3 sm:px-4">
                <div className="flex items-center justify-between h-16 gap-2">
                    {/* Logo */}
                    <Link to="/" className="flex items-center gap-2 sm:gap-3 group flex-shrink-0">
                        <div className="relative">
                            <div className="absolute inset-0 bg-primary-500 blur-lg opacity-50 group-hover:opacity-75 transition-opacity" />
                            <Brain className="relative w-7 h-7 sm:w-8 sm:h-8 text-primary-400" />
                        </div>
                        <span className="hidden xs:inline text-base sm:text-xl font-bold gradient-text">
                            NeuroRecruit
                        </span>
                    </Link>

                    {/* Desktop nav links */}
                    <div className="hidden lg:flex items-center gap-2">
                        {navLinks.map(({ path, label, icon: Icon }) => (
                            <Link
                                key={path}
                                to={path}
                                className={cn(
                                    "flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all",
                                    location.pathname === path
                                        ? "bg-primary-500/20 text-primary-400 border border-primary-500/30"
                                        : "text-gray-400 hover:text-white hover:bg-white/5",
                                )}
                            >
                                <Icon className="w-4 h-4" />
                                {label}
                            </Link>
                        ))}
                    </div>

                    {/* Right cluster */}
                    <div className="flex items-center gap-1 sm:gap-2">
                        <LanguageSwitcher />
                        <ThemeToggle />
                        <div className={cn(
                            "hidden md:inline-block px-2 py-1 rounded text-xs font-medium",
                            isRecruiter ? "bg-accent-violet/20 text-accent-violet" : "bg-primary-500/20 text-primary-400",
                        )}>
                            {isRecruiter ? t('nav.recruiter') : t('nav.seeker')}
                        </div>
                        <Link
                            to="/profile"
                            className={cn(
                                "flex items-center gap-2 px-1.5 sm:px-2 py-1 rounded-lg transition-colors",
                                location.pathname === '/profile'
                                    ? "bg-primary-500/20 text-primary-400 border border-primary-500/30"
                                    : "text-gray-400 hover:text-white hover:bg-white/5",
                            )}
                            title={t('nav.profile')}
                        >
                            {user.avatar_url ? (
                                <img
                                    src={resolveAssetUrl(user.avatar_url)}
                                    alt={user.name}
                                    className="w-7 h-7 rounded-full object-cover"
                                />
                            ) : (
                                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center text-xs font-bold text-white">
                                    {(user.name || '?').split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase()}
                                </div>
                            )}
                            <span className="hidden sm:inline text-sm max-w-[120px] truncate">{user.name}</span>
                        </Link>
                        <button
                            onClick={logout}
                            className="hidden sm:flex items-center gap-2 px-2 sm:px-3 py-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                            title={t('nav.logout')}
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                        {/* Burger for narrow screens */}
                        <button
                            onClick={() => setMobileOpen((o) => !o)}
                            className="lg:hidden w-9 h-9 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/5"
                            aria-label="Open menu"
                        >
                            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                {/* Mobile menu */}
                {mobileOpen && (
                    <div className="lg:hidden pb-4 flex flex-col gap-2 animate-in">
                        {navLinks.map(({ path, label, icon: Icon }) => (
                            <Link
                                key={path}
                                to={path}
                                onClick={() => setMobileOpen(false)}
                                className={cn(
                                    "flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all",
                                    location.pathname === path
                                        ? "bg-primary-500/20 text-primary-400 border border-primary-500/30"
                                        : "text-gray-400 hover:text-white hover:bg-white/5",
                                )}
                            >
                                <Icon className="w-4 h-4" />
                                {label}
                            </Link>
                        ))}
                        <button
                            onClick={() => { setMobileOpen(false); logout() }}
                            className="flex items-center gap-2 px-3 py-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                            <LogOut className="w-4 h-4" /> {t('nav.logout')}
                        </button>
                    </div>
                )}
            </nav>
        </header>
    )
}
