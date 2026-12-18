import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Users, GripVertical } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vacancyApi, applicationApi, type Vacancy, type Candidate } from '@/services/api'
import { cn, getScoreColor, getScoreTextColor } from '@/lib/utils'

const STATUSES = ['New', 'Interview', 'Hired', 'Rejected']

const STATUS_COLORS: Record<string, string> = {
    'New': 'border-primary-500/50 bg-primary-500/10',
    'Interview': 'border-accent-violet/50 bg-accent-violet/10',
    'Hired': 'border-emerald-500/50 bg-emerald-500/10',
    'Rejected': 'border-red-500/50 bg-red-500/10',
}

const STATUS_HEADER_COLORS: Record<string, string> = {
    'New': 'text-primary-400',
    'Interview': 'text-accent-violet',
    'Hired': 'text-emerald-400',
    'Rejected': 'text-red-400',
}

export default function KanbanBoard() {
    const { id } = useParams<{ id: string }>()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [vacancy, setVacancy] = useState<Vacancy | null>(null)
    const [candidates, setCandidates] = useState<Candidate[]>([])
    const [loading, setLoading] = useState(true)
    const [draggingId, setDraggingId] = useState<number | null>(null)

    useEffect(() => {
        if (id) {
            loadData()
        }
    }, [id])

    const loadData = async () => {
        try {
            const [vacancyData, candidatesData] = await Promise.all([
                vacancyApi.getById(Number(id)),
                vacancyApi.getCandidates(Number(id)),
            ])
            setVacancy(vacancyData)
            setCandidates(candidatesData)
        } catch (error) {
            console.error('Failed to load data:', error)
        } finally {
            setLoading(false)
        }
    }

    const getCandidatesByStatus = (status: string) => {
        return candidates.filter(c => c.status === status)
    }

    const handleDragStart = (e: React.DragEvent, candidateId: number) => {
        e.dataTransfer.setData('candidateId', candidateId.toString())
        setDraggingId(candidateId)
    }

    const handleDragEnd = () => {
        setDraggingId(null)
    }

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault()
    }

    const handleDrop = async (e: React.DragEvent, newStatus: string) => {
        e.preventDefault()
        const candidateId = parseInt(e.dataTransfer.getData('candidateId'))
        const candidate = candidates.find(c => c.id === candidateId)

        if (candidate && candidate.status !== newStatus) {
            // Optimistic update
            setCandidates(prev => prev.map(c =>
                c.id === candidateId ? { ...c, status: newStatus } : c
            ))

            try {
                await applicationApi.updateStatus(candidate.application_id, newStatus)
            } catch (error) {
                console.error('Failed to update status:', error)
                // Revert on error
                loadData()
            }
        }

        setDraggingId(null)
    }

    if (loading) {
        return (
            <div className="animate-pulse space-y-6">
                <div className="h-8 bg-white/10 rounded w-48" />
                <div className="grid grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-64 bg-white/5 rounded-xl" />
                    ))}
                </div>
            </div>
        )
    }

    if (!vacancy) {
        return (
            <div className="text-center py-12">
                <h2 className="text-xl font-semibold text-gray-300">{t('candidate.notFound')}</h2>
                <button onClick={() => navigate('/')} className="btn-primary mt-4">
                    {t('jobDetails.backToDashboard')}
                </button>
            </div>
        )
    }

    const statusLabels: Record<string, string> = {
        New: t('kanban.new'),
        Interview: t('kanban.interview'),
        Hired: t('kanban.hired'),
        Rejected: t('kanban.rejected'),
    }

    return (
        <div className="animate-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-5 sm:mb-6 gap-3">
                <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
                    <button onClick={() => navigate(`/vacancy/${id}`)} className="btn-ghost">
                        <ArrowLeft className="w-4 h-4" />
                        {t('kanban.backTo')}
                    </button>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold gradient-text">{vacancy.title}</h1>
                        <div className="flex items-center gap-2 text-sm text-gray-400 mt-1">
                            <Users className="w-4 h-4" />
                            <span>{t('jobDetails.candidates', { count: candidates.length })}</span>
                        </div>
                    </div>
                </div>
                <Link to={`/vacancy/${id}`} className="btn-secondary self-start sm:self-auto">
                    {t('jobDetails.candidatesTitle')}
                </Link>
            </div>

            {/* Kanban Board */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {STATUSES.map(status => (
                    <div
                        key={status}
                        className={cn(
                            "rounded-xl border-2 border-dashed p-3 sm:p-4 min-h-[300px] sm:min-h-[400px] transition-colors",
                            draggingId ? "border-white/30" : "border-white/10",
                            STATUS_COLORS[status]
                        )}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleDrop(e, status)}
                    >
                        {/* Column Header */}
                        <div className="flex items-center justify-between mb-4">
                            <h3 className={cn("font-semibold text-sm sm:text-base", STATUS_HEADER_COLORS[status])}>
                                {statusLabels[status] || status}
                            </h3>
                            <span className="px-2 py-0.5 rounded-full text-xs bg-white/10 text-gray-400">
                                {getCandidatesByStatus(status).length}
                            </span>
                        </div>

                        {/* Candidates */}
                        <div className="space-y-3">
                            {getCandidatesByStatus(status).map(candidate => (
                                <div
                                    key={candidate.id}
                                    draggable
                                    onDragStart={(e) => handleDragStart(e, candidate.id)}
                                    onDragEnd={handleDragEnd}
                                    className={cn(
                                        "glass rounded-lg p-3 cursor-grab active:cursor-grabbing transition-all",
                                        draggingId === candidate.id && "opacity-50 scale-95"
                                    )}
                                >
                                    <div className="flex items-start gap-2">
                                        <GripVertical className="w-4 h-4 text-gray-500 flex-shrink-0 mt-0.5" />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <h4 className="font-medium text-white text-sm truncate">
                                                    {candidate.name}
                                                </h4>
                                                <span className={cn("text-sm font-bold", getScoreTextColor(candidate.match_score))}>
                                                    {candidate.match_score.toFixed(0)}%
                                                </span>
                                            </div>

                                            {/* Score Bar */}
                                            <div className="mt-2 h-1.5 bg-surface-800 rounded-full overflow-hidden">
                                                <div
                                                    className={cn(
                                                        "h-full rounded-full bg-gradient-to-r",
                                                        getScoreColor(candidate.match_score)
                                                    )}
                                                    style={{ width: `${Math.min(100, candidate.match_score)}%` }}
                                                />
                                            </div>

                                            {candidate.email && (
                                                <p className="text-xs text-gray-500 mt-2 truncate">
                                                    {candidate.email}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {getCandidatesByStatus(status).length === 0 && (
                                <div className="text-center py-8 text-gray-500 text-sm">
                                    {t('kanban.empty')}
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}
