import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Calendar, Users, Edit2, Trash2, Download, X, Save, Loader2, LayoutGrid } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { vacancyApi, type Vacancy, type Candidate } from '@/services/api'
import { formatDate } from '@/lib/utils'
import FileUpload from '@/components/FileUpload'
import CandidateList from '@/components/CandidateList'

export default function JobDetails() {
    const { id } = useParams<{ id: string }>()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const [vacancy, setVacancy] = useState<Vacancy | null>(null)
    const [candidates, setCandidates] = useState<Candidate[]>([])
    const [loading, setLoading] = useState(true)

    // Edit mode state
    const [isEditing, setIsEditing] = useState(false)
    const [editTitle, setEditTitle] = useState('')
    const [editDescription, setEditDescription] = useState('')
    const [saving, setSaving] = useState(false)

    // Delete confirmation
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
    const [deleting, setDeleting] = useState(false)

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
            setEditTitle(vacancyData.title)
            setEditDescription(vacancyData.description)
        } catch (error) {
            console.error('Failed to load job details:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleUploadComplete = () => {
        if (id) {
            vacancyApi.getCandidates(Number(id)).then(setCandidates)
        }
    }

    const handleStatusChange = async () => {
        if (id) {
            const updatedCandidates = await vacancyApi.getCandidates(Number(id))
            setCandidates(updatedCandidates)
        }
    }

    const handleSave = async () => {
        if (!id) return
        setSaving(true)
        try {
            const updated = await vacancyApi.update(Number(id), {
                title: editTitle,
                description: editDescription
            })
            setVacancy(updated)
            setIsEditing(false)
        } catch (error) {
            console.error('Failed to update vacancy:', error)
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async () => {
        if (!id) return
        setDeleting(true)
        try {
            await vacancyApi.delete(Number(id))
            navigate('/')
        } catch (error) {
            console.error('Failed to delete vacancy:', error)
            setDeleting(false)
        }
    }

    const handleExport = async () => {
        if (!id) return
        try {
            await vacancyApi.exportCsv(Number(id))
        } catch (error) {
            console.error('Failed to export CSV:', error)
        }
    }

    if (loading) {
        return (
            <div className="animate-pulse space-y-6">
                <div className="h-8 bg-white/10 rounded w-48" />
                <div className="glass rounded-xl p-6">
                    <div className="h-6 bg-white/10 rounded w-3/4 mb-4" />
                    <div className="h-4 bg-white/10 rounded w-full mb-2" />
                    <div className="h-4 bg-white/10 rounded w-2/3" />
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

    return (
        <div className="animate-in">
            {/* Back Button */}
            <button
                onClick={() => navigate('/')}
                className="btn-ghost mb-4 sm:mb-6"
            >
                <ArrowLeft className="w-4 h-4" />
                {t('jobDetails.backToDashboard')}
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6">
                {/* Left Column - Job Info */}
                <div className="lg:col-span-1 space-y-5 lg:space-y-6">
                    {/* Job Card */}
                    <div className="glass rounded-xl p-5 sm:p-6">
                        {isEditing ? (
                            // Edit Mode
                            <div className="space-y-4">
                                <input
                                    type="text"
                                    value={editTitle}
                                    onChange={(e) => setEditTitle(e.target.value)}
                                    className="w-full text-lg sm:text-xl font-bold"
                                    placeholder={t('createJob.jobTitle')}
                                />
                                <textarea
                                    value={editDescription}
                                    onChange={(e) => setEditDescription(e.target.value)}
                                    rows={6}
                                    className="w-full resize-none"
                                    placeholder={t('createJob.jobDescription')}
                                />
                                <div className="flex gap-2">
                                    <button
                                        onClick={handleSave}
                                        disabled={saving}
                                        className="btn-primary flex-1"
                                    >
                                        {saving ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <Save className="w-4 h-4" />
                                        )}
                                        {t('common.save')}
                                    </button>
                                    <button
                                        onClick={() => {
                                            setIsEditing(false)
                                            setEditTitle(vacancy.title)
                                            setEditDescription(vacancy.description)
                                        }}
                                        className="btn-secondary"
                                    >
                                        <X className="w-4 h-4" />
                                        {t('common.cancel')}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            // View Mode
                            <>
                                <div className="flex items-start justify-between mb-4 gap-3">
                                    <h1 className="text-xl sm:text-2xl font-bold gradient-text break-words min-w-0">
                                        {vacancy.title}
                                    </h1>
                                    <div className="flex gap-2 flex-shrink-0">
                                        <button
                                            onClick={() => setIsEditing(true)}
                                            className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                                            title={t('jobDetails.edit')}
                                        >
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => setShowDeleteConfirm(true)}
                                            className="p-2 rounded-lg hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-colors"
                                            title={t('jobDetails.delete')}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 text-sm text-gray-400 mb-6 flex-wrap">
                                    <div className="flex items-center gap-1.5">
                                        <Calendar className="w-4 h-4" />
                                        {formatDate(vacancy.created_at)}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Users className="w-4 h-4" />
                                        {t('jobDetails.candidates', { count: candidates.length })}
                                    </div>
                                </div>

                                <div className="border-t border-white/10 pt-4">
                                    <h3 className="text-sm font-medium text-gray-300 mb-2">
                                        {t('jobDetails.description')}
                                    </h3>
                                    <p className="text-gray-400 text-sm leading-relaxed whitespace-pre-wrap">
                                        {vacancy.description}
                                    </p>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Action Buttons */}
                    {candidates.length > 0 && (
                        <div className="flex flex-col xs:flex-row gap-2">
                            <Link
                                to={`/vacancy/${id}/kanban`}
                                className="btn-secondary flex-1 justify-center"
                            >
                                <LayoutGrid className="w-4 h-4" />
                                {t('jobDetails.kanbanView')}
                            </Link>
                            <button
                                onClick={handleExport}
                                className="btn-secondary flex-1 justify-center"
                            >
                                <Download className="w-4 h-4" />
                                {t('jobDetails.exportCsv')}
                            </button>
                        </div>
                    )}

                    {/* Upload Zone */}
                    <FileUpload
                        vacancyId={Number(id)}
                        onUploadComplete={handleUploadComplete}
                    />
                </div>

                {/* Right Column - Candidates */}
                <div className="lg:col-span-2">
                    <CandidateList
                        candidates={candidates}
                        vacancyId={Number(id)}
                        onStatusChange={handleStatusChange}
                    />
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="glass rounded-xl p-5 sm:p-6 max-w-md w-full animate-in">
                        <h3 className="text-lg sm:text-xl font-bold text-white mb-2">{t('jobDetails.delete')}?</h3>
                        <p className="text-gray-400 mb-6 text-sm sm:text-base">
                            {t('jobDetails.confirmDelete')}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                className="btn-secondary flex-1 justify-center"
                                disabled={deleting}
                            >
                                {t('common.cancel')}
                            </button>
                            <button
                                onClick={handleDelete}
                                disabled={deleting}
                                className="btn flex-1 bg-red-500 hover:bg-red-600 text-white justify-center"
                            >
                                {deleting ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Trash2 className="w-4 h-4" />
                                )}
                                {deleting ? t('jobDetails.deleting') : t('jobDetails.delete')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
