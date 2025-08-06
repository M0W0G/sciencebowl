import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@auth0/nextjs-auth0'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { TeamType, TeamMemberRole } from '@prisma/client'
import { createErrorResponse, createSuccessResponse, handleApiError } from '@/lib/api-helpers'

// Generate a unique invite code
function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let result = ''
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

// Validation schemas
const createTeamSchema = z.object({
  name: z.string().min(1, 'Team name is required').max(100, 'Team name too long'),
  description: z.string().max(500, 'Description too long').optional(),
  teamType: z.enum(['CLASSROOM', 'STUDY_GROUP', 'COMPETITION']).default('CLASSROOM'),
  isPublic: z.boolean().default(false),
})

// GET /api/teams - List user's teams
export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return createErrorResponse('Unauthorized', 'Please log in to view teams', 401)
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true }
    })

    if (!user) {
      return createErrorResponse('User not found', 'User account not found', 404)
    }

    // Get teams where user is a member
    const teamMemberships = await prisma.teamMember.findMany({
      where: { userId: user.id },
      include: {
        team: {
          include: {
            creator: { select: { name: true, email: true } },
            _count: {
              select: {
                members: true,
                assignments: true
              }
            }
          }
        }
      },
      orderBy: { joinedAt: 'desc' }
    })

    const teams = teamMemberships.map(membership => {
      // Only show invite code to team owners, teachers, and admins
      const adminRoles = [TeamMemberRole.OWNER, TeamMemberRole.TEACHER, TeamMemberRole.ADMIN]
      const canSeeInviteCode = adminRoles.some(role => role === membership.role)
      
      return {
        id: membership.team.id,
        name: membership.team.name,
        description: membership.team.description,
        teamType: membership.team.teamType,
        inviteCode: canSeeInviteCode ? membership.team.inviteCode : undefined,
        isPublic: membership.team.isPublic,
        createdAt: membership.team.createdAt,
        creator: membership.team.creator,
        memberCount: membership.team._count.members,
        assignmentCount: membership.team._count.assignments,
        userRole: membership.role,
        joinedAt: membership.joinedAt
      }
    })

    return NextResponse.json({
      success: true,
      teams,
      message: 'Teams retrieved successfully'
    })

  } catch (error) {
    console.error('Error fetching teams:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to fetch teams' },
      { status: 500 }
    )
  }
}

// POST /api/teams - Create a new team
export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request, NextResponse.next())
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'Please log in to create teams' },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { auth0Sub: session.user.sub },
      select: { id: true, role: true }
    })

    if (!user) {
      return createErrorResponse('User not found', 'User account not found', 404)
    }

    // Parse and validate request body
    const body = await request.json()
    const validationResult = createTeamSchema.safeParse(body)
    
    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          message: 'Invalid team data',
          details: validationResult.error.issues
        },
        { status: 400 }
      )
    }

    const { name, description, teamType, isPublic } = validationResult.data

    // Generate unique invite code
    let inviteCode: string
    let attempts = 0
    do {
      inviteCode = generateInviteCode()
      const existing = await prisma.team.findUnique({
        where: { inviteCode },
        select: { id: true }
      })
      if (!existing) break
      attempts++
    } while (attempts < 10) // Prevent infinite loop

    if (attempts >= 10) {
      return NextResponse.json(
        { error: 'Service error', message: 'Unable to generate unique invite code' },
        { status: 500 }
      )
    }

    // Determine creator's role in the team
    const creatorRole: TeamMemberRole = teamType === 'CLASSROOM' && user.role === 'TEACHER' 
      ? TeamMemberRole.TEACHER 
      : TeamMemberRole.OWNER

    // Create team and add creator as member in transaction
    const team = await prisma.$transaction(async (tx) => {
      const newTeam = await tx.team.create({
        data: {
          name,
          description,
          teamType: teamType as TeamType,
          isPublic,
          inviteCode,
          createdBy: user.id,
          settings: {
            allowStudentInvites: false,
            requireApproval: teamType === 'CLASSROOM',
            maxMembers: 100
          }
        }
      })

      // Add creator as team member
      await tx.teamMember.create({
        data: {
          teamId: newTeam.id,
          userId: user.id,
          role: creatorRole
        }
      })

      return newTeam
    })

    return NextResponse.json({
      success: true,
      team: {
        id: team.id,
        name: team.name,
        description: team.description,
        teamType: team.teamType,
        inviteCode: team.inviteCode,
        isPublic: team.isPublic,
        createdAt: team.createdAt,
        userRole: creatorRole
      },
      message: 'Team created successfully'
    })

  } catch (error) {
    console.error('Error creating team:', error)
    return NextResponse.json(
      { error: 'Internal server error', message: 'Failed to create team' },
      { status: 500 }
    )
  }
}