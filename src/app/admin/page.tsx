'use client'

import { useState } from 'react'
import { useUser } from '@auth0/nextjs-auth0/client'
import { Button } from '@/components/ui/button'
import { Upload, Database, AlertCircle, CheckCircle } from 'lucide-react'

export default function AdminPage() {
  const { user, isLoading } = useUser()
  const [importStatus, setImportStatus] = useState<'idle' | 'importing' | 'success' | 'error'>('idle')
  const [importMessage, setImportMessage] = useState('')
  const [sourcePath, setSourcePath] = useState('')
  const [overwrite, setOverwrite] = useState(false)

  const handleImport = async () => {
    if (!sourcePath.trim()) {
      setImportStatus('error')
      setImportMessage('Please provide a source path')
      return
    }

    setImportStatus('importing')
    setImportMessage('Starting import...')

    try {
      const response = await fetch('/api/admin/import-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sourcePath: sourcePath.trim(),
          overwrite
        })
      })

      const data = await response.json()

      if (response.ok) {
        setImportStatus('success')
        setImportMessage(`Successfully imported ${data.stats.imported} questions!`)
      } else {
        setImportStatus('error')
        setImportMessage(data.error || 'Import failed')
      }
    } catch (error) {
      setImportStatus('error')
      setImportMessage('Network error occurred')
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
          <p className="text-gray-600 mb-4">Please sign in to access the admin panel.</p>
          <Button asChild>
            <a href="/api/auth/login">Sign In</a>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Panel</h1>
          <p className="text-gray-600">Manage Science Bowl questions and platform settings</p>
        </div>

        {/* Question Import Section */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex items-center space-x-2 mb-4">
            <Upload className="w-5 h-5 text-blue-600" />
            <h2 className="text-xl font-semibold text-gray-900">Import Questions</h2>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Source Path
              </label>
              <input
                type="text"
                value={sourcePath}
                onChange={(e) => setSourcePath(e.target.value)}
                placeholder="/path/to/questions.json or /path/to/questions/directory"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-500 mt-1">
                Path to JSON file or directory containing Science Bowl questions
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="overwrite"
                checked={overwrite}
                onChange={(e) => setOverwrite(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="overwrite" className="text-sm text-gray-700">
                Overwrite existing questions
              </label>
            </div>

            <Button
              onClick={handleImport}
              disabled={importStatus === 'importing'}
              className="w-full sm:w-auto"
            >
              {importStatus === 'importing' ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  Import Questions
                </>
              )}
            </Button>

            {/* Status Message */}
            {importMessage && (
              <div className={`flex items-center space-x-2 p-3 rounded-md ${
                importStatus === 'success' 
                  ? 'bg-green-50 text-green-700 border border-green-200'
                  : importStatus === 'error'
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-blue-50 text-blue-700 border border-blue-200'
              }`}>
                {importStatus === 'success' && <CheckCircle className="w-5 h-5" />}
                {importStatus === 'error' && <AlertCircle className="w-5 h-5" />}
                <span className="text-sm">{importMessage}</span>
              </div>
            )}
          </div>
        </div>

        {/* Quick Start Guide */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center space-x-2 mb-4">
            <Database className="w-5 h-5 text-green-600" />
            <h2 className="text-xl font-semibold text-gray-900">Quick Start Guide</h2>
          </div>
          
          <div className="space-y-4 text-sm text-gray-600">
            <div>
              <h3 className="font-medium text-gray-900 mb-2">1. Download Science Bowl Questions</h3>
              <p>
                Download the questions dataset from{' '}
                <a 
                  href="https://github.com/arxenix/Scibowl_Questions" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  arxenix/Scibowl_Questions
                </a>
                {' '}repository.
              </p>
            </div>
            
            <div>
              <h3 className="font-medium text-gray-900 mb-2">2. Prepare Database</h3>
              <p>Make sure you&apos;ve run the database migrations and seeded categories:</p>
              <code className="block bg-gray-100 p-2 rounded mt-1 font-mono text-xs">
                npm run db:migrate && npm run db:seed
              </code>
            </div>
            
            <div>
              <h3 className="font-medium text-gray-900 mb-2">3. Import Questions</h3>
              <p>
                Use the import form above, or run the CLI command:
              </p>
              <code className="block bg-gray-100 p-2 rounded mt-1 font-mono text-xs">
                npm run questions:import /path/to/questions.json
              </code>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}