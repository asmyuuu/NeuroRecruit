import { useState } from 'react'
import { Link } from 'react-router-dom'
import { User, Mail, Phone, FileText, ChevronDown, Eye, Download } from 'lucide-react'
import { type Candidate, candidateApi } from '@/services/api'
import { applicationApi } from '@/services/api'
import { cn, getScoreColor, getScoreTextColor, getStatusColor } from '@/lib/utils'

interface CandidateListProps {
    candidates: Candidate[]
    vacancyId: number
    onStatusChange?: () => void
}

const STATUS_OPTIONS = ['New', 'Interview', 'Hired', 'Rejected']

export default function CandidateList({ candidates, vacancyId, onStatusChange }: CandidateListProps) {
    const [updatingId, setUpdatingId] = useState<number | null>(null)

    const handleStatusChange = async (applicationId: number, newStatus: string) => {
        setUpdatingId(applicationId)
        try {
            await applicationApi.updateStatus(applicationId, newStatus)
            onStatusChange?.()
        } catch (error) {
            console.error('Failed to update status:', error)
        } finally {
            setUpdatingId(null)
        }
    }

    if (candidates.length === 0) {
        return (
            <div className="glass rounded-xl p-12 text-center">
                <User className="w-12 h-12 text-gray-500 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-300 mb-2">
                    No candidates yet
                </h3>
                <p className="text-gray-500">
                    Upload PDF resumes to start matching candidates
                </p>
            </div>
        )
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-semibold">Candidates</h2>
                <span className="text-sm text-gray-400">
                    Ranked by match score
                </span>
            </div>

            {candidates.map((candidate, index) => (
                <div
                    key={candidate.id}
                    className="glass rounded-xl p-5 hover:bg-white/[0.07] transition-colors"
                    style={{
                        animationDelay: `${index * 50}ms`,
                    }}
                >
                    <div className="flex items-start gap-4">
                        {/* Rank Badge */}
                        <div className={cn(
                            "flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center font-bold text-lg",
                            index === 0 ? "bg-gradient-to-br from-yellow-400 to-amber-500 text-black" :
                                index === 1 ? "bg-gradient-to-br from-gray-300 to-gray-400 text-black" :
                                    index === 2 ? "bg-gradient-to-br from-amber-600 to-amber-700 text-white" :
                                        "bg-surface-800 text-gray-400"
                        )}>
                            {index + 1}
                        </div>

                        {/* Main Content */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-4 mb-3">
                                <div>
                                    <h3 className="font-semibold text-white truncate">
                                        {candidate.name}
                                    </h3>
                                    <div className="flex flex-wrap gap-3 mt-1.5 text-sm text-gray-400">
                                        {candidate.email && (
                                            <div className="flex items-center gap-1.5">
                                                <Mail className="w-3.5 h-3.5" />
                                                <span className="truncate max-w-[180px]">{candidate.email}</span>
                                            </div>
                                        )}
                                        {candidate.phone && (
                                            <div className="flex items-center gap-1.5">
                                                <Phone className="w-3.5 h-3.5" />
                                                <span>{candidate.phone}</span>
                                            </div>
                                        )}
                                        <div className="flex items-center gap-1.5">
                                            <FileText className="w-3.5 h-3.5" />
                                            <span className="truncate max-w-[150px]">{candidate.filename}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Match Score */}
                                <div className="flex-shrink-0 text-right">
                                    <div className={cn("text-2xl font-bold", getScoreTextColor(candidate.match_score))}>
                                        {candidate.match_score.toFixed(1)}%
                                    </div>
                                    <div className="text-xs text-gray-500">match score</div>
                                </div>
                            </div>

                            {/* Score Bar & Actions */}
                            <div className="flex items-center gap-4">
                                {/* Progress Bar */}
                                <div className="flex-1 h-2 bg-surface-800 rounded-full overflow-hidden">
                                    <div
                                        className={cn(
                                            "h-full rounded-full bg-gradient-to-r transition-all duration-500",
                                            getScoreColor(candidate.match_score)
                                        )}
                                        style={{ width: `${Math.min(100, candidate.match_score)}%` }}
                                    />
                                </div>

                                {/* View Resume Button - Link to page */}
                                <Link
                                    to={`/vacancy/${vacancyId}/candidate/${candidate.id}`}
                                    className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-primary-400 transition-colors"
                                    title="View Resume"
                                >
                                    <Eye className="w-4 h-4" />
                                </Link>

                                {/* Download Resume PDF */}
                                <button
                                    onClick={() => candidateApi.downloadResume(candidate.id, candidate.filename)}
                                    className="p-2 rounded-lg hover:bg-white/10 text-gray-400 hover:text-accent-violet transition-colors"
                                    title="Download PDF"
                                >
                                    <Download className="w-4 h-4" />
                                </button>

                                {/* Status Dropdown */}
                                <div className="relative">
                                    <select
                                        value={candidate.status}
                                        onChange={(e) => handleStatusChange(candidate.application_id, e.target.value)}
                                        disabled={updatingId === candidate.application_id}
                                        className={cn(
                                            "appearance-none pl-3 pr-8 py-1.5 rounded-lg text-xs font-medium border cursor-pointer",
                                            "bg-transparent focus:outline-none focus:ring-2 focus:ring-primary-500/50",
                                            getStatusColor(candidate.status),
                                            updatingId === candidate.application_id && "opacity-50"
                                        )}
                                    >
                                        {STATUS_OPTIONS.map((status) => (
                                            <option key={status} value={status} className="bg-surface-900 text-white">
                                                {status}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    )
}
