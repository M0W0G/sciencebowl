import { NextRequest, NextResponse } from 'next/server'
// import { getSession } from '@auth0/nextjs-auth0'
// import { prisma } from '@/lib/prisma'
// Temporarily disabled - import script excluded from deployment
// import { importScienceBowlQuestions } from '@/../scripts/import-questions'

export async function POST(request: NextRequest) {
  // Temporarily disabled during deployment - import functionality not available
  return NextResponse.json({ 
    error: 'Import functionality temporarily unavailable during deployment. Use local scripts instead.',
    available: false,
    suggestion: 'Run import scripts locally: npm run questions:import-science'
  }, { status: 503 })
}