import { Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import CreateJob from './pages/CreateJob'
import JobDetails from './pages/JobDetails'
import KanbanBoard from './pages/KanbanBoard'
import CandidateDetails from './pages/CandidateDetails'
import JobBoard from './pages/JobBoard'
import MyApplications from './pages/MyApplications'
import Login from './pages/Login'
import Register from './pages/Register'
import Landing from './pages/Landing'
import Demo from './pages/Demo'
import Profile from './pages/Profile'
import AIChat from './pages/AIChat'
import AIInterview from './pages/AIInterview'
import ApplyWithInterview from './pages/ApplyWithInterview'

function PrivateRoute({ children, requireRecruiter = false, requireSeeker = false }: { children: React.ReactNode; requireRecruiter?: boolean; requireSeeker?: boolean }) {
    const { user, isLoading, isRecruiter, isSeeker } = useAuth()

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }

    if (!user) {
        return <Navigate to="/landing" />
    }

    if (requireRecruiter && !isRecruiter) {
        return <Navigate to="/" />
    }

    if (requireSeeker && !isSeeker) {
        return <Navigate to="/" />
    }

    return <>{children}</>
}

function PublicRoute({ children }: { children: React.ReactNode }) {
    const { user, isLoading } = useAuth()

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            </div>
        )
    }

    return user ? <Navigate to="/" /> : <>{children}</>
}

function RoleBasedHome() {
    const { isRecruiter } = useAuth()
    return isRecruiter ? <Dashboard /> : <JobBoard />
}

function AppRoutes() {
    return (
        <div className="min-h-screen">
            <Navbar />
            <main className="container mx-auto px-3 sm:px-4 py-4 sm:py-8">
                <Routes>
                    {/* Public routes */}
                    <Route path="/landing" element={<Landing />} />
                    <Route path="/demo" element={<Demo />} />
                    <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                    <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

                    {/* Home - role based */}
                    <Route path="/" element={<PrivateRoute><RoleBasedHome /></PrivateRoute>} />

                    {/* Profile - any logged in user */}
                    <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />

                    {/* AI Chat - per application (recruiter or seeker who owns it) */}
                    <Route path="/chat/application/:applicationId" element={<PrivateRoute><AIChat /></PrivateRoute>} />
                    <Route path="/chat/vacancy/:vacancyId/candidate/:candidateId/application/:applicationId" element={<PrivateRoute><AIChat /></PrivateRoute>} />

                    {/* AI Interview */}
                    <Route path="/interview/application/:applicationId" element={<PrivateRoute><AIInterview /></PrivateRoute>} />
                    <Route path="/interview/vacancy/:vacancyId/candidate/:candidateId/application/:applicationId" element={<PrivateRoute><AIInterview /></PrivateRoute>} />

                    {/* Job Seeker routes */}
                    <Route path="/my-applications" element={<PrivateRoute requireSeeker><MyApplications /></PrivateRoute>} />
                    <Route path="/apply/:vacancyId" element={<PrivateRoute requireSeeker><ApplyWithInterview /></PrivateRoute>} />

                    {/* Recruiter only routes */}
                    <Route path="/create" element={<PrivateRoute requireRecruiter><CreateJob /></PrivateRoute>} />
                    <Route path="/vacancy/:id" element={<PrivateRoute requireRecruiter><JobDetails /></PrivateRoute>} />
                    <Route path="/vacancy/:vacancyId/candidate/:candidateId" element={<PrivateRoute requireRecruiter><CandidateDetails /></PrivateRoute>} />
                    <Route path="/vacancy/:id/kanban" element={<PrivateRoute requireRecruiter><KanbanBoard /></PrivateRoute>} />
                </Routes>
            </main>
        </div>
    )
}

function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <AppRoutes />
            </AuthProvider>
        </ThemeProvider>
    )
}

export default App
