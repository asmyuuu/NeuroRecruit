import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Clock, Calendar, CheckCircle, XCircle, Loader2, Briefcase, MessageSquare, GraduationCap, Trophy } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { publicApi, interviewApi, type MyApplication, type InterviewSession } from '@/services/api'
import { cn } from '@/lib/utils'

const statusIcons = {
    clock: Clock,
    calendar: Calendar,
    check: CheckCircle,
    x: XCircle,
}

const statusColors = {
    blue: 'text-blue-400 bg-blue-500/20 border-blue-500/50',
    yellow: 'text-yellow-400 bg-yellow-500/20 border-yellow-500/50',
    green: 'text-green-400 bg-green-500/20 border-green-500/50',
    red: 'text-red-400 bg-red-500/20 border-red-500/50',
    gray: 'text-gray-400 bg-gray-500/20 border-gray-500/50',
}

export default function MyApplications() {
    const { t, i18n } = useTranslation()
    const [applications, setApplications] = useState<MyApplication[]>([])
    const [interviewByApp, setInterviewByApp] = useState<Record<number, InterviewSession | null>>({})
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadApplications()
    }, [])

    const loadApplications = async () => {
        try {
            const data = await publicApi.getMyApplications()
            setApplications(data)

            // Load latest interview session for each application (best-effort)
            const byApp: Record<number, InterviewSession | null> = {}
            await Promise.all(data.map(async (a) => {
                try {
                    const list = await interviewApi.sessions(a.id)
                    if (list.best_session_id) {
                        byApp[a.id] = list.items.find((s) => s.session_id === list.best_session_id) ?? list.items[0] ?? null
                    } else {
                        byApp[a.id] = list.items[0] ?? null
                    }
                } catch {
                    byApp[a.id] = null
                }
            }))
            setInterviewByApp(byApp)
        } catch (error) {
            console.error('Failed to load applications:', error)
        } finally {
            setLoading(false)
        }
    }

    const formatDate = (dateStr: string) => {
        const localeMap: Record<string, string> = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' }
        const locale = localeMap[i18n.language] || 'ru-RU'
        return new Date(dateStr).toLocaleDateString(locale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    const getStatusIcon = (iconName: string) => {
        return statusIcons[iconName as keyof typeof statusIcons] || Clock
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            </div>
        )
    }

    return (
        <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="mb-6 sm:mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold mb-2">
                    <span className="gradient-text">{t('myApps.title')}</span>
                </h1>
                <p className="text-sm sm:text-base text-gray-400">
                    {t('myApps.subtitle')}
                </p>
            </div>

            {/* Applications List */}
            {applications.length === 0 ? (
                <div className="glass rounded-xl p-12 text-center">
                    <FileText className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-300 mb-2">
                        {t('myApps.empty')}
                    </h3>
                    <p className="text-gray-500">
                        {t('myApps.emptyHint')}
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {applications.map((app) => {
                        const StatusIcon = getStatusIcon(app.status_color.icon)
                        const colorClass = statusColors[app.status_color.color as keyof typeof statusColors] || statusColors.gray

                        return (
                            <div
                                key={app.id}
                                className="glass rounded-xl p-6 hover:bg-white/[0.07] transition-all"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                    {/* Job Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-3 mb-2">
                                            <Briefcase className="w-5 h-5 text-primary-400 flex-shrink-0" />
                                            <h3 className="text-lg sm:text-xl font-semibold text-white">
                                                {app.vacancy_title}
                                            </h3>
                                        </div>
                                        <p className="text-gray-400 text-sm line-clamp-2 mb-3">
                                            {app.vacancy_description}
                                        </p>
                                        <div className="flex items-center gap-4 text-sm text-gray-500 flex-wrap">
                                            <div className="flex items-center gap-1.5">
                                                <Clock className="w-4 h-4" />
                                                {t('myApps.appliedAt', { date: formatDate(app.applied_at) })}
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-primary-400 font-medium">
                                                    {t('myApps.match')}: {app.match_score.toFixed(1)}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Status Badge */}
                                    <div className={cn(
                                        "flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg border font-medium text-sm self-start",
                                        colorClass
                                    )}>
                                        <StatusIcon className="w-5 h-5" />
                                        <span>
                                            {app.status === 'New' ? t('myApps.statusNew') :
                                             app.status === 'Interview' ? t('myApps.statusInterview') :
                                             app.status === 'Hired' ? t('myApps.statusHired') :
                                             app.status === 'Rejected' ? t('myApps.statusRejected') :
                                             app.status_color.label}
                                        </span>
                                    </div>
                                </div>

                                {/* Status Message */}
                                {app.status === 'Interview' && (
                                    <div className="mt-4 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-sm">
                                        🎉 Congratulations! The recruiter wants to interview you. Check your email for details.
                                    </div>
                                )}
                                {app.status === 'Hired' && (
                                    <div className="mt-4 p-3 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-sm">
                                        🎊 Amazing! You got the job! The recruiter will contact you soon with next steps.
                                    </div>
                                )}
                                {app.status === 'Rejected' && (
                                    <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
                                        Unfortunately, you were not selected for this position. Keep applying!
                                    </div>
                                )}

                                {/* Interview badge if completed */}
                                {interviewByApp[app.id] && (
                                    <div className="mt-4 p-3 rounded-lg bg-primary-500/10 border border-primary-500/30 flex items-center gap-3 flex-wrap">
                                        <Trophy className={cn(
                                            "w-5 h-5 flex-shrink-0",
                                            interviewByApp[app.id]!.overall_score >= 75 ? "text-green-400" :
                                            interviewByApp[app.id]!.overall_score >= 50 ? "text-yellow-400" : "text-red-400"
                                        )} />
                                        <div className="flex-1 text-sm min-w-0">
                                            <span className="text-gray-300">{t('myApps.interviewPassed')}: </span>
                                            <span className={cn(
                                                "font-bold",
                                                interviewByApp[app.id]!.overall_score >= 75 ? "text-green-400" :
                                                interviewByApp[app.id]!.overall_score >= 50 ? "text-yellow-400" : "text-red-400"
                                            )}>
                                                {interviewByApp[app.id]!.overall_score.toFixed(1)}%
                                            </span>
                                            <span className="text-xs text-gray-500 ml-2">
                                                {new Date(interviewByApp[app.id]!.completed_at).toLocaleDateString(({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' } as any)[i18n.language] || 'ru-RU')}
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {/* AI quick actions */}
                                <div className="mt-4 pt-4 border-t border-white/5 flex gap-2 flex-wrap">
                                    <Link
                                        to={`/chat/application/${app.id}`}
                                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 transition-colors"
                                    >
                                        <MessageSquare className="w-4 h-4" />
                                        {t('myApps.chat')}
                                    </Link>
                                    <Link
                                        to={`/interview/application/${app.id}`}
                                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 transition-colors"
                                    >
                                        <GraduationCap className="w-4 h-4" />
                                        {interviewByApp[app.id] ? t('myApps.retake') : t('myApps.passInterview')}
                                    </Link>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* Summary Stats */}
            {applications.length > 0 && (
                <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div className="glass rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-white">{applications.length}</div>
                        <div className="text-xs sm:text-sm text-gray-400">{t('myApps.totalApplied')}</div>
                    </div>
                    <div className="glass rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-blue-400">
                            {applications.filter(a => a.status === 'New').length}
                        </div>
                        <div className="text-xs sm:text-sm text-gray-400">{t('myApps.underReview')}</div>
                    </div>
                    <div className="glass rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-yellow-400">
                            {applications.filter(a => a.status === 'Interview').length}
                        </div>
                        <div className="text-xs sm:text-sm text-gray-400">{t('myApps.interviews')}</div>
                    </div>
                    <div className="glass rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-green-400">
                            {applications.filter(a => a.status === 'Hired').length}
                        </div>
                        <div className="text-xs sm:text-sm text-gray-400">{t('myApps.hired')}</div>
                    </div>
                </div>
            )}
        </div>
    )
}
