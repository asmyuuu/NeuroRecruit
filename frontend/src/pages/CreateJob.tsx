import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Sparkles, Loader2, DollarSign, GraduationCap } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vacancyApi } from '@/services/api'

export default function CreateJob() {
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [salaryMin, setSalaryMin] = useState('')
    const [salaryMax, setSalaryMax] = useState('')
    const [salaryCurrency, setSalaryCurrency] = useState('KZT')
    const [requiresInterview, setRequiresInterview] = useState(false)
    const [maxAttempts, setMaxAttempts] = useState(3)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError('')

        if (!title.trim() || !description.trim()) {
            setError(t('createJob.errorEmpty'))
            return
        }

        const min = salaryMin ? parseInt(salaryMin, 10) : undefined
        const max = salaryMax ? parseInt(salaryMax, 10) : undefined
        if ((min !== undefined && isNaN(min)) || (max !== undefined && isNaN(max))) {
            setError(t('createJob.errorSalaryNumber'))
            return
        }
        if (min !== undefined && max !== undefined && max < min) {
            setError(t('createJob.errorSalaryRange'))
            return
        }

        setLoading(true)
        try {
            const vacancy = await vacancyApi.create({
                title,
                description,
                salary_min: min,
                salary_max: max,
                salary_currency: salaryCurrency,
                requires_interview: requiresInterview,
                max_interview_attempts: maxAttempts,
            })
            navigate(`/vacancy/${vacancy.id}`)
        } catch (err) {
            setError(t('createJob.errorCreate'))
            console.error(err)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-2xl mx-auto animate-in">
            <button
                onClick={() => navigate('/')}
                className="btn-ghost mb-4 sm:mb-6"
            >
                <ArrowLeft className="w-4 h-4" />
                {t('createJob.backToDashboard')}
            </button>

            <div className="glass rounded-2xl p-5 sm:p-8">
                <div className="flex items-center gap-3 mb-6 sm:mb-8">
                    <div className="p-3 rounded-lg bg-gradient-to-br from-primary-500 to-accent-violet flex-shrink-0">
                        <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-xl sm:text-2xl font-bold">{t('createJob.title')}</h1>
                        <p className="text-gray-400 text-xs sm:text-sm">
                            {t('createJob.subtitle')}
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
                    <div>
                        <label htmlFor="title" className="block text-sm font-medium text-gray-300 mb-2">
                            {t('createJob.jobTitle')}
                        </label>
                        <input
                            id="title"
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder={t('createJob.jobTitlePlaceholder')}
                            className="w-full"
                            disabled={loading}
                        />
                    </div>

                    <div>
                        <label htmlFor="description" className="block text-sm font-medium text-gray-300 mb-2">
                            {t('createJob.jobDescription')}
                        </label>
                        <textarea
                            id="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder={t('createJob.jobDescriptionPlaceholder')}
                            rows={8}
                            className="w-full resize-none"
                            disabled={loading}
                        />
                        <p className="text-gray-500 text-xs mt-2">
                            {t('createJob.jobDescriptionTip')}
                        </p>
                    </div>

                    {/* Salary range */}
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                            <DollarSign className="w-4 h-4" /> {t('createJob.salaryRange')}
                        </label>
                        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-3">
                            <input
                                type="number"
                                min={0}
                                value={salaryMin}
                                onChange={(e) => setSalaryMin(e.target.value)}
                                placeholder={t('createJob.salaryMin')}
                                disabled={loading}
                            />
                            <input
                                type="number"
                                min={0}
                                value={salaryMax}
                                onChange={(e) => setSalaryMax(e.target.value)}
                                placeholder={t('createJob.salaryMax')}
                                disabled={loading}
                            />
                            <select
                                value={salaryCurrency}
                                onChange={(e) => setSalaryCurrency(e.target.value)}
                                disabled={loading}
                                className="bg-surface-900 border border-white/10 rounded-lg px-3 py-3 text-white"
                            >
                                <option value="KZT">KZT</option>
                                <option value="USD">USD</option>
                                <option value="EUR">EUR</option>
                                <option value="RUB">RUB</option>
                            </select>
                        </div>
                        <p className="text-gray-500 text-xs mt-2">
                            {t('createJob.salaryHint')}
                        </p>
                    </div>

                    {/* Interview gating */}
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                        <label className="flex items-start gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={requiresInterview}
                                onChange={(e) => setRequiresInterview(e.target.checked)}
                                className="mt-1 w-4 h-4 flex-shrink-0"
                                disabled={loading}
                            />
                            <div className="flex-1 min-w-0">
                                <div className="font-medium text-white flex items-center gap-2 flex-wrap">
                                    <GraduationCap className="w-4 h-4 text-primary-400" />
                                    {t('createJob.requireInterview')}
                                </div>
                                <p className="text-xs text-gray-400 mt-1">
                                    {t('createJob.requireInterviewHint')}
                                </p>
                            </div>
                        </label>
                        {requiresInterview && (
                            <div className="mt-4 flex items-center gap-3 pl-7 flex-wrap">
                                <label className="text-sm text-gray-300">{t('createJob.maxAttempts')}</label>
                                <input
                                    type="number"
                                    min={1}
                                    max={10}
                                    value={maxAttempts}
                                    onChange={(e) => setMaxAttempts(parseInt(e.target.value) || 1)}
                                    className="w-20 text-center"
                                    disabled={loading}
                                />
                                <span className="text-xs text-gray-500">{t('createJob.maxAttemptsHint')}</span>
                            </div>
                        )}
                    </div>

                    {error && (
                        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={() => navigate('/')}
                            className="btn-secondary order-2 sm:order-1"
                            disabled={loading}
                        >
                            {t('createJob.cancel')}
                        </button>
                        <button
                            type="submit"
                            className="btn-primary order-1 sm:order-2"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    {t('createJob.creating')}
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-5 h-5" />
                                    {t('createJob.create')}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            <div className="mt-6 glass rounded-xl p-5 sm:p-6">
                <h3 className="font-medium text-primary-400 mb-2">
                    {t('createJob.howWorks')}
                </h3>
                <p className="text-gray-400 text-sm leading-relaxed">
                    {t('createJob.howWorksText')}
                </p>
            </div>
        </div>
    )
}
