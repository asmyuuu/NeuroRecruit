import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import api from '@/services/api'

interface User {
    id: number
    email: string
    name: string
    role: 'seeker' | 'recruiter'
    is_active: boolean
    avatar_url?: string | null
    company?: string | null
    bio?: string | null
}

interface ProfileUpdate {
    name?: string
    avatar_url?: string | null
    company?: string | null
    bio?: string | null
}

interface AuthContextType {
    user: User | null
    token: string | null
    isLoading: boolean
    isSeeker: boolean
    isRecruiter: boolean
    login: (email: string, password: string) => Promise<void>
    register: (email: string, password: string, name: string, role: 'seeker' | 'recruiter') => Promise<void>
    logout: () => void
    updateProfile: (data: ProfileUpdate) => Promise<void>
    uploadAvatar: (file: File) => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [token, setToken] = useState<string | null>(() => localStorage.getItem('token'))
    const [isLoading, setIsLoading] = useState(true)

    const isSeeker = user?.role === 'seeker'
    const isRecruiter = user?.role === 'recruiter'

    useEffect(() => {
        if (token) {
            api.defaults.headers.common['Authorization'] = `Bearer ${token}`
            fetchUser()
        } else {
            setIsLoading(false)
        }
    }, [token])

    const fetchUser = async () => {
        try {
            const response = await api.get('/auth/me')
            setUser(response.data)
        } catch {
            localStorage.removeItem('token')
            setToken(null)
            delete api.defaults.headers.common['Authorization']
        } finally {
            setIsLoading(false)
        }
    }

    const login = async (email: string, password: string) => {
        const response = await api.post('/auth/login', { email, password })
        const { access_token } = response.data
        localStorage.setItem('token', access_token)
        api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`
        setToken(access_token)
        await fetchUser()
    }

    const register = async (email: string, password: string, name: string, role: 'seeker' | 'recruiter') => {
        await api.post('/auth/register', { email, password, name, role })
        await login(email, password)
    }

    const logout = () => {
        localStorage.removeItem('token')
        delete api.defaults.headers.common['Authorization']
        setToken(null)
        setUser(null)
    }

    const updateProfile = async (data: ProfileUpdate) => {
        const response = await api.patch('/auth/me', data)
        setUser(response.data)
    }

    const uploadAvatar = async (file: File) => {
        const formData = new FormData()
        formData.append('file', file)
        const response = await api.post('/auth/me/avatar', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        setUser(response.data)
    }

    return (
        <AuthContext.Provider value={{ user, token, isLoading, isSeeker, isRecruiter, login, register, logout, updateProfile, uploadAvatar }}>
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const context = useContext(AuthContext)
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider')
    }
    return context
}
