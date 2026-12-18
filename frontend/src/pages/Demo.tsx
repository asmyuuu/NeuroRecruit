import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
    Sparkles, Upload, FileText, Loader2, Brain, CheckCircle2, XCircle,
    PlusCircle, ArrowLeft, Zap
} from 'lucide-react'
import { useTranslation, Trans } from 'react-i18next'
import { demoApi, DemoVacancy, DemoMatchResult } from '@/services/api'

export default function Demo() {
    const { t } = useTranslation()
    const [vacancies, setVacancies] = useState<DemoVacancy[]>([])
    const [selectedVacancy, setSelectedVacancy] = useState<DemoVacancy | null>(null)
    const [file, setFile] = useState<File | null>(null)
    const [useSample, setUseSample] = useState(true)
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState<DemoMatchResult | null>(null)
    const [error, setError] = useState('')

    useEffect(() => {
        demoApi.getVacancies()
            .then((data) => {
                setVacancies(data)
                if (data.length) setSelectedVacancy(data[0])
            })
            .catch(() => setError(t('demo.errLoad')))
    }, [t])

    const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0] ?? null
        setFile(f)
        if (f) setUseSample(false)
    }

    const handleMatch = async () => {
        if (!selectedVacancy) return
        setLoading(true)
        setError('')
        setResult(null)

        try {
            const data = await demoApi.match(
                selectedVacancy.id,
                useSample ? undefined : (file ?? undefined)
            )
            setResult(data)
        } catch (err: any) {
            setError(err.response?.data?.detail || t('demo.errCompute'))
        } finally {
            setLoading(false)
        }
    }

    const scoreColor =
        result && result.match_score >= 70 ? 'text-green-400'
        : result && result.match_score >= 50 ? 'text-yellow-400'
        : 'text-red-400'

    return (
        <div className="max-w-6xl mx-auto py-4 sm:py-8 animate-in">
            <Link to="/landing" className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-4 sm:mb-6 text-sm">
                <ArrowLeft className="w-4 h-4" />
                {t('demo.back')}
            </Link>

            <div className="mb-6 sm:mb-10">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass mb-4">
                    <Sparkles className="w-4 h-4 text-primary-400" />
                    <span className="text-sm text-gray-300">{t('demo.badge')}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-3">
                    <Trans
                        i18nKey="demo.title"
                        components={{ span: <span className="gradient-text" /> }}
                    />
                </h1>
                <p className="text-gray-400 text-base sm:text-lg">
                    {t('demo.subtitle')}
                </p>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 lg:gap-8">
                {/* Left side - inputs */}
                <div className="space-y-5 sm:space-y-6">
                    {/* Vacancies */}
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <h2 className="text-base sm:text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <FileText className="w-5 h-5 text-primary-400" />
                            {t('demo.step1')}
                        </h2>
                        <div className="space-y-2">
                            {vacancies.map((v) => (
                                <button
                                    key={v.id}
                                    onClick={() => setSelectedVacancy(v)}
                                    className={`w-full text-left p-3 sm:p-4 rounded-xl border transition-all ${
                                        selectedVacancy?.id === v.id
                                            ? 'bg-primary-500/15 border-primary-500/40'
                                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                                    }`}
                                >
                                    <div className="font-semibold text-white mb-1 text-sm sm:text-base">{v.title}</div>
                                    <div className="text-xs text-gray-400 line-clamp-2">{v.description}</div>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Resume */}
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <h2 className="text-base sm:text-lg font-bold text-white mb-4 flex items-center gap-2">
                            <Upload className="w-5 h-5 text-primary-400" />
                            {t('demo.step2')}
                        </h2>

                        <div className="space-y-3">
                            <button
                                onClick={() => { setUseSample(true); setFile(null) }}
                                className={`w-full text-left p-3 sm:p-4 rounded-xl border transition-all ${
                                    useSample
                                        ? 'bg-primary-500/15 border-primary-500/40'
                                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                                }`}
                            >
                                <div className="font-semibold text-white mb-1 text-sm sm:text-base">{t('demo.useSample')}</div>
                                <div className="text-xs text-gray-400">{t('demo.useSampleHint')}</div>
                            </button>

                            <label className={`block cursor-pointer p-3 sm:p-4 rounded-xl border transition-all ${
                                !useSample && file
                                    ? 'bg-primary-500/15 border-primary-500/40'
                                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                            }`}>
                                <input
                                    type="file"
                                    accept="application/pdf"
                                    onChange={handleFile}
                                    className="hidden"
                                />
                                <div className="font-semibold text-white mb-1 flex items-center gap-2 text-sm sm:text-base truncate">
                                    <Upload className="w-4 h-4 flex-shrink-0" />
                                    <span className="truncate">{file ? file.name : t('demo.uploadOwn')}</span>
                                </div>
                                <div className="text-xs text-gray-400">
                                    {file ? `${(file.size / 1024).toFixed(1)} KB` : t('demo.clickToUpload')}
                                </div>
                            </label>
                        </div>
                    </div>

                    <button
                        onClick={handleMatch}
                        disabled={!selectedVacancy || loading}
                        className="btn-primary w-full text-base sm:text-lg py-3 sm:py-4"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Zap className="w-5 h-5" />
                        )}
                        {loading ? t('demo.computing') : t('demo.compute')}
                    </button>

                    {error && (
                        <div className="p-3 rounded-lg bg-red-500/20 border border-red-500/50 text-red-400 text-sm">
                            {error}
                        </div>
                    )}
                </div>

                {/* Right side - result */}
                <div className="space-y-5 sm:space-y-6">
                    {!result && !loading && (
                        <div className="glass rounded-2xl p-8 sm:p-10 text-center">
                            <Brain className="w-14 h-14 sm:w-16 sm:h-16 text-primary-400/50 mx-auto mb-4" />
                            <p className="text-gray-400 text-sm sm:text-base">
                                {t('demo.resultPlaceholder')}
                            </p>
                        </div>
                    )}

                    {loading && (
                        <div className="glass rounded-2xl p-8 sm:p-10 text-center">
                            <Loader2 className="w-14 h-14 sm:w-16 sm:h-16 text-primary-400 mx-auto mb-4 animate-spin" />
                            <p className="text-white font-semibold mb-2">{t('demo.analyzing')}</p>
                            <p className="text-xs sm:text-sm text-gray-400">
                                {t('demo.analyzingPipeline')}
                            </p>
                        </div>
                    )}

                    {result && (
                        <>
                            <div className="glass rounded-2xl p-5 sm:p-6 text-center">
                                <div className="text-sm text-gray-400 mb-2">{t('demo.matchScore')}</div>
                                <div className={`text-5xl sm:text-7xl font-bold ${scoreColor} mb-3`}>
                                    {result.match_score.toFixed(1)}%
                                </div>
                                <div className="text-sm text-gray-400">
                                    {t('demo.forVacancy')} <span className="text-white font-semibold">{result.vacancy_title}</span>
                                </div>
                                <div className="mt-4 text-xs text-gray-500">
                                    {t('demo.source', { src: result.source === 'sample' ? t('demo.sourceSample') : t('demo.sourceUploaded') })}
                                </div>
                            </div>

                            <div className="glass rounded-2xl p-5 sm:p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-base sm:text-lg font-bold text-white">{t('demo.skillsMatch')}</h3>
                                    <span className="text-xl sm:text-2xl font-bold gradient-text">
                                        {result.skills_match_percentage.toFixed(0)}%
                                    </span>
                                </div>
                                <div className="text-xs text-gray-400 mb-4">
                                    {t('demo.skillsMatchSummary', { matched: result.total_matched, total: result.total_required })}
                                </div>

                                {result.matched_skills.length > 0 && (
                                    <div className="mb-4">
                                        <div className="flex items-center gap-2 text-sm font-semibold text-green-400 mb-2">
                                            <CheckCircle2 className="w-4 h-4" />
                                            {t('candidate.matchedSkills')} ({result.matched_skills.length})
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {result.matched_skills.map((s) => (
                                                <span key={s} className="px-2 py-0.5 text-xs rounded-md bg-green-500/15 text-green-300 border border-green-500/30">
                                                    {s}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {result.missing_skills.length > 0 && (
                                    <div className="mb-4">
                                        <div className="flex items-center gap-2 text-sm font-semibold text-red-400 mb-2">
                                            <XCircle className="w-4 h-4" />
                                            {t('candidate.missingSkills')} ({result.missing_skills.length})
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {result.missing_skills.map((s) => (
                                                <span key={s} className="px-2 py-0.5 text-xs rounded-md bg-red-500/15 text-red-300 border border-red-500/30">
                                                    {s}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {result.extra_skills.length > 0 && (
                                    <div>
                                        <div className="flex items-center gap-2 text-sm font-semibold text-primary-400 mb-2">
                                            <PlusCircle className="w-4 h-4" />
                                            {t('candidate.bonusSkills')} ({result.extra_skills.length})
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {result.extra_skills.slice(0, 12).map((s) => (
                                                <span key={s} className="px-2 py-0.5 text-xs rounded-md bg-primary-500/15 text-primary-300 border border-primary-500/30">
                                                    {s}
                                                </span>
                                            ))}
                                            {result.extra_skills.length > 12 && (
                                                <span className="text-xs text-gray-500 self-center">
                                                    +{result.extra_skills.length - 12}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="glass rounded-2xl p-5 sm:p-6 text-center">
                                <p className="text-sm text-gray-400 mb-3">
                                    {t('demo.signupHint')}
                                </p>
                                <Link to="/register" className="btn-primary inline-flex">
                                    {t('demo.signupCta')}
                                </Link>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}
