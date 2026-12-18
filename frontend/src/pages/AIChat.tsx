import { useState, useEffect, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, Send, MessageSquare, Sparkles, Loader2, Bot, User as UserIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { chatApi, candidateApi, type ChatTurn } from '@/services/api'
import { useAuth } from '@/contexts/AuthContext'

interface ChatBubble extends ChatTurn {
    mode?: 'openai' | 'fallback'
}

export default function AIChat() {
    const { applicationId, candidateId, vacancyId } = useParams()
    const { isRecruiter } = useAuth()
    const { t } = useTranslation()
    const appId = applicationId ? parseInt(applicationId, 10) : null
    const [headerTitle, setHeaderTitle] = useState('AI Assistant')
    const [messages, setMessages] = useState<ChatBubble[]>([])
    const [input, setInput] = useState('')
    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')
    const scrollRef = useRef<HTMLDivElement>(null)

    const suggestedQuestions = isRecruiter
        ? [t('chat.recruiter.q1'), t('chat.recruiter.q2'), t('chat.recruiter.q3'), t('chat.recruiter.q4')]
        : [t('chat.seeker.q1'), t('chat.seeker.q2'), t('chat.seeker.q3'), t('chat.seeker.q4')]
    const headerSubtitle = isRecruiter ? t('chat.recruiterSubtitle') : t('chat.seekerSubtitle')

    useEffect(() => {
        // Try to load candidate name + vacancy title for header (when in recruiter view)
        if (candidateId && vacancyId) {
            candidateApi.getDetail(parseInt(candidateId, 10), parseInt(vacancyId, 10))
                .then((c) => setHeaderTitle(`AI Assistant — ${c.name}`))
                .catch(() => {})
        }
    }, [candidateId, vacancyId])

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight
        }
    }, [messages, sending])

    const send = async (text: string) => {
        if (!appId || !text.trim() || sending) return
        setError('')
        const userMsg: ChatBubble = { role: 'user', content: text.trim() }
        const history: ChatTurn[] = messages.map(({ role, content }) => ({ role, content }))
        setMessages((m) => [...m, userMsg])
        setInput('')
        setSending(true)
        try {
            const resp = await chatApi.ask(appId, userMsg.content, history)
            setMessages((m) => [...m, { role: 'assistant', content: resp.answer, mode: resp.mode }])
        } catch (err: any) {
            setError(err.response?.data?.detail || t('chat.errorAsk'))
        } finally {
            setSending(false)
        }
    }

    if (!appId) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-400">Application id is missing</p>
            </div>
        )
    }

    return (
        <div className="max-w-4xl mx-auto py-4 sm:py-6 animate-in">
            <Link
                to={vacancyId && candidateId ? `/vacancy/${vacancyId}/candidate/${candidateId}` : '/'}
                className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-4 sm:mb-6 text-sm"
            >
                <ArrowLeft className="w-4 h-4" />
                {t('common.back')}
            </Link>

            <div className="glass rounded-2xl overflow-hidden flex flex-col" style={{ height: 'min(70vh, calc(100vh - 8rem))' }}>
                {/* Header */}
                <div className="flex items-center justify-between p-3 sm:p-4 border-b border-white/10">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center flex-shrink-0">
                            <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                            <div className="font-bold text-white text-sm sm:text-base truncate">{headerTitle}</div>
                            <div className="text-xs text-gray-400 truncate">{headerSubtitle}</div>
                        </div>
                    </div>
                </div>

                {/* Messages */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
                    {messages.length === 0 && (
                        <div className="text-center py-6 sm:py-10">
                            <MessageSquare className="w-12 h-12 text-primary-400/40 mx-auto mb-3" />
                            <p className="text-gray-400 mb-4 text-sm sm:text-base px-2">
                                {isRecruiter ? t('chat.emptyHintRecruiter') : t('chat.emptyHintSeeker')}
                            </p>
                            <div className="flex flex-wrap gap-2 justify-center max-w-2xl mx-auto">
                                {suggestedQuestions.map((q) => (
                                    <button
                                        key={q}
                                        onClick={() => send(q)}
                                        className="text-sm px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 transition-colors"
                                    >
                                        {q}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((m, i) => (
                        <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            {m.role === 'assistant' && (
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center flex-shrink-0">
                                    <Bot className="w-4 h-4 text-white" />
                                </div>
                            )}
                            <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                                m.role === 'user'
                                    ? 'bg-primary-500/20 border border-primary-500/40 text-white'
                                    : 'bg-white/5 border border-white/10 text-gray-200'
                            }`}>
                                <div className="text-sm whitespace-pre-wrap leading-relaxed">{m.content}</div>
                                {m.role === 'assistant' && m.mode && (
                                    <div className="text-[10px] text-gray-500 mt-1 uppercase tracking-wider">
                                        {m.mode === 'openai' ? t('chat.modeOpenAI') : t('chat.modeRule')}
                                    </div>
                                )}
                            </div>
                            {m.role === 'user' && (
                                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                                    <UserIcon className="w-4 h-4 text-gray-300" />
                                </div>
                            )}
                        </div>
                    ))}

                    {sending && (
                        <div className="flex gap-2 justify-start">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-accent-violet flex items-center justify-center">
                                <Bot className="w-4 h-4 text-white" />
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-2xl px-4 py-2.5 flex items-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-primary-400" />
                                <span className="text-sm text-gray-400">{t('chat.thinking')}</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Input */}
                <form
                    onSubmit={(e) => { e.preventDefault(); send(input) }}
                    className="p-3 sm:p-4 border-t border-white/10 flex gap-2"
                >
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={t('chat.placeholder')}
                        disabled={sending}
                        className="flex-1"
                    />
                    <button
                        type="submit"
                        disabled={sending || !input.trim()}
                        className="btn-primary px-4"
                    >
                        <Send className="w-4 h-4" />
                    </button>
                </form>
            </div>

            {error && (
                <div className="mt-4 p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-400 text-sm">
                    {error}
                </div>
            )}
        </div>
    )
}
