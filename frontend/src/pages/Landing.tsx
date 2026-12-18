import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
    Brain, Sparkles, Zap, Target, BarChart3, Users, FileText,
    ArrowRight, CheckCircle2, MessageSquare, GraduationCap, DollarSign
} from 'lucide-react'

export default function Landing() {
    const { t } = useTranslation()
    const features = [
        { icon: Brain, title: 'AI Match Score', description: t('landing.howDescription').slice(0, 160) },
        { icon: Target, title: 'Skills Matching', description: t('landing.benefit3') },
        { icon: DollarSign, title: 'Adaptive Salary', description: t('landing.statsAccuracy') },
        { icon: GraduationCap, title: 'AI Interview', description: t('landing.benefit2') },
        { icon: MessageSquare, title: 'AI Assistant', description: t('landing.benefit4') },
        { icon: BarChart3, title: 'Kanban Board', description: t('landing.benefit1') },
    ]

    const benefits = [
        t('landing.benefit1'),
        t('landing.benefit2'),
        t('landing.benefit3'),
        t('landing.benefit4'),
    ]

    return (
        <div className="min-h-screen">
            {/* Hero */}
            <section className="relative py-20 lg:py-28 overflow-hidden">
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl animate-pulse-slow" />
                    <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent-violet/20 rounded-full blur-3xl animate-pulse-slow" />
                </div>

                <div className="text-center max-w-4xl mx-auto animate-in px-4">
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass mb-6">
                        <Sparkles className="w-4 h-4 text-primary-400" />
                        <span className="text-sm text-gray-300">{t('landing.badge')}</span>
                    </div>

                    <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold mb-6">
                        <span className="gradient-text">NeuroRecruit</span>
                    </h1>
                    <h2 className="text-xl sm:text-2xl lg:text-4xl font-bold text-white mb-6 leading-tight">
                        {t('landing.subtitle')}
                    </h2>
                    <p className="text-base sm:text-lg lg:text-xl text-gray-400 mb-10 max-w-2xl mx-auto">
                        {t('landing.description')}
                    </p>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 max-w-md sm:max-w-none mx-auto">
                        <Link to="/demo" className="btn-primary group justify-center">
                            <Zap className="w-5 h-5" />
                            {t('landing.tryDemo')}
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </Link>
                        <Link to="/register" className="btn-secondary justify-center">
                            <Users className="w-5 h-5" />
                            {t('landing.signUp')}
                        </Link>
                        <Link to="/login" className="btn-ghost justify-center">
                            {t('landing.signIn')}
                        </Link>
                    </div>

                    <p className="text-sm text-gray-500 mt-6">
                        {t('landing.demoHint')}
                    </p>
                </div>
            </section>

            {/* Stats */}
            <section className="py-10 sm:py-12 border-y border-white/5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 max-w-4xl mx-auto px-4">
                    {[
                        { value: '384', label: t('landing.statsVector') },
                        { value: '~95%', label: t('landing.statsAccuracy') },
                        { value: '3-5x', label: t('landing.statsSpeed') },
                        { value: '<1s', label: t('landing.statsLatency') },
                    ].map((stat) => (
                        <div key={stat.label} className="text-center">
                            <div className="text-2xl sm:text-3xl lg:text-4xl font-bold gradient-text mb-2">
                                {stat.value}
                            </div>
                            <div className="text-xs sm:text-sm text-gray-400">{stat.label}</div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Features */}
            <section className="py-14 sm:py-20 px-4">
                <div className="text-center mb-10 sm:mb-14">
                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-4">
                        {t('landing.featuresTitle')}
                    </h2>
                    <p className="text-gray-400 max-w-2xl mx-auto">
                        {t('landing.featuresSubtitle')}
                    </p>
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                    {features.map(({ icon: Icon, title, description }) => (
                        <div key={title} className="glass rounded-2xl p-6 hover-lift">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center mb-4">
                                <Icon className="w-6 h-6 text-white" />
                            </div>
                            <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
                            <p className="text-sm text-gray-400 leading-relaxed">{description}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* How it works */}
            <section className="py-14 sm:py-20 px-4">
                <div className="grid lg:grid-cols-2 gap-8 sm:gap-12 items-center max-w-6xl mx-auto">
                    <div>
                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-6">
                            {t('landing.howTitle')}
                        </h2>
                        <p className="text-gray-400 mb-6 leading-relaxed">
                            {t('landing.howDescription')}
                        </p>

                        <ul className="space-y-3 mb-8">
                            {benefits.map((benefit) => (
                                <li key={benefit} className="flex items-start gap-3">
                                    <CheckCircle2 className="w-5 h-5 text-primary-400 flex-shrink-0 mt-0.5" />
                                    <span className="text-gray-300">{benefit}</span>
                                </li>
                            ))}
                        </ul>

                        <Link to="/demo" className="btn-primary">
                            <Zap className="w-5 h-5" />
                            {t('landing.tryNow')}
                        </Link>
                    </div>

                    <div className="glass rounded-2xl p-8 space-y-4">
                        {[
                            { step: '1', title: 'Загрузка PDF', desc: 'PyPDF извлекает текст из резюме' },
                            { step: '2', title: 'Векторизация', desc: 'all-MiniLM-L6-v2 → 384D вектор' },
                            { step: '3', title: 'Cosine Similarity', desc: 'Сравнение векторов резюме и вакансии' },
                            { step: '4', title: 'Match Score', desc: 'Результат от 0% до 100%' },
                        ].map(({ step, title, desc }) => (
                            <div key={step} className="flex items-center gap-4 p-4 rounded-xl bg-white/5">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center font-bold text-white flex-shrink-0">
                                    {step}
                                </div>
                                <div className="flex-1">
                                    <div className="font-semibold text-white">{title}</div>
                                    <div className="text-sm text-gray-400">{desc}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="py-14 sm:py-20 px-4">
                <div className="glass rounded-3xl p-8 sm:p-10 lg:p-14 max-w-4xl mx-auto text-center">
                    <FileText className="w-12 h-12 text-primary-400 mx-auto mb-4" />
                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-4">
                        {t('landing.ctaTitle')}
                    </h2>
                    <p className="text-gray-400 mb-8 max-w-xl mx-auto">
                        {t('landing.ctaText')}
                    </p>

                    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                        <Link to="/register" className="btn-primary justify-center">
                            <Users className="w-5 h-5" />
                            {t('landing.createAccount')}
                        </Link>
                        <Link to="/demo" className="btn-secondary justify-center">
                            <Sparkles className="w-5 h-5" />
                            {t('landing.tryDemo')}
                        </Link>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="py-8 border-t border-white/5 text-center text-sm text-gray-500 px-4">
                <div className="flex items-center justify-center gap-2 mb-2">
                    <Brain className="w-4 h-4 text-primary-400" />
                    <span className="font-semibold gradient-text">NeuroRecruit</span>
                </div>
                <p>{t('landing.footer')}</p>
            </footer>
        </div>
    )
}
