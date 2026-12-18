import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, FileText, CheckCircle, XCircle, Loader2 } from 'lucide-react'
import { uploadApi } from '@/services/api'
import { cn } from '@/lib/utils'

interface FileUploadProps {
    vacancyId: number
    onUploadComplete?: () => void
}

interface UploadStatus {
    file: File
    status: 'pending' | 'uploading' | 'success' | 'error'
    matchScore?: number
    error?: string
}

export default function FileUpload({ vacancyId, onUploadComplete }: FileUploadProps) {
    const [uploads, setUploads] = useState<UploadStatus[]>([])
    const [isUploading, setIsUploading] = useState(false)

    const uploadFile = async (file: File): Promise<void> => {
        // Update status to uploading
        setUploads(prev => prev.map(u =>
            u.file === file ? { ...u, status: 'uploading' as const } : u
        ))

        try {
            const result = await uploadApi.uploadResume(vacancyId, file)

            // Update status to success
            setUploads(prev => prev.map(u =>
                u.file === file
                    ? { ...u, status: 'success' as const, matchScore: result.match_score }
                    : u
            ))
        } catch (error) {
            // Update status to error
            setUploads(prev => prev.map(u =>
                u.file === file
                    ? { ...u, status: 'error' as const, error: 'Upload failed' }
                    : u
            ))
        }
    }

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        // Filter only PDF files
        const pdfFiles = acceptedFiles.filter(f => f.type === 'application/pdf')

        if (pdfFiles.length === 0) return

        // Add files to upload queue
        const newUploads: UploadStatus[] = pdfFiles.map(file => ({
            file,
            status: 'pending' as const,
        }))

        setUploads(prev => [...prev, ...newUploads])
        setIsUploading(true)

        // Upload files sequentially
        for (const file of pdfFiles) {
            await uploadFile(file)
        }

        setIsUploading(false)
        onUploadComplete?.()
    }, [vacancyId, onUploadComplete])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/pdf': ['.pdf']
        },
        multiple: true,
    })

    const clearCompleted = () => {
        setUploads(prev => prev.filter(u => u.status === 'uploading' || u.status === 'pending'))
    }

    return (
        <div className="space-y-4">
            {/* Drop Zone */}
            <div
                {...getRootProps()}
                className={cn(
                    "glass rounded-xl p-8 border-2 border-dashed transition-all duration-200 cursor-pointer",
                    isDragActive
                        ? "border-primary-500 bg-primary-500/10"
                        : "border-white/10 hover:border-white/30 hover:bg-white/5"
                )}
            >
                <input {...getInputProps()} />

                <div className="text-center">
                    <div className={cn(
                        "w-14 h-14 mx-auto mb-4 rounded-xl flex items-center justify-center transition-colors",
                        isDragActive ? "bg-primary-500" : "bg-surface-800"
                    )}>
                        <Upload className={cn(
                            "w-7 h-7",
                            isDragActive ? "text-white" : "text-gray-400"
                        )} />
                    </div>

                    <h3 className="font-medium text-white mb-1">
                        {isDragActive ? 'Drop files here' : 'Upload Resumes'}
                    </h3>
                    <p className="text-sm text-gray-400">
                        Drag & drop PDF files or click to browse
                    </p>
                </div>
            </div>

            {/* Upload Queue */}
            {uploads.length > 0 && (
                <div className="glass rounded-xl p-4">
                    <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm font-medium text-gray-300">Upload Queue</h4>
                        {uploads.some(u => u.status === 'success' || u.status === 'error') && (
                            <button
                                onClick={clearCompleted}
                                className="text-xs text-gray-500 hover:text-gray-300"
                            >
                                Clear completed
                            </button>
                        )}
                    </div>

                    <div className="space-y-2">
                        {uploads.map((upload, index) => (
                            <div
                                key={`${upload.file.name}-${index}`}
                                className="flex items-center gap-3 p-2 rounded-lg bg-surface-900/50"
                            >
                                <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />

                                <div className="flex-1 min-w-0">
                                    <p className="text-sm text-white truncate">{upload.file.name}</p>
                                    {upload.status === 'success' && upload.matchScore && (
                                        <p className="text-xs text-emerald-400">
                                            Match: {upload.matchScore.toFixed(1)}%
                                        </p>
                                    )}
                                    {upload.status === 'error' && (
                                        <p className="text-xs text-red-400">{upload.error}</p>
                                    )}
                                </div>

                                <div className="flex-shrink-0">
                                    {upload.status === 'pending' && (
                                        <div className="w-5 h-5 rounded-full border-2 border-gray-600" />
                                    )}
                                    {upload.status === 'uploading' && (
                                        <Loader2 className="w-5 h-5 text-primary-400 animate-spin" />
                                    )}
                                    {upload.status === 'success' && (
                                        <CheckCircle className="w-5 h-5 text-emerald-400" />
                                    )}
                                    {upload.status === 'error' && (
                                        <XCircle className="w-5 h-5 text-red-400" />
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
