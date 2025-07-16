# sciencebowl

		
Project Overview: Science Bowl Prep Platform
					
I am seeking to develop a resourceful and engaging online platform to help students prepare for the national-level competition. The goal is to create a more personable, interactive, and feature-rich alternative to the existing PrepForStem site (https://www.prepforstem.com/). The national-level content is often at a high school to early-college level, even for middle school contestants, so the platform must be rigorous and adaptive.
					
Key Features and Improvements
					
1. Answer Feedback System
					
Provide detailed explanations on why a student’s answer is correct or incorrect. Consider integrating an open-source large language model (LLM) to generate dynamic, context- aware feedback. This will encourage deeper understanding rather than rote memorization.
					
2. Performance Tracking & Analytics
					
Implement tracking for student performance across attempted questions. Display statistics on accuracy by category, progress over time, and areas of weakness. Take inspiration from platforms like Anki and UWorld.
					
3. Sleek, User-Friendly UI
					
Redesign the user interface to be clean, modern, and engaging. Ensure responsive design for both desktop and mobile users. Prioritize ease of navigation, clarity of information, and motivating visuals.
					
4. Classroom Functionality (lowest priority for integration)
					
Introduce the ability to create class groups with defined teacher and student roles. Allow teachers/coaches to assign custom tests, monitor progress, and tailor content for their teams. Facilitate collaborative learning and tracking at the team level. 
				
			
			 			 			 		
Frontend:
Framework: Next.js (React)
Language: TypeScript
Styling: Tailwind CSS
UI Components: Shadcn/UI
Hosting: Vercel
CDN: Cloudflare CDN

Backend:
Runtime: Node.js (LTS)
Framework: Fastify (preferred) or Express
Language: TypeScript
ORM: Prisma
Authentication: Auth0 or Clerk
Hosting: Docker containers on Google Cloud Run or Kubernetes (GKE)
API Gateway: Cloud Load Balancer

Responsibilities:
User authentication and session management.
Question delivery and scoring.
Progress and analytics tracking.
Classroom and team management.
Proxying ML feedback requests to the Python microservice.

ML Microservice:
Runtime: Python 3.11+
 Framework: FastAPI
 Model Serving: Hugging Face Transformers / PyTorch / Ollama
 Hosting: Docker container (GPU-enabled if necessary)
 Scaling: Independently auto-scaled deployment
Responsibilities:
Load NLP models in memory.
Generate dynamic, contextual answer feedback.
Return structured JSON responses to the Node.js API.


## Design Language

Our platform employs a clean, modern design language focused on educational clarity and accessibility:

**Visual Identity**
- Primary blue (#2563eb) for branding, CTAs, and key interactive elements
- Neutral grays for text hierarchy and subtle backgrounds
- Soft gradient backgrounds (blue-50 to gray-50) for visual interest
- Clean white cards with subtle shadows for content organization

**Typography & Layout**
- Large, bold headings (text-4xl to text-6xl) for impact
- Generous spacing and padding for readability
- Consistent 16px baseline grid system
- Mobile-first responsive design with logical breakpoints

**Interactive Elements**
- Rounded corners (0.5rem radius) for modern, friendly feel
- Smooth hover transitions (200ms duration)
- Icon-text pairings using Lucide React icons
- Prominent call-to-action buttons with clear visual hierarchy

**User Experience Principles**
- Sticky navigation for persistent access
- Collapsible mobile menu for space efficiency
- Gradient accent areas to highlight important sections
- Consistent spacing patterns using Tailwind's scale

This design language prioritizes accessibility, educational focus, and competitive readiness while maintaining a professional yet approachable aesthetic.

## Database Schema

**Technology Stack:**
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: Auth0 (no custom password storage)
- **Security**: Row-level security, encrypted connections, parameterized queries

**Security Improvements:**
- Removed custom password storage (Auth0 handles authentication)
- Fixed circular dependency between answer_attempts and feedback_logs
- Added email verification tracking
- CUID instead of UUID for better performance
- Proper foreign key constraints and cascading deletes

**Prisma Schema:**
```prisma
// Enums
enum UserRole {
  STUDENT
  TEACHER
  ADMIN
}

enum MemberRole {
  STUDENT
  TEACHER
}

enum Difficulty {
  EASY
  MEDIUM
  HARD
  VERY_HARD
}

// Core Models
model User {
  id            String   @id @default(cuid())
  auth0Sub      String?  @unique // Auth0 user ID
  email         String   @unique
  name          String
  role          UserRole @default(STUDENT)
  emailVerified Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  
  // Relations
  answerAttempts      AnswerAttempt[]
  classroomsAsTeacher Classroom[]
  classroomMembers    ClassroomMember[]
  progressMetrics     ProgressMetric[]
  eventLogs           EventLog[]
}

model Question {
  id         String     @id @default(cuid())
  categoryId String
  prompt     String
  answer     String
  difficulty Difficulty
  createdAt  DateTime   @default(now())
  
  // Relations
  category       Category        @relation(fields: [categoryId], references: [id])
  answerAttempts AnswerAttempt[]
}

model AnswerAttempt {
  id              String   @id @default(cuid())
  userId          String
  questionId      String
  submittedAnswer String
  isCorrect       Boolean
  attemptedAt     DateTime @default(now())
  
  // Relations
  user         User           @relation(fields: [userId], references: [id])
  question     Question       @relation(fields: [questionId], references: [id])
  feedbackLogs FeedbackLog[]  // One-to-many relationship
}

model FeedbackLog {
  id           String   @id @default(cuid())
  attemptId    String
  modelName    String
  feedbackText String
  createdAt    DateTime @default(now())
  
  // Relations
  attempt AnswerAttempt @relation(fields: [attemptId], references: [id])
}
```

**Key Security Features:**
- Auth0 integration eliminates password storage risks
- Proper foreign key constraints prevent data inconsistency
- Email verification tracking for account security
- Parameterized queries via Prisma prevent SQL injection
- Row-level security can be implemented for multi-tenant data
