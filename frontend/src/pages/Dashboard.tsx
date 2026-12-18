import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Users, Briefcase, TrendingUp, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vacancyApi, statsApi, type Vacancy, type Stats } from '@/services/api'
import VacancyCard from '@/components/VacancyCard'

export default function Dashboard() {
    const { t } = useTranslation()
    const [vacancies, setVacancies] = useState<Vacancy[]>([])
    const [stats, setStats] = useState<Stats | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async () => {
        try {
            const [vacanciesData, statsData] = await Promise.all([
                vacancyApi.getAll(),
                statsApi.getStats(),
            ])
            setVacancies(vacanciesData)
            setStats(statsData)
        } catch (error) {
            console.error('Failed to load dashboard data:', error)
        } finally {
            setLoading(false)
        }
    }

    const statCards = [
        { label: t('dashboard.activeJobs'), value: stats?.total_vacancies ?? 0, icon: Briefcase, gradient: 'from-primary-500 to-cyan-500' },
        { label: t('dashboard.totalCandidates'), value: stats?.total_candidates ?? 0, icon: Users, gradient: 'from-accent-violet to-accent-purple' },
        { label: t('dashboard.avgMatchScore'), value: `${stats?.average_match_score?.toFixed(1) ?? 0}%`, icon: TrendingUp, gradient: 'from-emerald-500 to-green-400' },
        { label: t('dashboard.thisWeek'), value: stats?.recent_applications ?? 0, icon: Sparkles, gradient: 'from-accent-pink to-rose-500' },
    ]

    return (
        <div className="space-y-6 sm:space-y-8 animate-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold gradient-text">{t('dashboard.title')}</h1>
                    <p className="text-sm sm:text-base text-gray-400 mt-1">
                        {t('dashboard.subtitle')}
                    </p>
                </div>
                <Link to="/create" className="btn-primary self-start sm:self-auto">
                    <Plus className="w-5 h-5" />
                    {t('dashboard.createJob')}
                </Link>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map(({ label, value, icon: Icon, gradient }) => (
                    <div
                        key={label}
                        className="glass rounded-xl p-6 hover-lift group"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-gray-400 text-sm">{label}</p>
                                <p className="text-3xl font-bold mt-1">{loading ? '...' : value}</p>
                            </div>
                            <div className={`p-3 rounded-lg bg-gradient-to-br ${gradient} opacity-80 group-hover:opacity-100 transition-opacity`}>
                                <Icon className="w-6 h-6 text-white" />
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Vacancies Grid */}
            <div>
                <h2 className="text-xl font-semibold mb-4">Active Vacancies</h2>

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="glass rounded-xl p-6 animate-pulse">
                                <div className="h-6 bg-white/10 rounded w-3/4 mb-4" />
                                <div className="h-4 bg-white/10 rounded w-full mb-2" />
                                <div className="h-4 bg-white/10 rounded w-2/3" />
                            </div>
                        ))}
                    </div>
                ) : vacancies.length === 0 ? (
                    <div className="glass rounded-xl p-12 text-center">
                        <Briefcase className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-300 mb-2">
                            No vacancies yet
                        </h3>
                        <p className="text-gray-500 mb-6">
                            Create your first job posting to start matching candidates
                        </p>
                        <Link to="/create" className="btn-primary">
                            <Plus className="w-5 h-5" />
                            Create Your First Job
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {vacancies.map((vacancy) => (
                            <VacancyCard key={vacancy.id} vacancy={vacancy} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
