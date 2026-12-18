import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { UserPlus, Loader2, Eye, EyeOff, Brain, Briefcase, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

export default function Register() {
    const navigate = useNavigate()
    const { register } = useAuth()
    const { t } = useTranslation()

    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [role, setRole] = useState<'seeker' | 'recruiter'>('seeker')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')

        if (password !== confirmPassword) {
            setError(t('register.passwordsMismatch'))
            return
        }

        if (password.length < 6) {
            setError(t('register.passwordsMismatch'))
            return
        }

        setLoading(true)

        try {
            await register(email, password, name, role)
            navigate('/')
        } catch (err: any) {
            setError(err.response?.data?.detail || 'Registration failed')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-[80vh] flex items-center justify-center px-4">
            <div className="glass rounded-2xl p-6 sm:p-8 w-full max-w-md animate-in">
                {/* Logo */}
                <div className="text-center mb-6">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-accent-violet mb-4">
                        <Brain className="w-8 h-8 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold gradient-text">{t('register.title')}</h1>
                    <p className="text-gray-400 mt-2">{t('register.subtitle')}</p>
                </div>

                {/* Role Selection */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                    <button
                        type="button"
                        onClick={() => setRole('seeker')}
                        className={cn(
                            "p-4 rounded-xl border-2 transition-all text-center",
                            role === 'seeker'
                                ? "border-primary-500 bg-primary-500/20"
                                : "border-white/10 hover:border-white/30"
                        )}
                    >
                        <Search className={cn(
                            "w-6 h-6 mx-auto mb-2",
                            role === 'seeker' ? "text-primary-400" : "text-gray-400"
                        )} />
                        <div className={cn(
                            "font-medium",
                            role === 'seeker' ? "text-white" : "text-gray-400"
                        )}>
                            {t('register.seeker')}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                            {t('register.seekerHint')}
                        </div>
                    </button>
                    <button
                        type="button"
                        onClick={() => setRole('recruiter')}
                        className={cn(
                            "p-4 rounded-xl border-2 transition-all text-center",
                            role === 'recruiter'
                                ? "border-accent-violet bg-accent-violet/20"
                                : "border-white/10 hover:border-white/30"
                        )}
                    >
                        <Briefcase className={cn(
                            "w-6 h-6 mx-auto mb-2",
                            role === 'recruiter' ? "text-accent-violet" : "text-gray-400"
                        )} />
                        <div className={cn(
                            "font-medium",
                            role === 'recruiter' ? "text-white" : "text-gray-400"
                        )}>
                            {t('register.recruiter')}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                            {t('register.recruiterHint')}
                        </div>
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            {t('register.fullName')}
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="John Doe"
                            required
                            className="w-full"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            {t('register.email')}
                        </label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="your@email.com"
                            required
                            className="w-full"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            {t('register.password')}
                        </label>
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                required
                                className="w-full pr-10"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                            >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                            {t('register.confirmPassword')}
                        </label>
                        <input
                            type={showPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                            className="w-full"
                        />
                    </div>

                    {error && (
                        <div className="p-3 rounded-lg bg-red-500/20 border border-red-500/50 text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className={cn(
                            "w-full flex items-center justify-center gap-2 py-3 rounded-lg font-medium transition-all",
                            role === 'seeker'
                                ? "bg-primary-500 hover:bg-primary-600 text-white"
                                : "bg-accent-violet hover:bg-purple-600 text-white"
                        )}
                    >
                        {loading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <UserPlus className="w-4 h-4" />
                        )}
                        {t('register.createAs')} {role === 'seeker' ? t('register.seeker') : t('register.recruiter')}
                    </button>
                </form>

                {/* Login Link */}
                <p className="text-center text-gray-400 mt-6">
                    {t('register.haveAccount')}{' '}
                    <Link to="/login" className="text-primary-400 hover:text-primary-300 font-medium">
                        {t('register.signIn')}
                    </Link>
                </p>
            </div>
        </div>
    )
}
