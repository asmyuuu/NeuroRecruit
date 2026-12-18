import axios from 'axios'

export const API_BASE_URL = 'http://localhost:8000'

/**
 * Build a full URL for a backend asset (e.g. uploaded avatar).
 * Accepts absolute URLs and returns them as-is.
 */
export function resolveAssetUrl(url?: string | null): string {
    if (!url) return ''
    if (/^https?:\/\//i.test(url)) return url
    if (url.startsWith('/')) return `${API_BASE_URL}${url}`
    return `${API_BASE_URL}/${url}`
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Types
export interface Vacancy {
  id: number
  title: string
  description: string
  created_at: string
  candidate_count?: number
  salary_min?: number | null
  salary_max?: number | null
  salary_currency?: string | null
  requires_interview?: boolean
  max_interview_attempts?: number
}

export interface VacancyCreate {
  title: string
  description: string
  salary_min?: number
  salary_max?: number
  salary_currency?: string
  requires_interview?: boolean
  max_interview_attempts?: number
}

export interface VacancyUpdate {
  title?: string
  description?: string
  salary_min?: number
  salary_max?: number
  salary_currency?: string
  requires_interview?: boolean
  max_interview_attempts?: number
}

export interface Candidate {
  id: number
  name: string
  email: string | null
  phone: string | null
  filename: string
  match_score: number
  status: string
  application_id: number
}

export interface CandidateDetail extends Candidate {
  resume_text: string
}

export interface Stats {
  total_vacancies: number
  total_candidates: number
  total_applications: number
  average_match_score: number
  recent_applications: number
}

export interface UploadResponse {
  message: string
  candidate_id: number
  candidate_name: string
  match_score: number
  application_id: number
}

// API Functions

export const vacancyApi = {
  // Get all vacancies
  getAll: async (): Promise<Vacancy[]> => {
    const response = await api.get('/vacancies/')
    return response.data
  },

  // Get single vacancy
  getById: async (id: number): Promise<Vacancy> => {
    const response = await api.get(`/vacancies/${id}`)
    return response.data
  },

  // Create vacancy
  create: async (data: VacancyCreate): Promise<Vacancy> => {
    const response = await api.post('/vacancies/', data)
    return response.data
  },

  // Update vacancy
  update: async (id: number, data: VacancyUpdate): Promise<Vacancy> => {
    const response = await api.put(`/vacancies/${id}`, data)
    return response.data
  },

  // Delete vacancy
  delete: async (id: number): Promise<void> => {
    await api.delete(`/vacancies/${id}`)
  },

  // Get candidates for vacancy
  getCandidates: async (vacancyId: number): Promise<Candidate[]> => {
    const response = await api.get(`/vacancies/${vacancyId}/candidates`)
    return response.data
  },

  // Export candidates as CSV
  exportCsv: async (vacancyId: number): Promise<void> => {
    const response = await api.get(`/vacancies/${vacancyId}/export`, {
      responseType: 'blob'
    })
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `candidates_${vacancyId}.csv`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  },
}

export interface SkillsMatch {
  candidate_name: string
  vacancy_title: string
  candidate_skills: string[]
  vacancy_skills: string[]
  matched_skills: string[]
  missing_skills: string[]
  extra_skills: string[]
  skills_match_percentage: number
  total_required: number
  total_matched: number
}

export const candidateApi = {
  // Get candidate detail with resume text
  getDetail: async (candidateId: number, vacancyId: number): Promise<CandidateDetail> => {
    const response = await api.get(`/candidates/${candidateId}`, {
      params: { vacancy_id: vacancyId }
    })
    return response.data
  },

  // Get skills matching analysis
  getSkillsMatch: async (candidateId: number, vacancyId: number): Promise<SkillsMatch> => {
    const response = await api.get(`/candidates/${candidateId}/skills-match`, {
      params: { vacancy_id: vacancyId }
    })
    return response.data
  },

  // Download resume PDF
  downloadResume: async (candidateId: number, filename: string): Promise<void> => {
    const response = await api.get(`/candidates/${candidateId}/resume`, {
      responseType: 'blob'
    })
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  },
}

export const uploadApi = {
  // Upload resume PDF
  uploadResume: async (vacancyId: number, file: File): Promise<UploadResponse> => {
    const formData = new FormData()
    formData.append('file', file)
    
    const response = await api.post(`/upload/${vacancyId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },
}

export interface SalaryRecommendation {
  recommended_amount: number | null
  band: 'low' | 'medium' | 'high'
  label: string
  salary_min: number | null
  salary_max: number | null
  currency: string
  match_score: number
  rationale: string
}

export const applicationApi = {
  // Update application status
  updateStatus: async (applicationId: number, status: string): Promise<void> => {
    await api.patch(`/applications/${applicationId}`, { status })
  },

  // Get adaptive salary recommendation
  getSalaryRecommendation: async (applicationId: number): Promise<SalaryRecommendation> => {
    const response = await api.get(`/applications/${applicationId}/salary-recommendation`)
    return response.data
  },
}

export const statsApi = {
  // Get dashboard stats
  getStats: async (): Promise<Stats> => {
    const response = await api.get('/stats')
    return response.data
  },
}

export interface MyApplication {
  id: number
  vacancy_id: number
  vacancy_title: string
  vacancy_description: string
  match_score: number
  status: string
  applied_at: string
  status_color: {
    color: string
    label: string
    icon: string
  }
}

// Public API for Job Seekers
export const publicApi = {
  // Get all public vacancies
  getVacancies: async (): Promise<Vacancy[]> => {
    const response = await api.get('/public/vacancies')
    return response.data
  },

  // Get single public vacancy
  getVacancy: async (id: number): Promise<Vacancy> => {
    const response = await api.get(`/public/vacancies/${id}`)
    return response.data
  },

  // Apply to vacancy
  apply: async (vacancyId: number, file: File): Promise<{ message: string; match_score: number; application_id: number }> => {
    const formData = new FormData()
    formData.append('file', file)
    
    const response = await api.post(`/public/vacancies/${vacancyId}/apply`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },

  // Get my applications
  getMyApplications: async (): Promise<MyApplication[]> => {
    const response = await api.get('/public/my-applications')
    return response.data
  },
}

// ============== AI Chat ==============

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatAskResponse {
  answer: string
  mode: 'openai' | 'fallback'
  viewer_role: 'recruiter' | 'seeker'
  match_score: number
  matched_skills: string[]
  missing_skills: string[]
}

export interface RecruiterVerdict {
  verdict: 'strong_hire' | 'consider' | 'weak_hire' | 'no_hire'
  verdict_label: string
  summary: string
  strengths: string[]
  weaknesses: string[]
  questions_to_ask: string[]
  salary_advice: string
  mode: 'openai' | 'fallback'
}

export const chatApi = {
  ask: async (applicationId: number, question: string, history: ChatTurn[]): Promise<ChatAskResponse> => {
    const response = await api.post('/chat/ask', {
      application_id: applicationId,
      question,
      history,
    })
    return response.data
  },
}

export const verdictApi = {
  get: async (applicationId: number): Promise<RecruiterVerdict> => {
    const response = await api.get(`/applications/${applicationId}/verdict`)
    return response.data
  },
}

// ============== AI Interview ==============

export interface InterviewQuestion {
  question: string
  skill: string
  expected_keywords: string[]
}

export interface InterviewGenerateResponse {
  vacancy_title: string
  questions: InterviewQuestion[]
  mode: 'openai' | 'fallback'
}

export interface InterviewAnswer {
  question: string
  expected_keywords: string[]
  skill: string
  answer: string
}

export interface InterviewQuestionResult {
  question: string
  skill: string
  score: number
  keyword_coverage: number
  length_score: number
  semantic_score: number
  feedback: string
  mode: 'openai' | 'rule'
}

export interface InterviewScoreResponse {
  session_id: number
  overall_score: number
  mode: 'openai' | 'rule'
  completed_at: string
  results: InterviewQuestionResult[]
}

export interface InterviewSessionResult extends InterviewQuestionResult {
  answer: string
}

export interface InterviewSession {
  session_id: number
  overall_score: number
  mode: 'openai' | 'rule'
  completed_at: string
  results: InterviewSessionResult[]
}

export interface InterviewSessionList {
  items: InterviewSession[]
  best_session_id: number | null
  max_attempts: number
  attempts_used: number
  attempts_left: number
}

export interface PreInterviewStatus {
  requires_interview: boolean
  max_attempts: number
  attempts_used: number
  attempts_left: number
  best_score: number | null
  already_applied: boolean
  sessions: { session_id: number; overall_score: number; mode: string; completed_at: string }[]
}

export const interviewApi = {
  generate: async (applicationId: number): Promise<InterviewGenerateResponse> => {
    const response = await api.post('/interview/generate', { application_id: applicationId })
    return response.data
  },

  score: async (applicationId: number, answers: InterviewAnswer[]): Promise<InterviewScoreResponse> => {
    const response = await api.post('/interview/score', {
      application_id: applicationId,
      answers,
    })
    return response.data
  },

  sessions: async (applicationId: number): Promise<InterviewSessionList> => {
    const response = await api.get(`/interview/sessions/${applicationId}`)
    return response.data
  },

  // Pre-apply flow (vacancy.requires_interview = true)
  preStatus: async (vacancyId: number): Promise<PreInterviewStatus> => {
    const response = await api.get(`/public/vacancies/${vacancyId}/interview-status`)
    return response.data
  },
  preGenerate: async (vacancyId: number): Promise<InterviewGenerateResponse & { attempts_left: number; attempts_used: number }> => {
    const response = await api.post(`/public/vacancies/${vacancyId}/pre-interview/generate`)
    return response.data
  },
  preScore: async (vacancyId: number, answers: InterviewAnswer[]): Promise<InterviewScoreResponse & { attempts_used: number; attempts_left: number }> => {
    const response = await api.post(`/public/vacancies/${vacancyId}/pre-interview/score`, { vacancy_id: vacancyId, answers })
    return response.data
  },
  applyAfterInterview: async (vacancyId: number, file: File): Promise<{ message: string; match_score: number; application_id: number; best_interview_score: number; linked_sessions: number }> => {
    const formData = new FormData()
    formData.append('file', file)
    const response = await api.post(`/public/vacancies/${vacancyId}/apply-after-interview`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },
}

// ============== Demo API (no auth) ==============

export interface DemoVacancy {
  id: string
  title: string
  description: string
}

export interface DemoMatchResult {
  vacancy_title: string
  match_score: number
  source: 'uploaded' | 'sample'
  candidate_skills: string[]
  vacancy_skills: string[]
  matched_skills: string[]
  missing_skills: string[]
  extra_skills: string[]
  skills_match_percentage: number
  total_required: number
  total_matched: number
}

export const demoApi = {
  getVacancies: async (): Promise<DemoVacancy[]> => {
    const response = await axios.get(`${API_BASE_URL}/demo/vacancies`)
    return response.data
  },

  getSampleResume: async (): Promise<{ text: string }> => {
    const response = await axios.get(`${API_BASE_URL}/demo/sample-resume`)
    return response.data
  },

  match: async (vacancyId: string, file?: File): Promise<DemoMatchResult> => {
    const url = `${API_BASE_URL}/demo/match?vacancy_id=${encodeURIComponent(vacancyId)}`
    if (file) {
      const formData = new FormData()
      formData.append('file', file)
      const response = await axios.post(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return response.data
    }
    // No file -> use sample resume on the backend. Send an empty body, no FormData.
    const response = await axios.post(url)
    return response.data
  },
}

export default api
