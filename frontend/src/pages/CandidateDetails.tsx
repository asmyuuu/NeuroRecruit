import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, User, Mail, Phone, FileText, Loader2, Target, XCircle, Sparkles, Zap, DollarSign, MessageSquare, GraduationCap, Brain, ThumbsUp, ThumbsDown, MinusCircle, Award, HelpCircle, Trophy } from 'lucide-react'
import { useTranslation, Trans } from 'react-i18next'
import { candidateApi, vacancyApi, applicationApi, verdictApi, interviewApi, type CandidateDetail, type Vacancy, type SkillsMatch, type SalaryRecommendation, type RecruiterVerdict, type InterviewSession as InterviewSessionType } from '@/services/api'
import { cn, getScoreTextColor } from '@/lib/utils'

export default function CandidateDetailsPage() {
    const { vacancyId, candidateId } = useParams()
    const { t, i18n } = useTranslation()
    const [candidate, setCandidate] = useState<CandidateDetail | null>(null)
    const [vacancy, setVacancy] = useState<Vacancy | null>(null)
    const [skillsMatch, setSkillsMatch] = useState<SkillsMatch | null>(null)
    const [salary, setSalary] = useState<SalaryRecommendation | null>(null)
    const [interviewSessions, setInterviewSessions] = useState<InterviewSessionType[]>([])
    const [bestSessionId, setBestSessionId] = useState<number | null>(null)
    const [maxAttempts, setMaxAttempts] = useState<number>(3)
    const [verdict, setVerdict] = useState<RecruiterVerdict | null>(null)
    const [verdictLoading, setVerdictLoading] = useState(false)
    const [verdictError, setVerdictError] = useState('')
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (vacancyId && candidateId) {
            loadData()
        }
    }, [vacancyId, candidateId])

    const loadData = async () => {
        try {
            const [candidateData, vacancyData, skillsData] = await Promise.all([
                candidateApi.getDetail(Number(candidateId), Number(vacancyId)),
                vacancyApi.getById(Number(vacancyId)),
                candidateApi.getSkillsMatch(Number(candidateId), Number(vacancyId))
            ])
            setCandidate(candidateData)
            setVacancy(vacancyData)
            setSkillsMatch(skillsData)

            // Fetch salary recommendation (depends on candidate's application_id)
            try {
                const sal = await applicationApi.getSalaryRecommendation(candidateData.application_id)
                setSalary(sal)
            } catch {
                // Not critical — likely no salary range configured
            }

            // Fetch interview sessions (read-only for recruiter)
            try {
                const list = await interviewApi.sessions(candidateData.application_id)
                setInterviewSessions(list.items)
                setBestSessionId(list.best_session_id)
                setMaxAttempts(list.max_attempts)
            } catch {
                // not critical
            }
        } catch (error) {
            console.error('Failed to load candidate:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleGetVerdict = async () => {
        if (!candidate) return
        setVerdictError('')
        setVerdictLoading(true)
        try {
            const v = await verdictApi.get(candidate.application_id)
            setVerdict(v)
        } catch (err: any) {
            setVerdictError(err.response?.data?.detail || t('candidate.verdictError'))
        } finally {
            setVerdictLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            </div>
        )
    }

    if (!candidate || !vacancy) {
        return (
            <div className="text-center py-12">
                <h2 className="text-xl text-gray-400">{t('candidate.notFound')}</h2>
                <Link to={`/vacancy/${vacancyId}`} className="btn-primary mt-4 inline-block">
                    {t('candidate.goBack')}
                </Link>
            </div>
        )
    }

    return (
        <div className="max-w-6xl mx-auto">
            {/* Back Button */}
            <Link
                to={`/vacancy/${vacancyId}`}
                className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-4 sm:mb-6 transition-colors text-sm"
            >
                <ArrowLeft className="w-4 h-4" />
                {t('candidate.backTo', { title: vacancy.title })}
            </Link>

            {/* AI quick actions */}
            <div className="flex flex-col sm:flex-row gap-3 flex-wrap mb-5 sm:mb-6">
                <Link
                    to={`/chat/vacancy/${vacancyId}/candidate/${candidateId}/application/${candidate.application_id}`}
                    className="btn-secondary justify-center"
                >
                    <MessageSquare className="w-4 h-4" />
                    {t('candidate.chatBtn')}
                </Link>
                <button
                    onClick={handleGetVerdict}
                    disabled={verdictLoading}
                    className="btn-primary justify-center"
                >
                    {verdictLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                    {t('candidate.verdictBtn')}
                </button>
            </div>

            {/* Header Card */}
            <div className="glass rounded-2xl p-5 sm:p-6 mb-5 sm:mb-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                        {/* Avatar */}
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center flex-shrink-0">
                            <User className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
                        </div>

                        {/* Info */}
                        <div className="min-w-0">
                            <h1 className="text-xl sm:text-2xl font-bold text-white truncate">{candidate.name}</h1>
                            <div className="flex flex-wrap gap-3 sm:gap-4 mt-2">
                                {candidate.email && (
                                    <div className="flex items-center gap-2 text-gray-400 text-sm min-w-0">
                                        <Mail className="w-4 h-4 flex-shrink-0" />
                                        <a href={`mailto:${candidate.email}`} className="hover:text-primary-400 truncate">
                                            {candidate.email}
                                        </a>
                                    </div>
                                )}
                                {candidate.phone && (
                                    <div className="flex items-center gap-2 text-gray-400 text-sm">
                                        <Phone className="w-4 h-4 flex-shrink-0" />
                                        {candidate.phone}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Match Score */}
                    <div className="text-left sm:text-right flex-shrink-0">
                        <div className="text-xs sm:text-sm text-gray-400 mb-1">{t('candidate.matchScore')}</div>
                        <div className={cn("text-3xl sm:text-4xl font-bold", getScoreTextColor(candidate.match_score))}>
                            {candidate.match_score.toFixed(1)}%
                        </div>
                    </div>
                </div>
            </div>

            {/* Skills Match Section - THE KEY FEATURE */}
            {skillsMatch && (
                <div className="glass rounded-2xl p-5 sm:p-6 mb-5 sm:mb-6">
                    <div className="flex items-center gap-3 mb-5 sm:mb-6">
                        <div className="p-2 rounded-lg bg-gradient-to-br from-primary-500 to-accent-violet flex-shrink-0">
                            <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-lg sm:text-xl font-bold">{t('candidate.skillsAnalysisTitle')}</h2>
                            <p className="text-xs sm:text-sm text-gray-400">{t('candidate.skillsAnalysisSubtitle')}</p>
                        </div>
                    </div>

                    {/* Skills Match Progress */}
                    <div className="mb-5 sm:mb-6 p-4 rounded-xl bg-surface-800">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-gray-300 text-sm sm:text-base">{t('candidate.skillsMatch')}</span>
                            <span className={cn(
                                "text-2xl font-bold",
                                skillsMatch.skills_match_percentage >= 70 ? "text-green-400" :
                                    skillsMatch.skills_match_percentage >= 40 ? "text-yellow-400" : "text-red-400"
                            )}>
                                {skillsMatch.skills_match_percentage}%
                            </span>
                        </div>
                        <div className="h-3 bg-surface-900 rounded-full overflow-hidden">
                            <div
                                className={cn(
                                    "h-full rounded-full transition-all bg-gradient-to-r",
                                    skillsMatch.skills_match_percentage >= 70 ? "from-green-500 to-emerald-400" :
                                        skillsMatch.skills_match_percentage >= 40 ? "from-yellow-500 to-amber-400" : "from-red-500 to-rose-400"
                                )}
                                style={{ width: `${skillsMatch.skills_match_percentage}%` }}
                            />
                        </div>
                        <div className="text-xs sm:text-sm text-gray-500 mt-2">
                            {t('candidate.skillsRequired', { matched: skillsMatch.total_matched, total: skillsMatch.total_required })}
                        </div>
                    </div>

                    {/* Skills Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* Matched Skills */}
                        <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30">
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                                <Award className="w-5 h-5 text-green-400 flex-shrink-0" />
                                <h3 className="font-semibold text-green-400 text-sm sm:text-base">{t('candidate.matchedSkills')}</h3>
                                <span className="ml-auto text-xs bg-green-500/20 px-2 py-0.5 rounded-full text-green-400">
                                    {skillsMatch.matched_skills.length}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {skillsMatch.matched_skills.length > 0 ? (
                                    skillsMatch.matched_skills.map((skill) => (
                                        <span key={skill} className="px-2 py-1 rounded-md bg-green-500/20 text-green-300 text-xs sm:text-sm">
                                            {skill}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-gray-500 text-sm">{t('candidate.noMatching')}</span>
                                )}
                            </div>
                        </div>

                        {/* Missing Skills */}
                        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30">
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                                <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                                <h3 className="font-semibold text-red-400 text-sm sm:text-base">{t('candidate.missingSkills')}</h3>
                                <span className="ml-auto text-xs bg-red-500/20 px-2 py-0.5 rounded-full text-red-400">
                                    {skillsMatch.missing_skills.length}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {skillsMatch.missing_skills.length > 0 ? (
                                    skillsMatch.missing_skills.map((skill) => (
                                        <span key={skill} className="px-2 py-1 rounded-md bg-red-500/20 text-red-300 text-xs sm:text-sm">
                                            {skill}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-gray-500 text-sm">{t('candidate.allPresent')}</span>
                                )}
                            </div>
                        </div>

                        {/* Extra Skills */}
                        <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30">
                            <div className="flex items-center gap-2 mb-3 flex-wrap">
                                <Zap className="w-5 h-5 text-blue-400 flex-shrink-0" />
                                <h3 className="font-semibold text-blue-400 text-sm sm:text-base">{t('candidate.bonusSkills')}</h3>
                                <span className="ml-auto text-xs bg-blue-500/20 px-2 py-0.5 rounded-full text-blue-400">
                                    {skillsMatch.extra_skills.length}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                                {skillsMatch.extra_skills.length > 0 ? (
                                    skillsMatch.extra_skills.map((skill) => (
                                        <span key={skill} className="px-2 py-1 rounded-md bg-blue-500/20 text-blue-300 text-xs sm:text-sm">
                                            {skill}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-gray-500 text-sm">{t('candidate.noExtra')}</span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* AI Verdict (recruiter clicked the button) */}
            {verdictError && (
                <div className="p-3 mb-6 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 text-sm">
                    {verdictError}
                </div>
            )}
            {verdict && (
                (() => {
                    const verdictColor =
                        verdict.verdict === 'strong_hire' ? 'text-green-400 border-green-500/40 bg-green-500/15' :
                        verdict.verdict === 'consider' ? 'text-blue-400 border-blue-500/40 bg-blue-500/15' :
                        verdict.verdict === 'weak_hire' ? 'text-yellow-400 border-yellow-500/40 bg-yellow-500/15' :
                        'text-red-400 border-red-500/40 bg-red-500/15'
                    const VerdictIcon =
                        verdict.verdict === 'strong_hire' ? ThumbsUp :
                        verdict.verdict === 'no_hire' ? ThumbsDown :
                        MinusCircle
                    return (
                        <div className="glass rounded-2xl p-5 sm:p-6 mb-5 sm:mb-6 animate-in">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
                                <div className="p-2 rounded-lg bg-gradient-to-br from-primary-500 to-accent-violet flex-shrink-0 self-start">
                                    <Brain className="w-5 h-5 text-white" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h2 className="text-lg sm:text-xl font-bold text-white">{t('candidate.verdictTitle')}</h2>
                                    <p className="text-xs text-gray-400">
                                        {t('candidate.mode', { mode: verdict.mode === 'openai' ? 'OpenAI' : 'Rule-based' })}
                                    </p>
                                </div>
                                <div className={cn(
                                    "px-3 sm:px-4 py-2 rounded-lg border font-semibold text-sm flex items-center gap-2 self-start",
                                    verdictColor,
                                )}>
                                    <VerdictIcon className="w-4 h-4" />
                                    {verdict.verdict_label}
                                </div>
                            </div>
                            <p className="text-gray-300 mb-5 leading-relaxed text-sm sm:text-base">{verdict.summary}</p>

                            <div className="grid md:grid-cols-2 gap-4 mb-4">
                                {verdict.strengths.length > 0 && (
                                    <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Award className="w-4 h-4 text-green-400" />
                                            <h3 className="font-semibold text-green-400 text-sm sm:text-base">{t('candidate.strengths')}</h3>
                                        </div>
                                        <ul className="space-y-1.5 text-sm text-gray-300">
                                            {verdict.strengths.map((s, i) => (
                                                <li key={i} className="flex gap-2"><span className="text-green-400">•</span> {s}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                {verdict.weaknesses.length > 0 && (
                                    <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30">
                                        <div className="flex items-center gap-2 mb-3">
                                            <XCircle className="w-4 h-4 text-red-400" />
                                            <h3 className="font-semibold text-red-400 text-sm sm:text-base">{t('candidate.weaknesses')}</h3>
                                        </div>
                                        <ul className="space-y-1.5 text-sm text-gray-300">
                                            {verdict.weaknesses.map((s, i) => (
                                                <li key={i} className="flex gap-2"><span className="text-red-400">•</span> {s}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>

                            {verdict.questions_to_ask.length > 0 && (
                                <div className="p-4 rounded-xl bg-primary-500/10 border border-primary-500/30 mb-4">
                                    <div className="flex items-center gap-2 mb-3">
                                        <HelpCircle className="w-4 h-4 text-primary-400" />
                                        <h3 className="font-semibold text-primary-400 text-sm sm:text-base">{t('candidate.questionsToAsk')}</h3>
                                    </div>
                                    <ol className="space-y-1.5 text-sm text-gray-300 list-decimal pl-5">
                                        {verdict.questions_to_ask.map((q, i) => (
                                            <li key={i}>{q}</li>
                                        ))}
                                    </ol>
                                </div>
                            )}

                            {verdict.salary_advice && (
                                <div className="flex items-center gap-2 p-3 rounded-lg bg-white/5 border border-white/10 text-sm text-gray-300">
                                    <DollarSign className="w-4 h-4 text-primary-400 flex-shrink-0" />
                                    <span>{verdict.salary_advice}</span>
                                </div>
                            )}
                        </div>
                    )
                })()
            )}

            {/* Interview history (read-only for recruiter) */}
            {interviewSessions.length > 0 && (
                <div className="glass rounded-2xl p-5 sm:p-6 mb-5 sm:mb-6">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 rounded-lg bg-gradient-to-br from-primary-500 to-accent-violet flex-shrink-0">
                            <GraduationCap className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-lg sm:text-xl font-bold text-white">{t('candidate.interviewResultsTitle')}</h2>
                            <p className="text-xs text-gray-400">
                                {t('candidate.interviewResultsSubtitle', { used: interviewSessions.length, max: maxAttempts })}
                            </p>
                        </div>
                    </div>

                    {interviewSessions.map((s, idx) => {
                        const scoreColor =
                            s.overall_score >= 75 ? 'text-green-400' :
                            s.overall_score >= 50 ? 'text-yellow-400' : 'text-red-400'
                        return (
                            <details key={s.session_id} className="mb-3 last:mb-0 group rounded-xl" open={s.session_id === bestSessionId}>
                                <summary className={cn(
                                    "cursor-pointer flex items-center justify-between gap-3 p-4 rounded-xl border transition-colors",
                                    s.session_id === bestSessionId
                                        ? "bg-green-500/10 border-transparent hover:bg-green-500/15"
                                        : "bg-white/5 border-white/10 hover:bg-white/10"
                                )}>
                                    <div className="flex items-center gap-3 min-w-0">
                                        {s.session_id === bestSessionId && (
                                            <span title={t('candidate.bestLabel')}><Trophy className="w-5 h-5 text-green-400 flex-shrink-0" /></span>
                                        )}
                                        <div className={cn("text-xl sm:text-2xl font-bold flex-shrink-0", scoreColor)}>{s.overall_score.toFixed(1)}%</div>
                                        <div className="min-w-0">
                                            <div className="text-sm text-white truncate">
                                                {t('candidate.attemptN', { n: interviewSessions.length - idx })}
                                                {s.session_id === bestSessionId && <span className="text-xs text-green-400 ml-1">{t('candidate.bestLabel')}</span>}
                                            </div>
                                            <div className="text-xs text-gray-500 truncate">
                                                {new Date(s.completed_at).toLocaleString(({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' } as any)[i18n.language] || 'ru-RU')} • {s.mode === 'openai' ? 'OpenAI' : 'Rule-based'}
                                            </div>
                                        </div>
                                    </div>
                                    <span className="text-xs text-gray-400 group-open:hidden flex-shrink-0">{t('candidate.expand')}</span>
                                    <span className="text-xs text-gray-400 hidden group-open:inline flex-shrink-0">{t('candidate.collapse')}</span>
                                </summary>
                                <div className="space-y-3 mt-3">
                                    {s.results.map((r, ri) => (
                                        <div key={ri} className="p-4 rounded-xl bg-surface-800 border border-white/5">
                                            <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
                                                <div className="flex-1 min-w-0">
                                                    <div className="text-[10px] text-primary-400 uppercase tracking-wider mb-1">{r.skill}</div>
                                                    <div className="font-semibold text-white text-sm">{r.question}</div>
                                                </div>
                                                <div className={cn(
                                                    "text-lg sm:text-xl font-bold flex-shrink-0",
                                                    r.score >= 75 ? "text-green-400" : r.score >= 50 ? "text-yellow-400" : "text-red-400"
                                                )}>{r.score}</div>
                                            </div>
                                            {r.answer && (
                                                <details className="mb-2">
                                                    <summary className="text-xs text-gray-400 cursor-pointer hover:text-white">{t('candidate.candidateAnswer')}</summary>
                                                    <div className="mt-1 text-sm text-gray-300 p-2 rounded bg-black/20 whitespace-pre-wrap">{r.answer}</div>
                                                </details>
                                            )}
                                            <p className="text-xs text-gray-400 leading-relaxed">{r.feedback}</p>
                                        </div>
                                    ))}
                                </div>
                            </details>
                        )
                    })}
                </div>
            )}

            {/* Two Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6">
                {/* Resume Content - Main */}
                <div className="lg:col-span-2">
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <FileText className="w-5 h-5 text-primary-400" />
                            <h2 className="text-base sm:text-lg font-semibold">{t('candidate.resumeContent')}</h2>
                        </div>
                        <div className="bg-black/30 rounded-xl p-4 sm:p-6 text-gray-300 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-mono border border-white/5 max-h-[500px] overflow-y-auto">
                            {candidate.resume_text}
                        </div>
                    </div>
                </div>

                {/* Sidebar */}
                <div className="space-y-5 lg:space-y-6">
                    {/* Applied For */}
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <div className="flex items-center gap-2 mb-3 sm:mb-4">
                            <Target className="w-5 h-5 text-primary-400" />
                            <h2 className="text-base sm:text-lg font-semibold">{t('candidate.appliedFor')}</h2>
                        </div>
                        <h3 className="font-medium text-white mb-2 text-sm sm:text-base">{vacancy.title}</h3>
                        <p className="text-sm text-gray-400 line-clamp-4">{vacancy.description}</p>
                    </div>

                    {/* Status */}
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <h2 className="text-base sm:text-lg font-semibold mb-4">{t('candidate.status')}</h2>
                        <div className={cn(
                            "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium",
                            candidate.status === 'New' && "bg-blue-500/20 text-blue-400 border border-blue-500/30",
                            candidate.status === 'Interview' && "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30",
                            candidate.status === 'Hired' && "bg-green-500/20 text-green-400 border border-green-500/30",
                            candidate.status === 'Rejected' && "bg-red-500/20 text-red-400 border border-red-500/30"
                        )}>
                            {candidate.status === 'New' ? t('myApps.statusNew') :
                             candidate.status === 'Interview' ? t('myApps.statusInterview') :
                             candidate.status === 'Hired' ? t('myApps.statusHired') :
                             candidate.status === 'Rejected' ? t('myApps.statusRejected') :
                             candidate.status}
                        </div>
                    </div>

                    {/* Adaptive Salary */}
                    {salary && (
                        <div className="glass rounded-2xl p-5 sm:p-6">
                            <div className="flex items-center gap-2 mb-3">
                                <DollarSign className="w-5 h-5 text-primary-400" />
                                <h2 className="text-base sm:text-lg font-semibold">{t('candidate.adaptiveSalary')}</h2>
                            </div>
                            <div className={cn(
                                "text-xs font-medium inline-block px-2 py-0.5 rounded mb-3",
                                salary.band === 'high' ? 'bg-green-500/20 text-green-400' :
                                salary.band === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                                'bg-red-500/20 text-red-400'
                            )}>
                                {salary.band.toUpperCase()} BAND
                            </div>
                            {salary.recommended_amount !== null ? (
                                <>
                                    <div className="text-2xl sm:text-3xl font-bold gradient-text mb-1">
                                        {salary.recommended_amount.toLocaleString()} {salary.currency}
                                    </div>
                                    <div className="text-xs text-gray-500 mb-3">
                                        {t('candidate.salaryRange', { min: salary.salary_min?.toLocaleString(), max: salary.salary_max?.toLocaleString(), currency: salary.currency })}
                                    </div>
                                </>
                            ) : (
                                <div className="text-sm text-gray-400 mb-3">
                                    {t('candidate.salaryNotConfigured')}
                                </div>
                            )}
                            <p className="text-xs text-gray-500 leading-relaxed">{salary.rationale}</p>
                        </div>
                    )}

                    {/* AI Info */}
                    <div className="glass rounded-2xl p-5 sm:p-6">
                        <h2 className="text-base sm:text-lg font-semibold mb-3">{t('candidate.howWorksTitle')}</h2>
                        <div className="text-xs text-gray-500 space-y-2">
                            <p>• <Trans i18nKey="candidate.howWorks1" components={{ strong: <strong /> }} /></p>
                            <p>• <Trans i18nKey="candidate.howWorks2" components={{ strong: <strong /> }} /></p>
                            <p>• <Trans i18nKey="candidate.howWorks3" components={{ strong: <strong /> }} /></p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
