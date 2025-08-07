import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamMemberRole } from '@prisma/client'

// Check team permissions
async function checkTeamPermission(
  teamId: string, 
  userId: string, 
  requiredRoles: TeamMemberRole[]
): Promise<{ hasPermission: boolean; userRole?: TeamMemberRole }> {
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
    select: { role: true }
  })

  if (!membership) {
    return { hasPermission: false }
  }

  return {
    hasPermission: requiredRoles.some(role => role === membership.role),
    userRole: membership.role
  }
}

const createAnnouncementSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  content: z.string().min(1, 'Content is required').max(2000, 'Content too long')
})

// GET /api/teams/[teamId]/announcements - List team announcements
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to view announcements' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found' },
        { status: 404 }
      )
    }

    const { teamId } = await params

    // Check if user is team member
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN, TeamMemberRole.STUDENT]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You are not a member of this team' },
        { status: 403 }
      )
    }

    const announcements = await prisma.teamAnnouncement.findMany({
      where: { teamId },
      include: {
        author: {
          select: { name: true, email: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json({
      success: true,
      announcements,
      message: 'Announcements retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching announcements:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch announcements' },
      { status: 500 }
    )
  }
}

// POST /api/teams/[teamId]/announcements - Create announcement
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to create announcements' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return NextResponse.json(
        { error: 'User not found', message: 'User account not found' },
        { status: 404 }
      )
    }

    const { teamId } = await params

    // Check permissions - only teachers can create announcements
    const { hasPermission } = await checkTeamPermission(
      teamId, 
      user.id, 
      [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
    )

    if (!hasPermission) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only team teachers can create announcements' },
        { status: 403 }
      )
    }

    // Parse and validate request body
    const body = await request.json()
    const validationResult = createAnnouncementSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid announcement data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { title, content } = validationResult.data

    // Create announcement
    const announcement = await prisma.teamAnnouncement.create({
      data: {
        teamId,
        title,
        content,
        createdBy: user.id
      },
      include: {
        author: {
          select: { name: true, email: true }
        }
      }
    })

    return NextResponse.json({
      success: true,
      announcement,
      message: 'Announcement created successfully'
    })

  } catch (error) {
    console.error('Error creating announcement:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to create announcement' },
      { status: 500 }
    )
  }
}