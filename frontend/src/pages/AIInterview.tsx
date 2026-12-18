import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
    ArrowLeft, GraduationCap, Loader2, Timer, CheckCircle2,
    Play, RotateCcw, Sparkles, Trophy, History
} from 'lucide-react'
import { useTranslation, Trans } from 'react-i18next'
import {
    interviewApi, type InterviewQuestion, type InterviewQuestionResult,
    type InterviewSession,
} from '@/services/api'

type Stage = 'idle' | 'loading' | 'in-progress' | 'scoring' | 'done'

const QUESTION_SECONDS = 120

export default function AIInterview() {
    const { applicationId, candidateId, vacancyId } = useParams()
    const { t, i18n } = useTranslation()
    const appId = applicationId ? parseInt(applicationId, 10) : null

    const [stage, setStage] = useState<Stage>('idle')
    const [questions, setQuestions] = useState<InterviewQuestion[]>([])
    const [vacancyTitle, setVacancyTitle] = useState('')
    const [mode, setMode] = useState<'openai' | 'fallback'>('fallback')
    const [answers, setAnswers] = useState<string[]>([])
    const [activeIdx, setActiveIdx] = useState(0)
    const [secondsLeft, setSecondsLeft] = useState(QUESTION_SECONDS)
    const [results, setResults] = useState<InterviewQuestionResult[]>([])
    const [overall, setOverall] = useState(0)
    const [error, setError] = useState('')
    const [pastSessions, setPastSessions] = useState<InterviewSession[]>([])
    const [bestSessionId, setBestSessionId] = useState<number | null>(null)
    const [maxAttempts, setMaxAttempts] = useState<number>(3)
    const [attemptsLeft, setAttemptsLeft] = useState<number>(3)
    const [historyLoading, setHistoryLoading] = useState(true)

    // Load past interview sessions on first render
    useEffect(() => {
        if (!appId) return
        let cancelled = false
        interviewApi.sessions(appId)
            .then((data) => {
                if (cancelled) return
                setPastSessions(data.items)
                setBestSessionId(data.best_session_id)
                setMaxAttempts(data.max_attempts)
                setAttemptsLeft(data.attempts_left)
            })
            .catch(() => { /* ignore */ })
            .finally(() => { if (!cancelled) setHistoryLoading(false) })
        return () => { cancelled = true }
    }, [appId])

    // Timer
    useEffect(() => {
        if (stage !== 'in-progress') return
        if (secondsLeft <= 0) {
            // Auto-advance on timer expiry
            handleNext()
            return
        }
        const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
        return () => clearTimeout(t)
    }, [stage, secondsLeft])

    // Anti-paste light protection
    const preventPaste = (e: React.ClipboardEvent) => e.preventDefault()
    const preventContextMenu = (e: React.MouseEvent) => e.preventDefault()

    const handleStart = async () => {
        if (!appId) return
        setError('')
        setStage('loading')
        try {
            const data = await interviewApi.generate(appId)
            setQuestions(data.questions)
            setVacancyTitle(data.vacancy_title)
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
        if (!appId) return
        setError('')
        setStage('scoring')
        try {
            const payload = questions.map((q, i) => ({
                question: q.question,
                expected_keywords: q.expected_keywords,
                skill: q.skill,
                answer: answers[i] || '',
            }))
            const data = await interviewApi.score(appId, payload)
            setResults(data.results)
            setOverall(data.overall_score)
            setStage('done')
            // Refresh past sessions list so the new one shows up after reset
            try {
                const fresh = await interviewApi.sessions(appId)
                setPastSessions(fresh.items)
                setBestSessionId(fresh.best_session_id)
                setMaxAttempts(fresh.max_attempts)
                setAttemptsLeft(fresh.attempts_left)
            } catch {
                /* ignore */
            }
        } catch (err: any) {
            setError(err.response?.data?.detail || t('apply.errorScore'))
            setStage('in-progress')
        }
    }

    const handleReset = () => {
        setStage('idle')
        setQuestions([])
        setAnswers([])
        setResults([])
        setOverall(0)
        setActiveIdx(0)
        setSecondsLeft(QUESTION_SECONDS)
        setError('')
    }

    if (!appId) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-400">Application id is missing</p>
            </div>
        )
    }

    const minutes = Math.floor(secondsLeft / 60)
    const seconds = secondsLeft % 60
    const timerLow = secondsLeft < 30

    const overallColor =
        overall >= 75 ? 'text-green-400' : overall >= 50 ? 'text-yellow-400' : 'text-red-400'

    return (
        <div className="max-w-5xl mx-auto py-4 sm:py-6 animate-in">
            <Link
                to={vacancyId && candidateId ? `/vacancy/${vacancyId}/candidate/${candidateId}` : '/'}
                className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-4 sm:mb-6 text-sm"
            >
                <ArrowLeft className="w-4 h-4" />
                {t('common.back')}
            </Link>

            <div className="mb-5 sm:mb-6 flex items-center gap-3">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center flex-shrink-0">
                    <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold text-white">{t('interview.title')}</h1>
                    <p className="text-xs sm:text-sm text-gray-400">{t('interview.subtitle')}</p>
                </div>
            </div>

            {error && (
                <div className="p-3 mb-4 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 text-sm">
                    {error}
                </div>
            )}

            {/* Past sessions (shown above idle) */}
            {stage === 'idle' && !historyLoading && pastSessions.length > 0 && (
                <div className="glass rounded-2xl p-5 sm:p-6 mb-4">
                    <div className="flex items-center gap-3 mb-4 flex-wrap">
                        <History className="w-5 h-5 text-primary-400" />
                        <h3 className="text-base sm:text-lg font-bold text-white">{t('apply.pastAttempts')}</h3>
                        <span className="sm:ml-auto text-xs sm:text-sm text-gray-400">
                            {t('interview.attemptsLabel', { used: pastSessions.length, max: maxAttempts })}
                        </span>
                    </div>
                    <div className="space-y-2">
                        {pastSessions.map((s, idx) => (
                            <details key={s.session_id} className="group" open={idx === 0}>
                                <summary className="cursor-pointer flex items-center justify-between gap-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                                    <div className="flex items-center gap-3 min-w-0">
                                        {s.session_id === bestSessionId && (
                                            <span title={t('candidate.bestLabel')}><Trophy className="w-5 h-5 text-green-400 flex-shrink-0" /></span>
                                        )}
                                        <div className={`text-lg sm:text-xl font-bold flex-shrink-0 ${
                                            s.overall_score >= 75 ? 'text-green-400' :
                                            s.overall_score >= 50 ? 'text-yellow-400' : 'text-red-400'
                                        }`}>{s.overall_score.toFixed(1)}%</div>
                                        <div className="min-w-0">
                                            <div className="text-sm text-white truncate">
                                                {t('apply.attemptN', { n: pastSessions.length - idx })} {s.session_id === bestSessionId && <span className="text-xs text-green-400 ml-1">{t('apply.bestLabel')}</span>}
                                            </div>
                                            <div className="text-xs text-gray-500 truncate">
                                                {new Date(s.completed_at).toLocaleString(({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' } as any)[i18n.language] || 'ru-RU')} • {s.mode === 'openai' ? t('chat.modeOpenAI') : t('chat.modeRule')}
                                            </div>
                                        </div>
                                    </div>
                                    <span className="text-xs text-gray-400 group-open:hidden flex-shrink-0">{t('candidate.expand')}</span>
                                    <span className="text-xs text-gray-400 hidden group-open:inline flex-shrink-0">{t('candidate.collapse')}</span>
                                </summary>
                                <div className="mt-2 space-y-2">
                                    {s.results.map((r, ri) => (
                                        <div key={ri} className="p-3 rounded-lg bg-surface-800 border border-white/5">
                                            <div className="flex justify-between gap-3 mb-1">
                                                <div className="text-sm text-white flex-1">{r.question}</div>
                                                <div className={`text-lg font-bold ${
                                                    r.score >= 75 ? 'text-green-400' :
                                                    r.score >= 50 ? 'text-yellow-400' : 'text-red-400'
                                                }`}>{r.score}</div>
                                            </div>
                                            <p className="text-xs text-gray-400 leading-relaxed">{r.feedback}</p>
                                        </div>
                                    ))}
                                </div>
                            </details>
                        ))}
                    </div>
                </div>
            )}

            {/* IDLE */}
            {stage === 'idle' && (
                <div className="glass rounded-2xl p-6 sm:p-8 text-center">
                    <Sparkles className="w-12 h-12 sm:w-14 sm:h-14 text-primary-400 mx-auto mb-4" />
                    <h2 className="text-lg sm:text-xl font-bold text-white mb-2">
                        {pastSessions.length > 0 ? t('interview.retryQuestion') : t('interview.ready')}
                    </h2>
                    <ul className="text-sm text-gray-400 max-w-lg mx-auto mb-6 space-y-2 text-left list-disc pl-6">
                        <li>{t('interview.bullets.generate')}</li>
                        <li>{t('interview.bullets.timer')}</li>
                        <li>{t('interview.bullets.score')}</li>
                        <li>
                            <Trans
                                i18nKey="interview.bullets.attempts"
                                values={{ left: attemptsLeft, max: maxAttempts }}
                                components={{ strong: <strong className="text-white" /> }}
                            />
                        </li>
                        <li>{t('interview.bullets.visible')}</li>
                        <li>{t('interview.bullets.antiCheat')}</li>
                    </ul>
                    {attemptsLeft > 0 ? (
                        <button onClick={handleStart} className="btn-primary">
                            <Play className="w-4 h-4" />
                            {pastSessions.length > 0 ? t('interview.retake') : t('interview.start')}
                        </button>
                    ) : (
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400">
                            {t('interview.attemptsExhausted')}
                        </div>
                    )}
                </div>
            )}

            {/* LOADING */}
            {stage === 'loading' && (
                <div className="glass rounded-2xl p-8 sm:p-10 text-center">
                    <Loader2 className="w-12 h-12 text-primary-400 mx-auto mb-3 animate-spin" />
                    <p className="text-white font-semibold text-sm sm:text-base">{t('interview.loading')}</p>
                </div>
            )}

            {/* IN PROGRESS */}
            {stage === 'in-progress' && questions.length > 0 && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between text-sm text-gray-400 gap-3 flex-wrap">
                        <div className="text-xs sm:text-sm">
                            {t('apply.questionN', { current: activeIdx + 1, total: questions.length })}
                            <span className="ml-3 text-xs text-gray-500">{vacancyTitle}</span>
                        </div>
                        <div className={`flex items-center gap-2 font-mono font-bold ${timerLow ? 'text-red-400 animate-pulse' : 'text-primary-400'}`}>
                            <Timer className="w-4 h-4" />
                            {minutes.toString().padStart(2, '0')}:{seconds.toString().padStart(2, '0')}
                        </div>
                    </div>

                    {/* Progress bar */}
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
                                <>
                                    {t('common.next')}
                                    <ArrowLeft className="w-4 h-4 rotate-180" />
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="w-4 h-4" />
                                    {t('common.finish')}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* SCORING */}
            {stage === 'scoring' && (
                <div className="glass rounded-2xl p-8 sm:p-10 text-center">
                    <Loader2 className="w-12 h-12 text-primary-400 mx-auto mb-3 animate-spin" />
                    <p className="text-white font-semibold text-sm sm:text-base">{t('interview.scoring')}</p>
                    <p className="text-xs sm:text-sm text-gray-400 mt-1">{t('interview.scoringHint')}</p>
                </div>
            )}

            {/* DONE */}
            {stage === 'done' && (
                <div className="space-y-4">
                    <div className="glass rounded-2xl p-6 sm:p-8 text-center">
                        <Trophy className="w-10 h-10 sm:w-12 sm:h-12 text-primary-400 mx-auto mb-3" />
                        <div className="text-sm text-gray-400 mb-1">{t('interview.overall')}</div>
                        <div className={`text-5xl sm:text-6xl font-bold ${overallColor} mb-2`}>{overall.toFixed(1)}%</div>
                        <p className="text-sm text-gray-400">
                            {overall >= 75 ? t('interview.excellent') :
                                overall >= 50 ? t('interview.ok') :
                                t('interview.weak')}
                        </p>
                    </div>

                    {results.map((r, i) => (
                        <div key={i} className="glass rounded-2xl p-5">
                            <div className="flex items-start justify-between gap-3 sm:gap-4 mb-3 flex-wrap">
                                <div className="flex-1 min-w-0">
                                    <div className="text-xs text-primary-400 uppercase tracking-wider mb-1">
                                        {t('apply.skill', { skill: r.skill, n: i + 1 })}
                                    </div>
                                    <h4 className="font-semibold text-white text-sm sm:text-base">{r.question}</h4>
                                </div>
                                <div className="text-right flex-shrink-0">
                                    <div className={`text-xl sm:text-2xl font-bold ${
                                        r.score >= 75 ? 'text-green-400' : r.score >= 50 ? 'text-yellow-400' : 'text-red-400'
                                    }`}>{r.score}</div>
                                    <div className="text-[10px] text-gray-500 uppercase">{r.mode}</div>
                                </div>
                            </div>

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
                    ))}

                    <div className="flex justify-center pt-4">
                        <button onClick={handleReset} className="btn-secondary">
                            <RotateCcw className="w-4 h-4" />
                            {t('interview.retryAgain')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
