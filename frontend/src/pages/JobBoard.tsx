import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, Calendar, Upload, Loader2, CheckCircle, X, Search, FileText, GraduationCap, DollarSign } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { publicApi, type Vacancy } from '@/services/api'
import { cn } from '@/lib/utils'

export default function JobBoard() {
    const { t, i18n } = useTranslation()
    const [vacancies, setVacancies] = useState<Vacancy[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedVacancy, setSelectedVacancy] = useState<Vacancy | null>(null)
    const [applying, setApplying] = useState(false)
    const [applyResult, setApplyResult] = useState<{ success: boolean; matchScore?: number } | null>(null)
    const [searchTerm, setSearchTerm] = useState('')
    const fileInputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        loadVacancies()
    }, [])

    const loadVacancies = async () => {
        try {
            const data = await publicApi.getVacancies()
            setVacancies(data)
        } catch (error) {
            console.error('Failed to load vacancies:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleApply = async (file: File) => {
        if (!selectedVacancy) return

        setApplying(true)
        setApplyResult(null)

        try {
            const result = await publicApi.apply(selectedVacancy.id, file)
            setApplyResult({ success: true, matchScore: result.match_score })
            loadVacancies()
        } catch (error: any) {
            const message = error.response?.data?.detail || 'Failed to apply'
            setApplyResult({ success: false })
            alert(message)
        } finally {
            setApplying(false)
        }
    }

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            handleApply(file)
        }
    }

    const filteredVacancies = vacancies.filter(v =>
        v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.description.toLowerCase().includes(searchTerm.toLowerCase())
    )

    const formatDate = (dateStr: string) => {
        const localeMap: Record<string, string> = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' }
        const locale = localeMap[i18n.language] || 'en-US'
        return new Date(dateStr).toLocaleDateString(locale, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        })
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            </div>
        )
    }

    return (
        <div className="max-w-6xl mx-auto">
            {/* Header */}
            <div className="mb-6 sm:mb-8">
                <h1 className="text-2xl sm:text-3xl font-bold mb-2">
                    <span className="gradient-text">{t('jobBoard.title')}</span>
                </h1>
                <p className="text-sm sm:text-base text-gray-400">
                    {t('jobBoard.subtitle', { count: vacancies.length })}
                </p>
            </div>

            {/* Search */}
            <div className="relative mb-6">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={t('jobBoard.searchPlaceholder')}
                    className="w-full pl-12 py-3"
                />
            </div>

            {/* Job List */}
            {filteredVacancies.length === 0 ? (
                <div className="glass rounded-xl p-12 text-center">
                    <Briefcase className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-300 mb-2">
                        No vacancies found
                    </h3>
                    <p className="text-gray-500">
                        {searchTerm ? 'Try a different search term' : 'Check back later for new opportunities'}
                    </p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {filteredVacancies.map((vacancy) => (
                        <div
                            key={vacancy.id}
                            className="glass rounded-xl p-6 hover:bg-white/[0.07] transition-all cursor-pointer group"
                            onClick={() => setSelectedVacancy(vacancy)}
                        >
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="text-xl font-semibold text-white group-hover:text-primary-400 transition-colors">
                                            {vacancy.title}
                                        </h3>
                                        {vacancy.requires_interview && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-accent-violet/20 text-accent-violet border border-accent-violet/30">
                                                <GraduationCap className="w-3 h-3" />
                                                {t('jobBoard.interviewRequired')}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-gray-400 mt-2 line-clamp-2">
                                        {vacancy.description}
                                    </p>
                                    <div className="flex items-center gap-4 mt-4 text-sm text-gray-500 flex-wrap">
                                        <div className="flex items-center gap-1.5">
                                            <Calendar className="w-4 h-4" />
                                            Posted {formatDate(vacancy.created_at)}
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <FileText className="w-4 h-4" />
                                            {vacancy.candidate_count || 0} applicants
                                        </div>
                                        {vacancy.salary_min && vacancy.salary_max && (
                                            <div className="flex items-center gap-1.5 text-primary-400">
                                                <DollarSign className="w-4 h-4" />
                                                {vacancy.salary_min.toLocaleString()} – {vacancy.salary_max.toLocaleString()} {vacancy.salary_currency || 'KZT'}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {vacancy.requires_interview ? (
                                    <Link
                                        to={`/apply/${vacancy.id}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="btn-primary flex-shrink-0 text-sm whitespace-nowrap"
                                    >
                                        <GraduationCap className="w-4 h-4" />
                                        {t('jobBoard.interviewAndApply')}
                                    </Link>
                                ) : (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation()
                                            setSelectedVacancy(vacancy)
                                        }}
                                        className="btn-primary flex-shrink-0 text-sm whitespace-nowrap"
                                    >
                                        {t('jobBoard.applyNow')}
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Apply Modal */}
            {selectedVacancy && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.8)' }}
                    onClick={() => {
                        setSelectedVacancy(null)
                        setApplyResult(null)
                    }}
                >
                    <div
                        className="bg-surface-900 border border-white/20 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-start justify-between p-6 border-b border-white/10">
                            <div>
                                <h3 className="text-2xl font-bold text-white">{selectedVacancy.title}</h3>
                                <div className="flex items-center gap-3 mt-2 text-sm text-gray-400">
                                    <span>Posted {formatDate(selectedVacancy.created_at)}</span>
                                    <span>•</span>
                                    <span>{selectedVacancy.candidate_count || 0} applicants</span>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    setSelectedVacancy(null)
                                    setApplyResult(null)
                                }}
                                className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6">
                            <h4 className="text-sm font-medium text-gray-300 mb-3">Job Description</h4>
                            <div className="bg-surface-800 rounded-lg p-4 text-gray-300 whitespace-pre-wrap mb-6">
                                {selectedVacancy.description}
                            </div>

                            {/* Apply Section */}
                            {applyResult?.success ? (
                                <div className="text-center py-8">
                                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-500/20 mb-4">
                                        <CheckCircle className="w-8 h-8 text-green-400" />
                                    </div>
                                    <h4 className="text-xl font-semibold text-white mb-2">Application Submitted!</h4>
                                    <p className="text-gray-400 mb-4">
                                        Your resume has been analyzed by our AI system
                                    </p>
                                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500/20 text-primary-400">
                                        Match Score: <span className="font-bold">{applyResult.matchScore?.toFixed(1)}%</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept=".pdf"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={applying}
                                        className={cn(
                                            "w-full py-4 rounded-xl border-2 border-dashed transition-all",
                                            "flex flex-col items-center justify-center gap-3",
                                            applying
                                                ? "border-gray-600 bg-gray-800/50"
                                                : "border-primary-500/50 hover:border-primary-500 hover:bg-primary-500/10"
                                        )}
                                    >
                                        {applying ? (
                                            <>
                                                <Loader2 className="w-8 h-8 animate-spin text-primary-400" />
                                                <span className="text-gray-400">Analyzing your resume...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Upload className="w-8 h-8 text-primary-400" />
                                                <span className="text-white font-medium">Upload Your Resume (PDF)</span>
                                                <span className="text-gray-500 text-sm">Click to select a file</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
