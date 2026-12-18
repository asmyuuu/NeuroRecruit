import { Link } from 'react-router-dom'
import { Users, Clock, ArrowRight } from 'lucide-react'
import { type Vacancy } from '@/services/api'
import { formatRelativeTime, truncateText } from '@/lib/utils'

interface VacancyCardProps {
    vacancy: Vacancy
}

export default function VacancyCard({ vacancy }: VacancyCardProps) {
    return (
        <Link
            to={`/vacancy/${vacancy.id}`}
            className="group glass rounded-xl p-6 hover-lift block relative overflow-hidden"
        >
            {/* Gradient border effect on hover */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <div className="absolute inset-0 bg-gradient-to-r from-primary-500/20 via-accent-violet/20 to-accent-pink/20 blur-xl" />
            </div>

            <div className="relative">
                {/* Title */}
                <h3 className="text-lg font-semibold text-white group-hover:gradient-text transition-all duration-300 mb-2">
                    {vacancy.title}
                </h3>

                {/* Description */}
                <p className="text-gray-400 text-sm leading-relaxed mb-4">
                    {truncateText(vacancy.description, 120)}
                </p>

                {/* Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-white/10">
                    <div className="flex items-center gap-4">
                        {/* Candidates count */}
                        <div className="flex items-center gap-1.5 text-sm">
                            <div className="p-1.5 rounded-md bg-accent-violet/20">
                                <Users className="w-3.5 h-3.5 text-accent-violet" />
                            </div>
                            <span className="text-gray-300">
                                {vacancy.candidate_count ?? 0}
                            </span>
                        </div>

                        {/* Time ago */}
                        <div className="flex items-center gap-1.5 text-sm text-gray-500">
                            <Clock className="w-3.5 h-3.5" />
                            {formatRelativeTime(vacancy.created_at)}
                        </div>
                    </div>

                    {/* Arrow */}
                    <ArrowRight className="w-5 h-5 text-gray-500 group-hover:text-primary-400 group-hover:translate-x-1 transition-all duration-300" />
                </div>
            </div>
        </Link>
    )
}
