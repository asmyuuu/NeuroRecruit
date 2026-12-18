import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
    ArrowLeft, GraduationCap, Loader2, Timer, Play, RotateCcw, Sparkles,
    Trophy, Upload, CheckCircle2, Lock, AlertCircle, History, ArrowRight,
} from 'lucide-react'
import { useTranslation, Trans } from 'react-i18next'
import {
    publicApi, interviewApi, type Vacancy, type InterviewQuestion,
    type InterviewQuestionResult, type PreInterviewStatus,
} from '@/services/api'
import { cn } from '@/lib/utils'

type Stage = 'idle' | 'loading' | 'in-progress' | 'scoring' | 'done' | 'apply' | 'applied'

const QUESTION_SECONDS = 120

export default function ApplyWithInterview() {
    const { vacancyId } = useParams()
    const vacId = vacancyId ? parseInt(vacancyId, 10) : null
    const navigate = useNavigate()
    const { t, i18n } = useTranslation()

    const [vacancy, setVacancy] = useState<Vacancy | null>(null)
    const [status, setStatus] = useState<PreInterviewStatus | null>(null)
    const [stage, setStage] = useState<Stage>('idle')
    const [questions, setQuestions] = useState<InterviewQuestion[]>([])
    const [mode, setMode] = useState<'openai' | 'fallback'>('fallback')
    const [answers, setAnswers] = useState<string[]>([])
    const [activeIdx, setActiveIdx] = useState(0)
    const [secondsLeft, setSecondsLeft] = useState(QUESTION_SECONDS)
    const [results, setResults] = useState<InterviewQuestionResult[]>([])
    const [overall, setOverall] = useState(0)
    const [error, setError] = useState('')
    const [applying, setApplying] = useState(false)
    const [appliedResult, setAppliedResult] = useState<{ match: number; best: number; appId: number } | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)

    // Load vacancy + status
    useEffect(() => {
        if (!vacId) return
        let cancelled = false
        Promise.all([publicApi.getVacancy(vacId), interviewApi.preStatus(vacId)])
            .then(([v, s]) => {
                if (cancelled) return
                setVacancy(v)
                setStatus(s)
                if (s.already_applied) {
                    setStage('applied')
                } else if (s.sessions.length > 0 && s.attempts_left === 0) {
                    setStage('apply')
                }
            })
            .catch((err) => setError(err.response?.data?.detail || t('apply.errorGenerate')))
        return () => { cancelled = true }
    }, [vacId])

    // Timer
    useEffect(() => {
        if (stage !== 'in-progress') return
        if (secondsLeft <= 0) {
            handleNext()
            return
        }
        const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
        return () => clearTimeout(t)
    }, [stage, secondsLeft])

    const preventPaste = (e: React.ClipboardEvent) => e.preventDefault()
    const preventContextMenu = (e: React.MouseEvent) => e.preventDefault()

    const handleStart = async () => {
        if (!vacId) return
        setError('')
        setStage('loading')
        try {
            const data = await interviewApi.preGenerate(vacId)
            setQuestions(data.questions)
            setMode(data.mode)
            setAnswers(new Array(data.questions.length).fill(''))
            setActiveIdx(0)
            setSecondsLeft(QUESTION_SECONDS)
            setStage('in-progress')
        } catch (err: any) {
            setError(err.response?.data?.detail || t('apply.errorGenerate'))
            setStage('idle')
        }
    }

    const handleNext = () => {
        if (activeIdx < questions.length - 1) {
            setActiveIdx((i) => i + 1)
            setSecondsLeft(QUESTION_SECONDS)
        } else {
            void handleSubmit()
        }
    }

    const handleSubmit = async () => {
        if (!vacId) return
        setError('')
        setStage('scoring')
        try {
            const payload = questions.map((q, i) => ({
                question: q.question,
                expected_keywords: q.expected_keywords,
                skill: q.skill,
                answer: answers[i] || '',
            }))
            const data = await interviewApi.preScore(vacId, payload)
            setResults(data.results)
            setOverall(data.overall_score)
            setStage('done')
            // Refresh status
            try {
                const s = await interviewApi.preStatus(vacId)
                setStatus(s)
            } catch { /* ignore */ }
        } catch (err: any) {
            setError(err.response?.data?.detail || t('apply.errorScore'))
            setStage('in-progress')
        }
    }

    const handleResetForRetry = () => {
        setStage('idle')
        setQuestions([])
        setAnswers([])
        setResults([])
        setOverall(0)
        setActiveIdx(0)
        setSecondsLeft(QUESTION_SECONDS)
        setError('')
    }

    const handleProceedToApply = () => setStage('apply')

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file || !vacId) return
        setApplying(true)
        setError('')
        try {
            const data = await interviewApi.applyAfterInterview(vacId, file)
            setAppliedResult({ match: data.match_score, best: data.best_interview_score, appId: data.application_id })
            setStage('applied')
        } catch (err: any) {
            setError(err.response?.data?.detail || t('apply.errorApply'))
        } finally {
            setApplying(false)
            if (fileInputRef.current) fileInputRef.current.value = ''
        }
    }

    if (!vacId) {
        return <div className="text-center py-12 text-gray-400">Vacancy id missing</div>
    }
    if (!vacancy || !status) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            </div>
        )
    }

    const minutes = Math.floor(secondsLeft / 60)
    const seconds = secondsLeft % 60
    const timerLow = secondsLeft < 30
    const overallColor =
        overall >= 75 ? 'text-green-400' : overall >= 50 ? 'text-yellow-400' : 'text-red-400'
    const bestSoFar = status.best_score ?? 0

    return (
        <div className="max-w-5xl mx-auto py-4 sm:py-6 animate-in">
            <Link to="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-4 sm:mb-6 text-sm">
                <ArrowLeft className="w-4 h-4" />
                {t('apply.backToList')}
            </Link>

            {/* Header */}
            <div className="mb-6 flex flex-col sm:flex-row sm:flex-wrap items-start sm:justify-between gap-3">
                <div className="flex-1 min-w-0">
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-accent-violet/20 text-accent-violet border border-accent-violet/30 text-xs font-medium mb-3">
                        <GraduationCap className="w-3 h-3" />
                        {t('apply.requiredBadge')}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-white">{vacancy.title}</h1>
                    <p className="text-sm text-gray-400 mt-1">
                        {t('apply.intro', { count: status.max_attempts })}
                    </p>
                </div>
                {status.sessions.length > 0 && (
                    <div className="text-left sm:text-right">
                        <div className="text-xs text-gray-400">{t('apply.bestScore')}</div>
                        <div className={cn(
                            "text-2xl sm:text-3xl font-bold",
                            bestSoFar >= 75 ? 'text-green-400' :
                            bestSoFar >= 50 ? 'text-yellow-400' : 'text-red-400'
                        )}>{bestSoFar.toFixed(1)}%</div>
                    </div>
                )}
            </div>

            {error && (
                <div className="p-3 mb-4 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                </div>
            )}

            {/* Already applied */}
            {stage === 'applied' && (
                <div className="glass rounded-2xl p-6 sm:p-8 text-center">
                    <CheckCircle2 className="w-12 h-12 sm:w-14 sm:h-14 text-green-400 mx-auto mb-4" />
                    <h2 className="text-lg sm:text-xl font-bold text-white mb-2">{t('apply.applied')}</h2>
                    {appliedResult && (
                        <div className="space-y-1 mb-6">
                            <div className="text-gray-300 text-sm sm:text-base">Match Score: <span className="font-bold text-primary-400">{appliedResult.match.toFixed(1)}%</span></div>
                            <div className="text-gray-300 text-sm sm:text-base">{t('apply.bestScore')}: <span className="font-bold text-green-400">{appliedResult.best.toFixed(1)}%</span></div>
                        </div>
                    )}
                    {!appliedResult && status.already_applied && (
                        <p className="text-gray-400 mb-6">{t('apply.alreadyApplied')}</p>
                    )}
                    <Link to="/my-applications" className="btn-primary">
                        {t('apply.myApps')}
                    </Link>
                </div>
            )}

            {/* Past sessions list */}
            {(stage === 'idle' || stage === 'apply') && status.sessions.length > 0 && (
                <div className="glass rounded-2xl p-5 sm:p-6 mb-4">
                    <div className="flex items-center gap-3 mb-4 flex-wrap">
                        <History className="w-5 h-5 text-primary-400" />
                        <h3 className="text-base sm:text-lg font-bold text-white">{t('apply.pastAttempts')}</h3>
                        <span className="sm:ml-auto text-xs sm:text-sm text-gray-400">
                            {t('apply.attemptsUsed', { used: status.attempts_used, max: status.max_attempts })}
                        </span>
                    </div>
                    <div className="space-y-2">
                        {status.sessions.map((s, idx) => {
                            const isBest = s.overall_score === bestSoFar && bestSoFar > 0
                            const localeMap: Record<string, string> = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' }
                            return (
                                <div key={s.session_id} className={cn(
                                    "flex items-center gap-3 p-3 rounded-lg border",
                                    isBest
                                        ? "bg-green-500/10 border-green-500/30"
                                        : "bg-white/5 border-white/10",
                                )}>
                                    {isBest && <Trophy className="w-5 h-5 text-green-400 flex-shrink-0" />}
                                    <div className={cn(
                                        "text-lg sm:text-xl font-bold flex-shrink-0",
                                        s.overall_score >= 75 ? 'text-green-400' :
                                        s.overall_score >= 50 ? 'text-yellow-400' : 'text-red-400'
                                    )}>{s.overall_score.toFixed(1)}%</div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm text-white">
                                            {t('apply.attemptN', { n: status.sessions.length - idx })} {isBest && <span className="text-xs text-green-400 ml-1">{t('apply.bestLabel')}</span>}
                                        </div>
                                        <div className="text-xs text-gray-500 truncate">
                                            {new Date(s.completed_at).toLocaleString(localeMap[i18n.language] || 'ru-RU')} • {s.mode === 'openai' ? t('chat.modeOpenAI') : t('chat.modeRule')}
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* IDLE — start or retry */}
            {stage === 'idle' && (
                <div className="glass rounded-2xl p-6 sm:p-8 text-center">
                    <Sparkles className="w-12 h-12 sm:w-14 sm:h-14 text-primary-400 mx-auto mb-4" />
                    <h2 className="text-lg sm:text-xl font-bold text-white mb-2">
                        {status.sessions.length > 0 ? t('apply.retryQuestion') : t('apply.ready')}
                    </h2>
                    <ul className="text-sm text-gray-400 max-w-lg mx-auto mb-6 space-y-2 text-left list-disc pl-6">
                        <li>{t('apply.bullets.generate')}</li>
                        <li>{t('apply.bullets.timer')}</li>
                        <li>
                            <Trans
                                i18nKey="apply.bullets.attempts"
                                values={{ left: status.attempts_left, max: status.max_attempts }}
                                components={{ strong: <strong className="text-white" /> }}
                            />
                        </li>
                        <li>{t('apply.bullets.best')}</li>
                        <li>{t('apply.bullets.antiCheat')}</li>
                    </ul>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:justify-center items-stretch sm:items-center">
                        {status.attempts_left > 0 ? (
                            <button onClick={handleStart} className="btn-primary">
                                <Play className="w-4 h-4" />
                                {status.sessions.length > 0 ? t('apply.retakeInterview') : t('apply.startInterview')}
                            </button>
                        ) : (
                            <div className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400">
                                <Lock className="w-4 h-4" />
                                {t('apply.attemptsExhausted')}
                            </div>
                        )}
                        {status.sessions.length > 0 && (
                            <button onClick={handleProceedToApply} className="btn-secondary">
                                <ArrowRight className="w-4 h-4" />
                                {t('apply.proceedToApply')}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* LOADING */}
            {stage === 'loading' && (
                <div className="glass rounded-2xl p-8 sm:p-10 text-center">
                    <Loader2 className="w-12 h-12 text-primary-400 mx-auto mb-3 animate-spin" />
                    <p className="text-white font-semibold text-sm sm:text-base">{t('apply.loadingQuestions')}</p>
                </div>
            )}

            {/* IN PROGRESS */}
            {stage === 'in-progress' && questions.length > 0 && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between text-sm text-gray-400 gap-3">
                        <div className="text-xs sm:text-sm">
                            {t('apply.questionN', { current: activeIdx + 1, total: questions.length })}
                        </div>
                        <div className={cn(
                            "flex items-center gap-2 font-mono font-bold",
                            timerLow ? 'text-red-400 animate-pulse' : 'text-primary-400',
                        )}>
                            <Timer className="w-4 h-4" />
                            {minutes.toString().padStart(2, '0')}:{seconds.toString().padStart(2, '0')}
                        </div>
                    </div>

                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-primary-500 to-accent-violet transition-all"
                            style={{ width: `${((activeIdx + 1) / questions.length) * 100}%` }}
                        />
                    </div>

                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <div className="text-xs uppercase text-primary-400 font-semibold mb-2 tracking-wider">
                            {questions[activeIdx].skill}
                        </div>
                        <h3 className="text-base sm:text-lg font-semibold text-white mb-4 leading-relaxed">
                            {questions[activeIdx].question}
                        </h3>
                        <textarea
                            value={answers[activeIdx]}
                            onChange={(e) => setAnswers((prev) => {
                                const next = [...prev]
                                next[activeIdx] = e.target.value
                                return next
                            })}
                            onPaste={preventPaste}
                            onContextMenu={preventContextMenu}
                            rows={8}
                            placeholder={t('apply.answerPlaceholder')}
                            className="w-full"
                            autoFocus
                        />
                        <div className="text-xs text-gray-500 mt-1">
                            {t('apply.wordCount', { count: answers[activeIdx].split(/\s+/).filter(Boolean).length })}
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                        <div className="text-xs text-gray-500">
                            {mode === 'openai' ? t('apply.modeOpenAI') : t('apply.modeRule')}
                        </div>
                        <button onClick={handleNext} className="btn-primary">
                            {activeIdx < questions.length - 1 ? (
                                <>{t('common.next')} <ArrowRight className="w-4 h-4" /></>
                            ) : (
                                <><CheckCircle2 className="w-4 h-4" /> {t('common.finish')}</>
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* SCORING */}
            {stage === 'scoring' && (
                <div className="glass rounded-2xl p-8 sm:p-10 text-center">
                    <Loader2 className="w-12 h-12 text-primary-400 mx-auto mb-3 animate-spin" />
                    <p className="text-white font-semibold text-sm sm:text-base">{t('apply.scoring')}</p>
                </div>
            )}

            {/* DONE — show this attempt + offer apply or retry */}
            {stage === 'done' && (
                <div className="space-y-4">
                    <div className="glass rounded-2xl p-6 sm:p-8 text-center">
                        <Trophy className="w-10 h-10 sm:w-12 sm:h-12 text-primary-400 mx-auto mb-3" />
                        <div className="text-sm text-gray-400 mb-1">{t('apply.thisAttempt')}</div>
                        <div className={cn("text-5xl sm:text-6xl font-bold mb-2", overallColor)}>{overall.toFixed(1)}%</div>
                        <p className="text-sm text-gray-400">
                            {overall >= 75 ? t('apply.excellent') :
                                overall >= 50 ? t('apply.ok') :
                                t('apply.weak')}
                        </p>
                    </div>

                    {results.map((r, i) => (
                        <details key={i} className="glass rounded-2xl">
                            <summary className="cursor-pointer p-4 flex items-center justify-between gap-3">
                                <div className="flex-1 min-w-0">
                                    <div className="text-xs text-primary-400 uppercase tracking-wider">{t('apply.skill', { skill: r.skill, n: i + 1 })}</div>
                                    <div className="text-sm font-semibold text-white">{r.question}</div>
                                </div>
                                <div className={cn(
                                    "text-xl font-bold flex-shrink-0",
                                    r.score >= 75 ? 'text-green-400' :
                                    r.score >= 50 ? 'text-yellow-400' : 'text-red-400'
                                )}>{r.score}</div>
                            </summary>
                            <div className="px-4 pb-4">
                                <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-3">
                                    <div className="text-center bg-white/5 rounded-lg py-2">
                                        <div className="text-[10px] sm:text-xs text-gray-400">{t('apply.keywords')}</div>
                                        <div className="text-sm font-bold text-white">{r.keyword_coverage}%</div>
                                    </div>
                                    <div className="text-center bg-white/5 rounded-lg py-2">
                                        <div className="text-[10px] sm:text-xs text-gray-400">{t('apply.length')}</div>
                                        <div className="text-sm font-bold text-white">{r.length_score}%</div>
                                    </div>
                                    <div className="text-center bg-white/5 rounded-lg py-2">
                                        <div className="text-[10px] sm:text-xs text-gray-400">{t('apply.semantic')}</div>
                                        <div className="text-sm font-bold text-white">{r.semantic_score}%</div>
                                    </div>
                                </div>
                                <p className="text-sm text-gray-300 leading-relaxed">{r.feedback}</p>
                            </div>
                        </details>
                    ))}

                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:justify-center gap-3 pt-4">
                        {(status?.attempts_left ?? 0) > 0 && (
                            <button onClick={handleResetForRetry} className="btn-secondary">
                                <RotateCcw className="w-4 h-4" />
                                {t('apply.attemptsLeft', { left: status?.attempts_left ?? 0 })}
                            </button>
                        )}
                        <button onClick={handleProceedToApply} className="btn-primary">
                            <ArrowRight className="w-4 h-4" />
                            {t('apply.proceedToApply')}
                        </button>
                    </div>
                </div>
            )}

            {/* APPLY — upload PDF */}
            {stage === 'apply' && (
                <div className="glass rounded-2xl p-6 sm:p-8">
                    <div className="text-center mb-6">
                        <Upload className="w-12 h-12 sm:w-14 sm:h-14 text-primary-400 mx-auto mb-4" />
                        <h2 className="text-lg sm:text-xl font-bold text-white mb-2">{t('apply.uploadTitle')}</h2>
                        <p className="text-sm text-gray-400">
                            <Trans
                                i18nKey="apply.uploadHint"
                                values={{ score: bestSoFar.toFixed(1) }}
                                components={{ strong: <span className="font-bold text-green-400" /> }}
                            />
                        </p>
                    </div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        onChange={handleFileChange}
                        className="hidden"
                    />
                    <div className="text-center">
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={applying}
                            className={cn(
                                "w-full py-6 rounded-xl border-2 border-dashed transition-all flex flex-col items-center gap-3",
                                applying ? "border-gray-600 bg-gray-800/50" : "border-primary-500/50 hover:border-primary-500 hover:bg-primary-500/10",
                            )}
                        >
                            {applying ? (
                                <>
                                    <Loader2 className="w-7 h-7 sm:w-8 sm:h-8 animate-spin text-primary-400" />
                                    <span className="text-gray-400 text-sm sm:text-base">{t('apply.analyzing')}</span>
                                </>
                            ) : (
                                <>
                                    <Upload className="w-7 h-7 sm:w-8 sm:h-8 text-primary-400" />
                                    <span className="text-white font-medium text-sm sm:text-base">{t('apply.uploadButton')}</span>
                                    <span className="text-gray-500 text-xs sm:text-sm">{t('apply.clickToSelect')}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
