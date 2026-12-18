import { useState, useEffect, useRef } from 'react'
import { User as UserIcon, Building2, FileText, Image, Loader2, Check, AlertCircle, Upload } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { resolveAssetUrl } from '@/services/api'

export default function Profile() {
    const { user, updateProfile, uploadAvatar } = useAuth()
    const { t } = useTranslation()
    const fileInputRef = useRef<HTMLInputElement>(null)

    const [name, setName] = useState('')
    const [avatarUrl, setAvatarUrl] = useState('')
    const [company, setCompany] = useState('')
    const [bio, setBio] = useState('')
    const [saving, setSaving] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [success, setSuccess] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        if (user) {
            setName(user.name || '')
            setAvatarUrl(user.avatar_url || '')
            setCompany(user.company || '')
            setBio(user.bio || '')
        }
    }, [user])

    if (!user) return null

    const initials = (user.name || '?').split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase()
    const currentAvatarSrc = resolveAssetUrl(user.avatar_url) || resolveAssetUrl(avatarUrl)

    const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        setError('')
        setUploading(true)
        try {
            await uploadAvatar(file)
            setAvatarUrl('') // clear manual URL field — server now owns the avatar
            setSuccess(true)
            setTimeout(() => setSuccess(false), 2500)
        } catch (err: any) {
            setError(err.response?.data?.detail || t('profile.avatarError'))
        } finally {
            setUploading(false)
            if (fileInputRef.current) fileInputRef.current.value = ''
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')
        setSuccess(false)
        setSaving(true)
        try {
            await updateProfile({
                name: name.trim() || user.name,
                avatar_url: avatarUrl.trim() || null,
                company: company.trim() || null,
                bio: bio.trim() || null,
            })
            setSuccess(true)
            setTimeout(() => setSuccess(false), 2500)
        } catch (err: any) {
            setError(err.response?.data?.detail || t('profile.saveError'))
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="max-w-3xl mx-auto py-6 sm:py-8 animate-in px-1 sm:px-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">{t('profile.title')}</h1>
            <p className="text-sm sm:text-base text-gray-400 mb-6 sm:mb-8">{t('profile.subtitle')}</p>

            <div className="glass rounded-2xl p-5 sm:p-6 mb-6 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                {currentAvatarSrc ? (
                    <img
                        src={currentAvatarSrc}
                        alt={user.name}
                        className="w-20 h-20 rounded-full object-cover border border-white/10 self-start"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                    />
                ) : (
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center text-2xl font-bold text-white self-start">
                        {initials}
                    </div>
                )}
                <div className="flex-1 min-w-0">
                    <div className="text-lg sm:text-xl font-bold text-white truncate">{user.name}</div>
                    <div className="text-xs sm:text-sm text-gray-400 truncate">{user.email}</div>
                    <div className="mt-2 inline-block px-2 py-0.5 rounded text-xs font-medium bg-primary-500/20 text-primary-400">
                        {user.role === 'recruiter' ? t('nav.recruiter') : t('nav.seeker')}
                    </div>
                </div>
                <div className="self-start sm:self-auto">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleAvatarFile}
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="btn-secondary text-sm"
                    >
                        {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        {uploading ? t('profile.uploading') : t('profile.uploadPhoto')}
                    </button>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="glass rounded-2xl p-6 space-y-5">
                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                        <UserIcon className="w-4 h-4" /> {t('profile.fullName')}
                    </label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Иван Иванов"
                        className="w-full"
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                        <Image className="w-4 h-4" /> {t('profile.avatarUrl')}
                    </label>
                    <input
                        type="text"
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        placeholder="https://example.com/avatar.png"
                        className="w-full"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                        {t('profile.avatarHint')}
                    </p>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                        <Building2 className="w-4 h-4" /> {t('profile.company')}
                    </label>
                    <input
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder={t('profile.company')}
                        className="w-full"
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                        <FileText className="w-4 h-4" /> {t('profile.bio')}
                    </label>
                    <textarea
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder={t('profile.bioPlaceholder')}
                        rows={4}
                        className="w-full"
                    />
                </div>

                {error && (
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 text-sm">
                        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        {error}
                    </div>
                )}

                {success && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/15 border border-green-500/40 text-green-400 text-sm">
                        <Check className="w-4 h-4" />
                        {t('profile.saved')}
                    </div>
                )}

                <div className="flex justify-end">
                    <button type="submit" disabled={saving} className="btn-primary">
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        {saving ? t('profile.saving') : t('profile.save')}
                    </button>
                </div>
            </form>
        </div>
    )
}
