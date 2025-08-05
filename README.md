# Rules
These examples should be used as guidance when configuring Sentry functionality within a project.

# Exception Catching

Use `Sentry.captureException(error)` to capture an exception and log the error in Sentry.
Use this in try catch blocks or areas where exceptions are expected

# Tracing Examples

Spans should be created for meaningful actions within an applications like button clicks, API calls, and function calls
Use the `Sentry.startSpan` function to create a span
Child spans can exist within a parent span

## Custom Span instrumentation in component actions

The `name` and `op` properties should be meaninful for the activities in the call.
Attach attributes based on relevant information and metrics from the request

```javascript
function TestComponent() {
  const handleTestButtonClick = () => {
    // Create a transaction/span to measure performance
    Sentry.startSpan(
      {
        op: "ui.click",
        name: "Test Button Click",
      },
      (span) => {
        const value = "some config";
        const metric = "some metric";

        // Metrics can be added to the span
        span.setAttribute("config", value);
        span.setAttribute("metric", metric);

        doSomething();
      },
    );
  };

  return (
    <button type="button" onClick={handleTestButtonClick}>
      Test Sentry
    </button>
  );
}
```

## Custom span instrumentation in API calls

The `name` and `op` properties should be meaninful for the activities in the call.
Attach attributes based on relevant information and metrics from the request

```javascript
async function fetchUserData(userId) {
  return Sentry.startSpan(
    {
      op: "http.client",
      name: `GET /api/users/${userId}`,
    },
    async () => {
      const response = await fetch(`/api/users/${userId}`);
      const data = await response.json();
      return data;
    },
  );
}
```

# Logs

Where logs are used, ensure Sentry is imported using `import * as Sentry from "@sentry/nextjs"`
Enable logging in Sentry using `Sentry.init({ _experiments: { enableLogs: true } })`
Reference the logger using `const { logger } = Sentry`
Sentry offers a consoleLoggingIntegration that can be used to log specific console error types automatically without instrumenting the individual logger calls

## Configuration

In NextJS the client side Sentry initialization is in `instrumentation-client.ts`, the server initialization is in `sentry.edge.config.ts` and the edge initialization is in `sentry.server.config.ts`
Initialization does not need to be repeated in other files, it only needs to happen the files mentioned above. You should use `import * as Sentry from "@sentry/nextjs"` to reference Sentry functionality

### Baseline

```javascript
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://ea272d720a95fb91d9881514bccd3cf1@o4509742686339072.ingest.us.sentry.io/4509742688305152",

  _experiments: {
    enableLogs: true,
  },
});
```

### Logger Integration

```javascript
Sentry.init({
  dsn: "https://ea272d720a95fb91d9881514bccd3cf1@o4509742686339072.ingest.us.sentry.io/4509742688305152",
  integrations: [
    // send console.log, console.error, and console.warn calls as logs to Sentry
    Sentry.consoleLoggingIntegration({ levels: ["log", "error", "warn"] }),
  ],
});
```

## Logger Examples

`logger.fmt` is a template literal function that should be used to bring variables into the structured logs.

```javascript
logger.trace("Starting database connection", { database: "users" });
logger.debug(logger.fmt`Cache miss for user: ${userId}`);
logger.info("Updated profile", { profileId: 345 });
logger.warn("Rate limit reached for endpoint", {
  endpoint: "/api/results/",
  isEnterprise: false,
});
logger.error("Failed to process payment", {
  orderId: "order_123",
  amount: 99.99,
});
logger.fatal("Database connection pool exhausted", {
  database: "users",
  activeConnections: 100,
});
```

# sciencebowl

		
Project Overview: Science Bowl Prep Platform

A comprehensive, production-ready online platform for Science Bowl preparation featuring advanced analytics, team collaboration, and assignment management. Built with modern web technologies and designed for high school to early-college level competition preparation.

## ✅ Completed Features

### 1. Fully Functional Landing Page ✅ PRODUCTION-READY
- **Interactive CTAs**: All buttons now have proper navigation and functionality
- **Practice Integration**: Direct navigation to practice modes from landing page
- **Demo Access**: "View Demo" button redirects to adaptive practice for demonstrations
- **Contact Form**: Email integration for user inquiries and support requests
- **Professional Design**: Clean, modern interface with responsive mobile design

### 2. Enhanced Practice System ✅ PRODUCTION-READY
- **Real-time Statistics**: Practice page now displays actual user accuracy and questions answered per category
- **Category-Specific Analytics**: Individual performance tracking for each Science Bowl topic
- **Adaptive Mode Integration**: Seamless transition from configuration to adaptive practice
- **Progress Visualization**: Live updates showing personal performance metrics
- **Smart Redirects**: Intelligent routing based on practice mode selection

### 3. Complete Analytics Dashboard ✅ PRODUCTION-READY
- **Real-time Session Tracking**: Live session monitoring with accurate time measurement and race condition prevention
- **GitHub-style Activity Heatmap**: Visual representation of daily practice activity with improved layout and time range support
- **Category Performance Analytics**: Detailed accuracy tracking across all Science Bowl categories with filtered data
- **Time Range Filtering**: Dynamic filtering with inclusive date ranges (Today, 7d, 30d, 90d, 1y) that properly include current day
- **Responsive Activity Visualization**: Fixed GitHub-style boxes with proper month alignment and no horizontal scrolling
- **Enhanced Recent Activity**: Compact time formatting and optimized card layouts for mobile
- **Professional Dashboard**: Comprehensive analytics dashboard with responsive design and mobile optimization
- **Data Management**: Safe clearing of analytics data with confirmation dialogs
- **Production API Integration**: Real analytics data with comprehensive database indexing for performance

### 4. Complete Teams & Assignment System ✅ PRODUCTION-READY
- **Classroom-Focused Team Management**: Streamlined team creation restricted to classroom-style teams for educational focus
- **Teacher/Student Roles**: Comprehensive permission system with OWNER, TEACHER, ADMIN, and STUDENT roles
- **Enhanced Assignment Creation**: Functional assignment options including sub-category support and real question selection
- **Assignment Editing**: Full editing capabilities for assignments with proper validation and permissions
- **Assignment Management**: Complete CRUD operations with teacher permissions and safety validations
- **Team Announcements**: Full announcement system with posting, viewing, and teacher-only creation permissions
- **Consistent Question Assignment**: All students receive identical questions for fair assessment
- **Assignment Grading**: Automatic scoring with detailed performance feedback
- **Invitation System**: Email-based team invitations with role assignment capabilities
- **Team Analytics**: Production-grade analytics system with caching, real-time data, and comprehensive dashboards
- **Professional UI**: Clean interface with functional buttons, loading states, and optimized user experience

### 5. Sleek, User-Friendly UI ✅ PRODUCTION-READY
- **Modern Design System**: Clean, professional interface using Tailwind CSS and Shadcn/UI components
- **Responsive Design**: Mobile-first approach ensuring optimal experience across all devices
- **Intuitive Navigation**: Clear information hierarchy and easy-to-use interface elements
- **Professional Branding**: Consistent blue color scheme suitable for educational platforms
- **Functional UI Elements**: All buttons, forms, and interactive elements now fully operational
- **Real-time Updates**: Dynamic content updates showing actual user progress and statistics

### 6. Advanced Practice System ✅ PRODUCTION-READY
- **Multiple Practice Modes**: Flashcard, timed, and adaptive practice sessions
- **Question Configuration**: Customizable difficulty levels, question types, and session parameters
- **Progress Tracking**: Real-time session progress with accurate time measurement
- **Session Management**: Professional session lifecycle with resume functionality and browser warnings
- **Smart Mode Selection**: Automatic redirection to appropriate practice modes based on user selection
- **Enhanced Configuration**: Complete practice setup with all options functional and validated

## 🔄 In Development

### 1. Adaptive Practice System (Phase 1) 🚀 ACTIVE DEVELOPMENT
- **Python/FastAPI Microservice**: Advanced analytics and IRT algorithms for personalized learning
- **Multi-Dimensional Ability Modeling**: Statistical modeling across Science Bowl categories
- **Dynamic Question Selection**: Optimal challenge targeting 70-80% success rate
- **Comprehensive Data Collection**: Behavioral pattern analysis for future ML integration
- **Points & Leaderboard System**: Gamification elements to drive engagement

### 2. Answer Feedback System
- **LLM Integration Framework**: Architecture prepared for dynamic, context-aware feedback
- **Feedback Database Schema**: Models ready for storing AI-generated explanations
- **UI Components**: Feedback display components implemented and ready for integration

### 3. Analytics System Enhancements 🔄 IN PROGRESS
- **Performance Optimization**: Database indexing improvements for efficient date-range filtering
- **Enhanced Time Range Support**: Comprehensive time filtering across all analytics components
- **Mobile Responsiveness**: Optimized layouts for GitHub-style activity visualization
- **Real-time Data Integration**: Migration from dummy data to live analytics with proper caching

## 📋 Planned Features

### 1. Advanced AI Features (Phase 2-3)
- **Machine Learning Augmentation**: Neural networks for question difficulty estimation
- **Deep Knowledge Tracing**: Concept dependency modeling and skill transfer
- **Predictive Analytics**: Performance forecasting and at-risk student identification

### 2. Enhanced Team Features ✅ COMPLETED
- **✅ Team Analytics**: Production-ready analytics system with enterprise-grade caching and comprehensive dashboards
- **✅ Assignment Management**: Complete assignment creation, editing, and sub-category support
- **✅ Announcement System**: Full announcement posting and management for classroom communication
- **Leaderboards**: Competitive elements to motivate student engagement (Phase 2)
- **Advanced Assignment Types**: Timed tests, collaborative assignments, and group challenges (Phase 2) 
				
			
			 			 			 		
Frontend:
Framework: Next.js (React)
Language: TypeScript
Styling: Tailwind CSS
UI Components: Shadcn/UI
Hosting: Vercel
CDN: Cloudflare CDN

## System Architecture

### Frontend
- **Framework**: Next.js 15 (React 19)
- **Language**: TypeScript
- **Styling**: Tailwind CSS with Shadcn/UI components
- **Hosting**: Vercel
- **CDN**: Cloudflare

### Backend (Node.js)
- **Runtime**: Node.js (LTS)
- **Framework**: Next.js API Routes
- **Language**: TypeScript
- **ORM**: Prisma
- **Authentication**: Auth0
- **Database**: PostgreSQL
- **Hosting**: Vercel

**Responsibilities:**
- User authentication and session management
- Question delivery and standard practice modes
- Team and assignment management
- Database operations and basic analytics
- API gateway for adaptive service requests

### Adaptive Practice Service (Python/FastAPI)
- **Runtime**: Python 3.11+
- **Framework**: FastAPI
- **Libraries**: NumPy, SciPy, Pandas, Statsmodels, Scikit-learn
- **Database**: SQLAlchemy (shared PostgreSQL)
- **Caching**: Redis for user states and question metadata
- **Hosting**: Docker container (containerized deployment)

**Responsibilities:**
- Item Response Theory (IRT) algorithm implementation
- Multi-dimensional ability modeling and tracking
- Adaptive question selection and difficulty calibration
- Advanced analytics and performance prediction
- Machine learning pipeline (Phase 2-3)

### Shared Components
- **Database**: PostgreSQL (shared between services)
- **Authentication**: Auth0 JWT validation
- **Monitoring**: Comprehensive logging and performance metrics
- **Security**: CORS, rate limiting, and data validation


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

## Development Commands

### Frontend Development
```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm run start

# Run linting
npm run lint
```

### Database Management
```bash
# Generate Prisma client after schema changes
npm run db:generate

# Create and apply new migration
npm run db:migrate

# Push schema changes to database (development only)
npm run db:push

# Open Prisma Studio database browser
npm run db:studio

# Reset database (WARNING: destroys all data)
npx prisma migrate reset

# Deploy migrations to production
npx prisma migrate deploy

# View migration status
npx prisma migrate status
```

### Data Import & Seeding
```bash
# Import Science Bowl questions from dataset
npm run questions:import-tossups-simple

# Seed database with initial categories
npx prisma db seed

# Import specific question types
npm run questions:import-tossups
npm run questions:import-bonuses

# Run verification scripts
npx tsx scripts/verify-import.ts
```

### Testing & Quality
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run type checking
npm run typecheck

# Format code
npm run format

# Run full quality check (lint + typecheck + build)
npm run check
```

### Docker Development
```bash
# Start database with Docker Compose
docker-compose up -d db

# Stop all containers
docker-compose down

# View logs
docker-compose logs -f

# Rebuild containers
docker-compose up --build
```

### Deployment
```bash
# Deploy to Vercel
vercel --prod

# Check deployment status
vercel ls

# View deployment logs
vercel logs
```

### Environment Setup
```bash
# Copy environment template
cp .env.example .env.local

# Install dependencies
npm install

# Set up git hooks
npx husky install

# Initialize database
npm run db:migrate
npm run db:seed
```

### Useful Development URLs
- **Local Development**: http://localhost:3000
- **Prisma Studio**: http://localhost:5555 (after running `npm run db:studio`)
- **API Routes**: http://localhost:3000/api/*
- **Database Connection**: Check `.env.local` for `DATABASE_URL`

### Production Checklist
1. Run `npm run build` - ensure production build succeeds
2. Run `npm run lint` - fix any linting issues
3. Run `npm run typecheck` - resolve TypeScript errors
4. Test database migrations on staging environment
5. Verify environment variables are set correctly
6. Run `npm run db:migrate` in production
7. Deploy frontend to Vercel
8. Verify Auth0 configuration and callbacks

## API Endpoints Documentation

### Teams Management APIs

#### Team Operations
- `GET /api/teams` - List user's teams with member counts and roles
- `POST /api/teams` - Create new team (authenticated users, classroom-focused)
- `GET /api/teams/[teamId]` - Get team details with members and assignments
- `PUT /api/teams/[teamId]` - Update team information (teachers only)
- `DELETE /api/teams/[teamId]` - Delete team (creators only)

#### Team Announcements
- `GET /api/teams/[teamId]/announcements` - List team announcements (all members)
- `POST /api/teams/[teamId]/announcements` - Create announcement (teachers only)

#### Team Membership
- `POST /api/teams/[teamId]/members` - Add member to team (teachers only)
- `DELETE /api/teams/[teamId]/members/[userId]` - Remove member (teachers only)
- `PUT /api/teams/[teamId]/members/[userId]` - Update member role (teachers only)

#### Team Invitations
- `POST /api/teams/[teamId]/invitations` - Send team invitation (teachers only)
- `GET /api/teams/[teamId]/invitations` - List pending invitations
- `POST /api/teams/invitations/[invitationId]/accept` - Accept invitation
- `POST /api/teams/invitations/[invitationId]/decline` - Decline invitation
- `DELETE /api/teams/[teamId]/invitations/[invitationId]` - Cancel invitation

### Assignment Management APIs

#### Assignment Operations
- `GET /api/teams/[teamId]/assignments` - List team assignments
- `POST /api/teams/[teamId]/assignments` - Create assignment (teachers only)
- `GET /api/assignments/[assignmentId]` - Get assignment details
- `PUT /api/assignments/[assignmentId]` - Update assignment (teachers only)
- `DELETE /api/assignments/[assignmentId]` - Delete assignment (teachers only, with validation)

**Enhanced Features:**
- Role-based permissions (OWNER, TEACHER, ADMIN can manage assignments)
- Validation to prevent deletion of assignments with existing submissions
- Standardized error responses and proper HTTP status codes
- Transaction-based operations for data consistency

#### Assignment Execution
- `POST /api/assignments/[assignmentId]/start` - Start assignment session (students)
- `POST /api/assignments/[assignmentId]/submit` - Submit assignment answers
- `GET /api/assignments/[assignmentId]/results` - Get assignment results

#### Assignment Analytics
- `GET /api/assignments/[assignmentId]/analytics` - Assignment performance analytics (teachers)
- `GET /api/teams/[teamId]/analytics` - Comprehensive team analytics with caching
- `GET /api/teams/[teamId]/analytics/members` - Member performance data
- `GET /api/teams/[teamId]/analytics/categories` - Category performance breakdown
- `GET /api/teams/[teamId]/analytics/assignments` - Assignment analytics
- `GET /api/teams/[teamId]/analytics/activity` - Real-time activity feed

### Practice Session APIs

#### Session Management
- `POST /api/practice/session/start` - Initialize new practice session
- `GET /api/practice/session/start` - Get active session details
- `POST /api/practice/session/attempt` - Record answer attempt
- `POST /api/practice/session/complete` - Complete session with analytics
- `POST /api/practice/session/abandon` - Abandon active session
- `POST /api/practice/session/update-time` - Update session time tracking

### Analytics APIs

#### User Analytics
- `GET /api/analytics/user/stats` - User performance statistics
- `GET /api/analytics/user/heatmap` - GitHub-style activity heatmap
- `GET /api/analytics/user/time-spent` - Time tracking analytics
- `GET /api/analytics/user/category-performance` - Category-wise performance
- `GET /api/analytics/user/strengths-weaknesses` - Performance analysis
- `GET /api/analytics/user/recent-activity` - Recent session activity

#### User Management
- `POST /api/user/clear-stats` - Clear all user analytics data
- `GET /api/user/clear-stats` - Get stats summary before clearing
- `POST /api/user/sync` - Sync user data with Auth0

### Authentication & Security

All API endpoints require authentication via Auth0 JWT tokens. Role-based access control is implemented:

- **Students**: Can join teams, start assignments, view their own analytics
- **Teachers**: Can create teams, manage assignments, view team analytics
- **Admins**: Full system access (future implementation)

### Request/Response Examples

#### Create Team
```typescript
POST /api/teams
{
  "name": "Science Bowl Team 2024",
  "description": "High school science bowl preparation team"
}

Response:
{
  "success": true,
  "team": {
    "id": "clx...",
    "name": "Science Bowl Team 2024",
    "description": "High school science bowl preparation team",
    "createdAt": "2024-07-19T...",
    "memberCount": 1,
    "userRole": "TEACHER"
  }
}
```

#### Create Assignment
```typescript
POST /api/teams/[teamId]/assignments
{
  "title": "Physics Practice Set 1",
  "description": "Mechanics and thermodynamics questions",
  "questionSelectionMode": "AUTO",
  "selectedCategories": ["clx-physics-mechanics", "clx-physics-thermo"],
  "settings": {
    "questionCount": 25,
    "timeLimit": 1800,
    "allowMultipleAttempts": false,
    "randomizeQuestions": true,
    "showExplanations": true
  },
  "assignToAllMembers": true,
  "dueDate": "2024-07-25T23:59:59Z"
}

Response:
{
  "success": true,
  "assignment": {
    "id": "clx...",
    "title": "Physics Practice Set 1",
    "questionCount": 25,
    "assignedMemberCount": 12,
    "status": "PUBLISHED"
  }
}
```

#### Start Assignment
```typescript
POST /api/assignments/[assignmentId]/start

Response:
{
  "success": true,
  "session": {
    "sessionId": "clx...",
    "questions": [
      {
        "id": "clx...",
        "prompt": "What is Newton's second law?",
        "orderIndex": 1,
        "pointValue": 10
      }
    ],
    "totalQuestions": 25,
    "timeLimit": 1800
  }
}
```

## Production-Ready Analytics Strategy

### Analytics Architecture Overview

The analytics system has been designed with a comprehensive dashboard displaying GitHub-style heatmaps, time-spent analysis, category performance charts, and strengths/weaknesses tracking. Currently running on dummy data, this section outlines the strategy for implementing production-ready analytics tracking.

### Current Analytics Implementation Status

✅ **Completed Components:**
- GitHub-style practice heatmap with yearly activity visualization
- Time spent analytics with efficiency tracking
- Category performance charts with sortable metrics
- Strengths/weaknesses analysis with practice integration
- Overview statistics dashboard with key performance indicators
- Recent activity tracking with session details
- Mobile-responsive design across all components
- **Real-time session tracking and persistence** ✅
- **Complete API endpoints for analytics data collection** ✅
- **Enhanced database schema for analytics** ✅
- **Professional session management system** ✅
- **Accurate time tracking and measurement** ✅
- **User data management and clearing functionality** ✅

🔄 **In Progress:**
- Redis caching layer for performance optimization
- Background job processing for heavy analytics calculations
- Advanced metrics computation (predictive modeling)
- WebSocket integration for real-time updates

📋 **Planned for Phase 2:**
- Machine learning integration for personalized recommendations
- Advanced data visualization and reporting tools
- Classroom-level analytics and teacher dashboards

### Production Analytics Strategy

#### 1. **Data Collection Architecture**

**Session Tracking Flow:**
```
Practice Start → Create Session Record → Track Attempts → Calculate Metrics → Update Cache
```

**Required API Endpoints:**
- `POST /api/practice/session/start` - Initialize practice session
- `POST /api/practice/session/attempt` - Record individual answer attempts
- `POST /api/practice/session/complete` - Finalize session with aggregate metrics
- `GET /api/analytics/user/{userId}/stats` - Fetch real-time user statistics
- `GET /api/analytics/leaderboard` - Competitive analytics for classrooms

#### 2. **Database Schema Enhancements**

**New Models Required:**
```prisma
model PracticeSession {
  id              String   @id @default(cuid())
  userId          String
  categoryId      String
  sessionType     SessionType // FLASHCARD, TIMED, ADAPTIVE
  startedAt       DateTime @default(now())
  completedAt     DateTime?
  questionsCount  Int
  correctAnswers  Int
  timeSpent       Int      // in seconds
  
  // Relations
  user            User           @relation(fields: [userId], references: [id])
  category        Category       @relation(fields: [categoryId], references: [id])
  answerAttempts  AnswerAttempt[]
  
  @@index([userId, startedAt])
  @@index([categoryId, startedAt])
}

model AnswerAttempt {
  id              String   @id @default(cuid())
  sessionId       String
  userId          String
  questionId      String
  submittedAnswer String
  isCorrect       Boolean
  responseTime    Int      // in milliseconds
  attemptedAt     DateTime @default(now())
  
  // Enhanced relations
  session         PracticeSession @relation(fields: [sessionId], references: [id])
  user            User           @relation(fields: [userId], references: [id])
  question        Question       @relation(fields: [questionId], references: [id])
  
  @@index([userId, attemptedAt])
  @@index([questionId, isCorrect])
}

model UserAnalytics {
  id                    String   @id @default(cuid())
  userId                String   @unique
  totalQuestions        Int      @default(0)
  totalCorrect          Int      @default(0)
  totalTimeSpent        Int      @default(0) // in seconds
  currentStreak         Int      @default(0)
  longestStreak         Int      @default(0)
  lastPracticeDate      DateTime?
  averageResponseTime   Float?
  lastUpdated           DateTime @updatedAt
  
  // Relations
  user                  User     @relation(fields: [userId], references: [id])
  
  @@index([userId])
}
```

#### 3. **Caching Strategy**

**Multi-Layer Caching:**
- **Redis Cache**: User statistics, leaderboards, category performance (5-minute TTL)
- **Application Cache**: React Query for client-side caching (stale-while-revalidate)
- **Database Cache**: Materialized views for complex analytics queries

**Cache Invalidation:**
- Session completion → Clear user stats cache
- New question attempts → Update real-time metrics
- Daily aggregation → Refresh historical data

#### 4. **Performance Optimization**

**Database Optimizations:**
- Composite indexes on `(userId, attemptedAt)` for time-series queries
- Partitioning large tables by date for historical data
- Read replicas for analytics queries to reduce main database load

**Query Patterns:**
- Batch insert answer attempts during practice sessions
- Cursor-based pagination for large result sets
- Aggregation pipelines for complex analytics calculations

**Real-time Updates:**
- WebSocket connections for live session tracking
- Background job processing for heavy analytics calculations
- Incremental updates instead of full recalculation

#### 5. **Analytics Metrics Implementation**

**Core Metrics to Track:**
- **Accuracy & Coverage**: Category-specific accuracy, difficulty-level performance
- **Speed & Fluency**: Average response time, time-to-correct vs time-to-incorrect
- **Learning Progress**: Rolling accuracy trends, improvement rates over time
- **Mastery & Retention**: Spaced-repetition retention rates, concept mastery scores
- **Error Analysis**: Error-type breakdown, frequently mistaken concepts
- **Engagement**: Session length correlation with accuracy, optimal study patterns
- **Comparative**: Percentile rankings, performance benchmarks

**Advanced Analytics:**
- **Predictive Modeling**: Identify at-risk students, recommend study schedules
- **Adaptive Learning**: Adjust difficulty based on performance patterns
- **Streak Tracking**: Gamification elements for sustained engagement
- **Heat Maps**: Visual representation of knowledge gaps and strengths

#### 6. **Data Privacy & Security**

**Privacy Measures:**
- User data isolation with proper access controls
- Anonymized aggregate statistics for research purposes
- GDPR-compliant data retention policies
- Secure API endpoints with rate limiting

**Security Implementation:**
- Row-level security for multi-tenant data access
- Encrypted data transmission and storage
- Audit logging for sensitive operations
- Regular security assessments and updates

#### 7. **Scalability Considerations**

**Horizontal Scaling:**
- Microservices architecture for analytics processing
- Event-driven architecture for real-time updates
- Load balancing for high-traffic scenarios
- Auto-scaling based on usage patterns

**Data Volume Management:**
- Time-series data partitioning for historical analytics
- Data archiving strategies for long-term storage
- Efficient aggregation methods for large datasets
- Cost-effective storage solutions for historical data

#### 8. **Implementation Timeline**

**Phase 1 (Immediate) - ✅ COMPLETED**
- ✅ Create PracticeSession and enhanced AnswerAttempt models
- ✅ Implement session tracking API endpoints
- ✅ Replace dummy data with real database queries
- ✅ Add UserAnalytics and CategoryAnalytics models
- ✅ Implement real-time session tracking with accurate time measurement
- ✅ Create comprehensive API endpoints for analytics data collection
- ✅ Add session management features (start, track, complete, abandon, resume)
- ✅ Implement professional error handling and user feedback systems
- ✅ Add clear all stats functionality for debugging and testing
- ✅ Enhanced analytics dashboard with proper time range filtering
- ✅ Fixed GitHub-style activity heatmap layout and responsiveness
- ✅ Comprehensive database indexing for performance optimization
- ✅ Complete teams system with announcements and assignment editing

**Phase 2 (Short-term) - 🔄 IN PROGRESS**
- ✅ Enhanced analytics time range filtering with inclusive date calculations
- ✅ Improved GitHub-style activity visualization with proper layout
- ✅ Database performance optimization with comprehensive indexing
- ✅ Complete teams functionality with announcements and assignment editing
- 🔄 Add Redis caching layer for performance optimization
- 🔄 Implement background job processing for analytics calculations
- 🔄 Create advanced metrics calculation (streaks, trends, mastery scores)
- 🔄 Add real-time WebSocket updates for live session tracking
- 🔄 Implement data archiving and cleanup strategies
- 🔄 Add comprehensive logging and monitoring

**Phase 3 (Medium-term) - 📋 PLANNED**
- 📋 Advanced analytics features (predictive modeling, adaptive learning)
- 📋 Classroom-level analytics and teacher dashboards
- 📋 Performance optimization and scaling improvements
- 📋 Machine learning integration for personalized question recommendations
- 📋 Advanced data visualization and reporting tools
- 📋 Competitive leaderboards and achievement systems
- 📋 Export functionality for analytics data

**Phase 4 (Long-term) - 🎯 ROADMAP**
- 🎯 Full machine learning integration for personalized learning paths
- 🎯 Advanced predictive analytics for performance forecasting
- 🎯 Integration with external analytics platforms (Google Analytics, Mixpanel)
- 🎯 AI-powered content recommendations and adaptive difficulty
- 🎯 Advanced reporting and business intelligence tools
- 🎯 Multi-tenant architecture for enterprise deployment
- 🎯 Advanced security and compliance features (FERPA, GDPR)

#### **Current Production Status**

**✅ Production-Ready Components:**
- **Session Management**: Complete session lifecycle with accurate time tracking
- **Analytics APIs**: Production-ready endpoints with proper error handling
- **Database Schema**: Comprehensive models for all analytics data
- **Real-time Tracking**: Live session updates with 30-second server sync
- **Professional UX**: Loading states, error recovery, and clear feedback
- **Data Management**: Safe clearing of analytics data with confirmation
- **Resume Functionality**: Ability to resume abandoned sessions
- **Idempotent Operations**: All APIs handle duplicate requests gracefully

**⚠️ Performance Considerations:**
- Session tracking updates server every 30 seconds (configurable)
- Database queries optimized with comprehensive indexing for date-range filtering
- Enhanced time range calculations with inclusive date handling
- Analytics components use filtered data for accurate statistics
- Team analytics leverage enterprise-grade caching for optimal performance
- Efficient data structures for real-time calculations

**🔐 Security & Privacy:**
- All analytics data isolated per user with proper access controls
- Secure API endpoints with authentication and authorization
- Safe data deletion with transaction-based operations
- Comprehensive audit trail for all analytics operations

This implementation provides a robust, scalable, and production-ready analytics system that can handle real-world usage while providing meaningful insights for both students and educators.

## Phase 1 Implementation Details

### **Core Analytics System ✅ COMPLETED**

#### **Database Schema Enhancements**

**New Models Added:**
```prisma
model PracticeSession {
  id              String        @id @default(cuid())
  userId          String        @map("user_id")
  categoryId      String        @map("category_id")
  sessionType     SessionType   @map("session_type")
  status          SessionStatus @default(ACTIVE)
  startedAt       DateTime      @default(now()) @map("started_at")
  completedAt     DateTime?     @map("completed_at")
  questionsCount  Int           @default(0) @map("questions_count")
  correctAnswers  Int           @default(0) @map("correct_answers")
  timeSpent       Int           @default(0) @map("time_spent")
  configuration   Json
  createdAt       DateTime      @default(now()) @map("created_at")
  updatedAt       DateTime      @updatedAt @map("updated_at")
  
  user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  category        Category        @relation(fields: [categoryId], references: [id], onDelete: Cascade)
  answerAttempts  AnswerAttempt[]
  
  @@index([userId, startedAt])
  @@index([categoryId, startedAt])
  @@index([status, startedAt])
  @@map("practice_sessions")
}

model UserAnalytics {
  id                    String   @id @default(cuid())
  userId                String   @unique @map("user_id")
  totalQuestions        Int      @default(0) @map("total_questions")
  totalCorrect          Int      @default(0) @map("total_correct")
  totalTimeSpent        Int      @default(0) @map("total_time_spent")
  totalSessions         Int      @default(0) @map("total_sessions")
  currentStreak         Int      @default(0) @map("current_streak")
  longestStreak         Int      @default(0) @map("longest_streak")
  lastPracticeDate      DateTime? @map("last_practice_date")
  averageResponseTime   Float?   @map("average_response_time")
  averageAccuracy       Float?   @map("average_accuracy")
  averageSessionLength  Float?   @map("average_session_length")
  createdAt             DateTime @default(now()) @map("created_at")
  updatedAt             DateTime @updatedAt @map("updated_at")
  
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@index([userId])
  @@map("user_analytics")
}

model CategoryAnalytics {
  id                    String   @id @default(cuid())
  userId                String   @map("user_id")
  categoryId            String   @map("category_id")
  questionsAnswered     Int      @default(0) @map("questions_answered")
  correctAnswers        Int      @default(0) @map("correct_answers")
  timeSpent             Int      @default(0) @map("time_spent")
  averageResponseTime   Float?   @map("average_response_time")
  accuracy              Float?   @map("accuracy")
  lastPracticed         DateTime? @map("last_practiced")
  createdAt             DateTime @default(now()) @map("created_at")
  updatedAt             DateTime @updatedAt @map("updated_at")
  
  user     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  category Category @relation(fields: [categoryId], references: [id], onDelete: Cascade)
  
  @@unique([userId, categoryId])
  @@index([userId, categoryId])
  @@map("category_analytics")
}
```

#### **API Endpoints Implemented**

**Session Management:**
- `POST /api/practice/session/start` - Initialize new practice session
- `POST /api/practice/session/attempt` - Record individual answer attempts
- `POST /api/practice/session/complete` - Finalize session with statistics
- `POST /api/practice/session/abandon` - Abandon active sessions
- `POST /api/practice/session/update-time` - Real-time time tracking
- `GET /api/practice/session/start` - Retrieve active session details
- `GET /api/practice/session/attempt` - Get session attempt history
- `GET /api/practice/session/complete` - Session completion history

**Analytics Data:**
- `GET /api/analytics/user/stats` - User performance statistics
- `GET /api/analytics/user/heatmap` - GitHub-style activity heatmap
- `GET /api/analytics/user/time-spent` - Time tracking analytics
- `GET /api/analytics/user/category-performance` - Category-wise performance
- `GET /api/analytics/user/strengths-weaknesses` - Performance analysis
- `GET /api/analytics/user/recent-activity` - Recent session activity

**User Management:**
- `POST /api/user/clear-stats` - Clear all user analytics data
- `GET /api/user/clear-stats` - Get stats summary before clearing
- `POST /api/user/sync` - Sync user data with Auth0

#### **Professional Features Implemented**

**Session Management:**
- **Resume Functionality**: Users can resume abandoned sessions instead of losing progress
- **Automatic Cleanup**: Sessions older than 2 hours are automatically marked as abandoned
- **Idempotent Operations**: All APIs handle duplicate requests gracefully
- **Real-time Tracking**: Session time updated every 30 seconds for accuracy
- **Professional UI**: Loading states, error recovery, and clear user feedback

**Analytics Processing:**
- **Accurate Time Tracking**: Precise session duration measurement
- **Streak Calculation**: Dynamic streak tracking based on practice consistency
- **Performance Metrics**: Category-wise accuracy, response times, and improvement trends
- **Data Integrity**: Transaction-based operations ensure data consistency

**Error Handling & UX:**
- **Submission Feedback**: Clear success/error messages for user actions
- **Graceful Degradation**: Fallback to dummy data when real data unavailable
- **Professional Confirmations**: Two-step confirmation for destructive operations
- **Loading States**: Prevent double-clicks and provide clear feedback

**Security & Privacy:**
- **Data Isolation**: User analytics data properly isolated with access controls
- **Safe Data Clearing**: Transaction-based deletion with confirmation
- **Audit Trail**: Comprehensive logging for all analytics operations
- **Authentication**: All endpoints protected with proper auth validation

#### **Technical Architecture**

**Database Optimizations:**
- Composite indexes for efficient time-series queries
- Proper foreign key constraints with cascade deletes
- JSON configuration storage for flexible session parameters
- Optimized query patterns for analytics calculations

**Real-time Features:**
- 30-second periodic time updates to maintain accuracy
- Immediate session state updates on user actions
- Efficient data structures for real-time calculations
- Background processing for heavy analytics operations

**Production Readiness:**
- TypeScript type safety throughout the system
- Comprehensive error handling with proper HTTP status codes
- Scalable architecture designed for high-traffic scenarios
- Professional logging and monitoring capabilities

**Performance Considerations:**
- Efficient database queries with proper indexing
- Graceful fallback mechanisms for system resilience
- Optimized data structures for real-time operations
- Minimal client-server communication overhead

### **Next Steps (Phase 2)**

**Immediate Priorities:**
1. **Redis Caching Layer** - Implement caching for frequently accessed analytics data
2. **Background Job Processing** - Move heavy calculations to background workers
3. **Advanced Metrics** - Implement predictive modeling and trend analysis
4. **WebSocket Integration** - Real-time updates for live session tracking
5. **Performance Monitoring** - Add comprehensive monitoring and alerting

**Technical Debt & Improvements:**
- Migrate to more efficient analytics calculation algorithms
- Add comprehensive test coverage for all analytics endpoints
- Implement data archiving strategies for long-term storage
- Add advanced security features (rate limiting, request validation)
- Optimize database queries for better performance at scale

## Recent Updates & Features

### Analytics System Improvements ✅ COMPLETED
- **Enhanced Time Range Filtering**: Fixed date filtering to be inclusive of current day (7d includes today + 6 previous days)
- **Improved Activity Heatmap**: Fixed GitHub-style boxes layout with proper month alignment and eliminated horizontal scrolling
- **Responsive Design Fixes**: Optimized recent activity cards with compact time formatting and mobile-friendly layouts
- **Database Performance**: Added comprehensive indexing for efficient date-range queries
- **Real-time Data Integration**: Stats now update dynamically based on selected time ranges
- **Professional UX**: Removed non-functional buttons and improved loading states

### Teams System Enhancements ✅ COMPLETED
- **Classroom-Focused Experience**: Restricted team creation to classroom-style teams for educational clarity
- **Functional Assignment Creation**: Made all assignment options real with proper category and sub-category support
- **Assignment Editing**: Full editing capabilities with proper validation and teacher permissions
- **Announcement System**: Complete announcement posting and viewing system with role-based permissions
- **Enterprise-Grade Analytics**: Production-ready team analytics with sophisticated caching and real-time data
- **Professional Interface**: All buttons now functional with proper loading states and error handling

### Code Quality & Production Readiness ✅ COMPLETED
- **Clean Codebase**: Removed excessive console.log statements and debug code
- **Standardized Error Handling**: Implemented consistent API error responses and validation
- **Production Security**: Removed debug endpoints and test routes from production build
- **Professional Standards**: Fixed TODOs and cleaned up incomplete features
- **Type Safety**: Full TypeScript implementation with proper error handling

### Teams & Assignment System ✅ COMPLETED
- **Teams Management**: Production-ready teams system where users can create and join multiple teams
- **Role-Based Access Control**: Teacher and student roles with appropriate permissions
- **Invitation System**: Email-based team invitations with role assignment
- **Assignment Creation**: Teachers can create assignments with manual question selection or auto-generation from categories
- **Student Assignment Interface**: Dedicated interface for students to start and complete assignments
- **Consistent Question Assignment**: All students receive identical questions for fairness
- **Assignment Grading**: Automatic scoring with detailed performance feedback
- **Assignment Tracking**: Complete assignment lifecycle management with status tracking

### Database Schema Enhancements
- **Enhanced Question Model**: Updated to support both text and image-based questions with separate fields for question images (`questionImageUrl`) and answer images (`answerImageUrl`)
- **Multiple Answer Support**: Added `QuestionAnswer` model to handle questions with multiple correct answers
- **Question Types**: Added `SHORT_ANSWER` type to support Science Bowl "SA" questions alongside existing `TOSSUP`, `BONUS`, and `MULTIPLE_CHOICE` types
- **Flexible Content**: Questions can now have optional text prompts (for image-only questions) and comprehensive metadata storage via JSON fields
- **Teams Schema**: Complete teams and membership models with role-based access
- **Assignment Schema**: Comprehensive assignment system with question relationships and scoring

### Session Management System ✅ PRODUCTION-READY
- **Race Condition Prevention**: Fixed session creation race conditions with recovery mechanisms
- **Browser Warning System**: JavaScript warnings when closing tab during active sessions
- **Accurate Time Tracking**: Fixed time tracking using database timestamps instead of client-side timing
- **Session Completion**: Properly handles session completion with status updates
- **Analytics Integration**: Real-time analytics updates with proper error handling
- **Resume Functionality**: Users can resume abandoned sessions seamlessly

### Import System
- **Science Bowl Dataset Integration**: Built comprehensive import system for Science Bowl questions with image support
- **Batch Processing**: Efficient category creation and question import with proper relationship handling
- **Data Validation**: Structured import process with error handling and data integrity checks

### Authentication & Security
- **Auth0 Integration**: Complete OAuth implementation with user synchronization
- **Protected Routes**: Middleware-based route protection for authenticated content
- **User Management**: Automatic user creation and sync with Auth0 profiles

### Frontend Features
- **Modern UI**: Responsive design with Tailwind CSS and Shadcn/UI components
- **Navigation**: Comprehensive topic navigation with hierarchical category browsing
- **Practice System**: Complete practice workflow with configuration, session management, and results
- **User Dashboard**: Performance tracking and progress visualization
- **Teams Interface**: Complete teams management with member roles and invitation system
- **Assignment Interface**: Teacher dashboard for assignment creation and student interface for completion

### Practice System Architecture
The practice system consists of three main components:

1. **Topic Selection** (`/practice`)
   - Browse topics dynamically loaded from database
   - View question counts per category
   - Select categories and subcategories for practice

2. **Practice Configuration** (`/practice/configure`)
   - Customize number of questions (1-100)
   - Select question types (Tossup, Bonus, Multiple Choice, Short Answer)
   - Choose difficulty levels (Easy, Medium, Hard, Very Hard)
   - Pick practice mode (Flashcard, Timed, Adaptive)
   - Configure additional options (randomization, explanations, time limits)

3. **Practice Session** (`/practice/session`)
   - Flashcard-style interface with show/hide answers
   - Self-evaluation system (correct/incorrect tracking)
   - Progress tracking and time monitoring
   - Navigation between questions

4. **Results & Analytics** (`/practice/results`)
   - Performance summary with accuracy calculations
   - Time tracking and speed analysis
   - Grade assessment and improvement recommendations
   - Options to retry or return to topic selection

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

**Complete Prisma Schema:**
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

enum QuestionType {
  TOSSUP
  BONUS
  MULTIPLE_CHOICE
  SHORT_ANSWER
}

enum SessionType {
  FLASHCARD
  TIMED
  ADAPTIVE
}

enum SessionStatus {
  ACTIVE
  COMPLETED
  ABANDONED
}

enum AssignmentStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

// Core Models
model User {
  id            String   @id @default(cuid())
  auth0Sub      String?  @unique @map("auth0_sub")
  email         String   @unique
  name          String
  role          UserRole @default(STUDENT)
  emailVerified Boolean  @default(false) @map("email_verified")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")
  
  // Relations
  answerAttempts       AnswerAttempt[]
  practiceSessions     PracticeSession[]
  userAnalytics        UserAnalytics?
  categoryAnalytics    CategoryAnalytics[]
  
  // Teams relations
  createdTeams         Team[] @relation("TeamCreator")
  teamMemberships      TeamMember[]
  sentInvitations      TeamInvitation[] @relation("InvitationSender")
  receivedInvitations  TeamInvitation[] @relation("InvitationReceiver")
  
  // Assignment relations
  assignedAssignments  AssignmentMember[]
  assignmentSubmissions AssignmentSubmission[]
  assignmentAnswers    AssignmentAnswer[]
  
  @@map("users")
}

model Question {
  id                   String       @id @default(cuid())
  categoryId           String       @map("category_id")
  questionType         QuestionType @map("question_type")
  prompt               String
  answer               String
  explanation          String?
  difficulty           Difficulty
  questionImageUrl     String?      @map("question_image_url")
  answerImageUrl       String?      @map("answer_image_url")
  metadata             Json?
  createdAt            DateTime     @default(now()) @map("created_at")
  updatedAt            DateTime     @updatedAt @map("updated_at")
  
  // Relations
  category             Category            @relation(fields: [categoryId], references: [id], onDelete: Cascade)
  answerAttempts       AnswerAttempt[]
  questionAnswers      QuestionAnswer[]
  bonusQuestionParts   BonusQuestionPart[]
  assignmentQuestions  AssignmentQuestion[] @relation("AssignmentQuestions")
  
  @@index([categoryId, questionType])
  @@index([difficulty, questionType])
  @@map("questions")
}

// Teams & Assignment Models
model Team {
  id          String   @id @default(cuid())
  name        String
  description String?
  createdById String   @map("created_by_id")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  
  // Relations
  createdBy   User             @relation("TeamCreator", fields: [createdById], references: [id], onDelete: Cascade)
  members     TeamMember[]
  invitations TeamInvitation[]
  assignments Assignment[]
  
  @@index([createdById])
  @@map("teams")
}

model TeamMember {
  id       String     @id @default(cuid())
  teamId   String     @map("team_id")
  userId   String     @map("user_id")
  role     MemberRole
  joinedAt DateTime   @default(now()) @map("joined_at")
  
  // Relations
  team Team @relation(fields: [teamId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@unique([teamId, userId])
  @@index([teamId, role])
  @@map("team_members")
}

model TeamInvitation {
  id          String     @id @default(cuid())
  teamId      String     @map("team_id")
  senderUserId String    @map("sender_user_id")
  receiverUserId String? @map("receiver_user_id")
  email       String
  role        MemberRole
  accepted    Boolean?
  expiresAt   DateTime   @map("expires_at")
  createdAt   DateTime   @default(now()) @map("created_at")
  
  // Relations
  team         Team  @relation(fields: [teamId], references: [id], onDelete: Cascade)
  senderUser   User  @relation("InvitationSender", fields: [senderUserId], references: [id], onDelete: Cascade)
  receiverUser User? @relation("InvitationReceiver", fields: [receiverUserId], references: [id], onDelete: Cascade)
  
  @@index([teamId])
  @@index([email])
  @@map("team_invitations")
}

model Assignment {
  id          String           @id @default(cuid())
  teamId      String           @map("team_id")
  title       String
  description String?
  status      AssignmentStatus @default(DRAFT)
  settings    Json
  dueDate     DateTime?        @map("due_date")
  createdAt   DateTime         @default(now()) @map("created_at")
  updatedAt   DateTime         @updatedAt @map("updated_at")
  
  // Relations
  team            Team                   @relation(fields: [teamId], references: [id], onDelete: Cascade)
  questions       AssignmentQuestion[]
  assignedMembers AssignmentMember[]
  submissions     AssignmentSubmission[]
  
  @@index([teamId, status])
  @@map("assignments")
}

model AssignmentQuestion {
  id           String   @id @default(cuid())
  assignmentId String   @map("assignment_id")
  questionId   String   @map("question_id")
  orderIndex   Int      @map("order_index")
  pointValue   Int      @default(10) @map("point_value")
  createdAt    DateTime @default(now()) @map("created_at")
  
  // Relations
  assignment Assignment @relation(fields: [assignmentId], references: [id], onDelete: Cascade)
  question   Question   @relation("AssignmentQuestions", fields: [questionId], references: [id], onDelete: Cascade)
  
  @@unique([assignmentId, questionId])
  @@index([assignmentId, orderIndex])
  @@map("assignment_questions")
}

model AssignmentMember {
  id           String   @id @default(cuid())
  assignmentId String   @map("assignment_id")
  userId       String   @map("user_id")
  assignedAt   DateTime @default(now()) @map("assigned_at")
  
  // Relations
  assignment Assignment @relation(fields: [assignmentId], references: [id], onDelete: Cascade)
  user       User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  @@unique([assignmentId, userId])
  @@index([assignmentId])
  @@map("assignment_members")
}

model AssignmentSubmission {
  id           String   @id @default(cuid())
  assignmentId String   @map("assignment_id")
  userId       String   @map("user_id")
  sessionId    String   @map("session_id")
  score        Float
  timeSpent    Int      @map("time_spent")
  submittedAt  DateTime @default(now()) @map("submitted_at")
  
  // Relations
  assignment Assignment        @relation(fields: [assignmentId], references: [id], onDelete: Cascade)
  user       User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  session    PracticeSession  @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  answers    AssignmentAnswer[]
  
  @@unique([assignmentId, userId])
  @@index([assignmentId, score])
  @@map("assignment_submissions")
}

model AssignmentAnswer {
  id               String   @id @default(cuid())
  submissionId     String   @map("submission_id")
  questionId       String   @map("question_id")
  submittedAnswer  String   @map("submitted_answer")
  isCorrect        Boolean  @map("is_correct")
  pointsEarned     Int      @map("points_earned")
  answeredAt       DateTime @default(now()) @map("answered_at")
  
  // Relations
  submission AssignmentSubmission @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  question   Question             @relation(fields: [questionId], references: [id], onDelete: Cascade)
  user       User                 @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  
  @@unique([submissionId, questionId])
  @@index([submissionId])
  @@map("assignment_answers")
}

// Practice & Analytics Models
model PracticeSession {
  id               String        @id @default(cuid())
  userId           String        @map("user_id")
  categoryId       String        @map("category_id")
  sessionType      SessionType   @map("session_type")
  status           SessionStatus @default(ACTIVE)
  startedAt        DateTime      @default(now()) @map("started_at")
  completedAt      DateTime?     @map("completed_at")
  questionsCount   Int           @default(0) @map("questions_count")
  correctAnswers   Int           @default(0) @map("correct_answers")
  timeSpent        Int           @default(0) @map("time_spent")
  configuration    Json
  createdAt        DateTime      @default(now()) @map("created_at")
  updatedAt        DateTime      @updatedAt @map("updated_at")
  
  // Relations
  user               User                   @relation(fields: [userId], references: [id], onDelete: Cascade)
  category           Category               @relation(fields: [categoryId], references: [id], onDelete: Cascade)
  answerAttempts     AnswerAttempt[]
  assignmentSubmissions AssignmentSubmission[]
  
  @@index([userId, startedAt])
  @@index([categoryId, startedAt])
  @@index([status, startedAt])
  @@map("practice_sessions")
}

model AnswerAttempt {
  id              String   @id @default(cuid())
  sessionId       String?  @map("session_id")
  userId          String   @map("user_id")
  questionId      String   @map("question_id")
  submittedAnswer String   @map("submitted_answer")
  isCorrect       Boolean  @map("is_correct")
  responseTime    Int?     @map("response_time")
  attemptedAt     DateTime @default(now()) @map("attempted_at")
  
  // Relations
  session      PracticeSession? @relation(fields: [sessionId], references: [id], onDelete: SetNull)
  user         User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  question     Question         @relation(fields: [questionId], references: [id], onDelete: Cascade)
  feedbackLogs FeedbackLog[]
  
  @@index([userId, attemptedAt])
  @@index([questionId, isCorrect])
  @@index([sessionId])
  @@map("answer_attempts")
}

model FeedbackLog {
  id           String   @id @default(cuid())
  attemptId    String   @map("attempt_id")
  modelName    String   @map("model_name")
  feedbackText String   @map("feedback_text")
  createdAt    DateTime @default(now()) @map("created_at")
  
  // Relations
  attempt AnswerAttempt @relation(fields: [attemptId], references: [id], onDelete: Cascade)
  
  @@index([attemptId])
  @@map("feedback_logs")
}
```

**Key Security Features:**
- Auth0 integration eliminates password storage risks
- Proper foreign key constraints prevent data inconsistency
- Email verification tracking for account security
- Parameterized queries via Prisma prevent SQL injection
- Row-level security can be implemented for multi-tenant data

## Bug Fixes & Technical Improvements

### Session Management Fixes ✅ RESOLVED
- **Race Condition Prevention**: Fixed session creation race conditions causing "Failed to start session" errors
- **Transaction Timeout Issues**: Separated critical session updates from slow analytics calculations to prevent 15s timeout errors  
- **Accurate Time Tracking**: Fixed time tracking showing 0s by using database timestamps instead of client-side timing
- **Session Completion**: Fixed sessions remaining ACTIVE after completion by properly updating status
- **Browser Warnings**: Added JavaScript warnings when closing tab during active sessions using beforeunload event

### Next.js 15 Compatibility Fixes ✅ RESOLVED  
- **Params Handling**: Fixed "params should be awaited before using its properties" errors by updating params type to Promise
- **React.use() Implementation**: Updated components to use React.use() for async params in Next.js 15
- **Route Parameter Access**: Fixed assignment starting errors by properly awaiting params in API routes

### Database & Schema Fixes ✅ RESOLVED
- **Field Naming**: Fixed Prisma "Unknown field `text`" errors by correcting field names (text → prompt)
- **Foreign Key Constraints**: Added proper cascading deletes and relationships
- **Index Optimization**: Added composite indexes for efficient time-series queries
- **Transaction Management**: Implemented proper transaction boundaries with timeout handling

### UI Component Fixes ✅ RESOLVED
- **Dropdown Transparency**: Fixed select dropdown menus having transparent backgrounds by using explicit colors (bg-white text-gray-900)
- **React Key Duplicates**: Fixed "Encountered two children with the same key" errors by using unique keys
- **Assignment Creation**: Fixed "A <Select.Item /> must have a value prop" errors by properly handling empty values
- **Loading States**: Added proper loading states and error handling throughout the application

### Analytics & Performance Fixes ✅ RESOLVED
- **Time Unit Display**: Fixed analytics showing 29 seconds as 29 minutes by adding proper time conversions
- **Analytics Calculation**: Separated session completion from analytics updates to prevent timeouts
- **Real-time Updates**: Implemented efficient 30-second periodic updates for session time tracking
- **Data Integrity**: Added comprehensive validation and error recovery mechanisms

# Proposed Question Hierarchy
Arts
  Visual Arts
    Painting
    Sculpture
    Architecture
    Photography
    Graphic Design
  Music
    Classical (Baroque, Classical, Romantic, Modern)
    Jazz
    Rock & Pop
    Hip-Hop & R&B
    Folk & World Music
  Theater & Film
    Plays & Playwrights
    Musicals
    Directors
    Actors & Actresses
    Genres (Drama, Comedy, Documentary, Animation)
  Fine Crafts
    Ceramics
    Textiles
    Metalwork

Literature
  Periods & Movements
    Ancient & Classical
    Medieval
    Renaissance
    Romantic
    Victorian
    Modern & Postmodern
  Forms & Genres
    Poetry
    Drama
    Novel
    Short Story
    Epic
  National Traditions
    British
    American
    Russian
    French
    German
    Latin American
    Asian
  Key Authors & Works
    Shakespeare
    Austen
    Tolstoy
    Achebe
    Borges
    Morrison
    …etc.

History
  Ancient
    Mesopotamia, Egypt, Greece, Rome, Persia
  Medieval
    Byzantine, Carolingian, Islamic Golden Age, Crusades
  Early Modern
    Renaissance, Reformation, Ottoman Empire, Age of Exploration
  Modern
    Enlightenment, French Revolution, 19th-Century Europe
    World Wars, Cold War, Decolonization, Contemporary
  Regional Histories
    European
    Asian
    African
    Middle Eastern
    Americas (North, Latin)
    Oceanian
  U.S. History
    Colonial & Revolutionary
    Civil War & Reconstruction
    Gilded Age & Progressive Era
    WWI & WWII
    Civil Rights Movement
    Late 20th / 21st Century

Science & Mathematics
  Biology
    Cell & Molecular
    Genetics & Evolution
    Ecology & Conservation
    Botany & Zoology
    Physiology & Anatomy
  Chemistry
    Organic
    Inorganic
    Physical
    Analytical
    Biochemistry
  Physics
    Mechanics
    Electromagnetism
    Thermodynamics & Statistical
    Quantum Mechanics
    Relativity
    Particle & Astrophysics
  Earth & Space
    Geology & Paleontology
    Meteorology & Climatology
    Oceanography
    Astronomy & Cosmology
  Mathematics
    Algebra & Number Theory
    Geometry & Topology
    Calculus & Analysis
    Probability & Statistics
    Combinatorics
  Computer Science
    Algorithms & Data Structures
    Theory of Computation
    Artificial Intelligence & Machine Learning
    Cryptography
    Systems & Networks
    Programming Languages

Social Sciences
  Economics
    Microeconomics
    Macroeconomics
    International Trade
    Behavioral Economics
    Economic History
  Political Science
    Political Theory
    Comparative Politics
    International Relations
    Public Policy
  Anthropology
    Cultural
    Physical
    Archaeology
    Linguistic
  Sociology
    Social Theory
    Institutions (Family, Religion, Education)
    Demography
  Psychology
    Cognitive
    Developmental
    Clinical
    Social
    Neuroscience

Geography
  Physical Geography
    Landforms
    Climate Zones
    Biomes
    Hydrology
  Human Geography
    Population & Urban
    Cultural & Economic
    Political Boundaries
    Cartography & GIS
  Regional
    Africa
    Asia
    Europe
    North America
    South America
    Oceania
    Antarctica
  Countries & Capitals

Religion & Mythology
  World Religions
    Hinduism
    Buddhism
    Judaism
    Christianity
    Islam
    Sikhism
    Taoism / Confucianism
  Mythological Traditions
    Greek & Roman
    Norse
    Egyptian
    Celtic
    Mesoamerican
    Hindu
  Sacred Texts & Figures
    Vedas, Bible, Quran, Tripitaka, Torah, etc.

Philosophy
  Ancient (Pre-Socratic, Socratic, Hellenistic)
  Medieval (Scholasticism)
  Modern (Rationalism, Empiricism, Idealism)
  Contemporary (Analytic, Continental)
  Branches
    Ethics
    Logic
    Metaphysics
    Epistemology
    Aesthetics
    Political Philosophy

Popular Culture
  Film & Television
    Directors, Actors
    Genres, Awards, History
  Music & Pop Icons
    Artists, Albums, Awards
  Sports
    Team Sports (Football, Baseball, Soccer)
    Individual Sports (Tennis, Track, Martial Arts)
    Olympics
    Records & Athletes
  Video Games
    Consoles & Franchises
    Developers & Esports
  Comics & Graphic Novels
    Superheroes, Manga, Indie
  Internet Culture
    Memes, Viral Trends, Platforms

Language & Linguistics
  Language Families
  Phonetics & Phonology
  Morphology & Syntax
  Semantics & Pragmatics
  Historical Linguistics
  Scripts & Writing Systems

Miscellaneous & Formats
  Riddles & Puzzles
  Wordplay (Anagrams, Palindromes, Puns)
  Logic Games
  Quiz-bowl Formats
    Tossup Questions
    Bonus (Part 1/2/3) Structures

Metrics we want to consider tracking
1. Accuracy & Coverage
Category/Sub-category Accuracy

% correct out of total attempts for each topic (e.g. “Genetics: 62.345%”, “Electric Circuits: 78.912%”).

Difficulty-Level Accuracy

Accuracy broken out by question difficulty (easy/medium/hard).

Question Exposure Coverage

unique questions attempted per topic versus total available, to spot areas never or rarely practiced.
2. Speed & Fluency
Average Response Time

Mean time to answer questions overall and by topic (e.g. “Optics questions take avg 45.123 s”).

Time-to-Correct vs Time-to-Incorrect

Compare how fast correct answers are vs incorrect ones—long, uncertain pauses may flag guesswork.

3. Learning Progress Over Time
Rolling Accuracy Trend

7-day (or session-count) moving average of overall accuracy to show upward/downward momentum.

Improvement Rate

Δ% accuracy week-over-week or session-over-session, per topic.

4. Mastery & Retention
Spaced-Repetition Retention

When a question/concept is re-tested after N days, record retention rate (e.g. “Day 1 retention 85.000%,” “Day 7 retention 70.123%”).

Mastery Level

Assign each concept a “mastery score” (0–1) based on correct streaks and time since last mistake.

5. Error Analysis
Error-Type Breakdown

Tag mistakes (e.g. arithmetic slip, concept confusion, misread prompt) and count frequency by type.

Top Mistaken Concepts

List the 5 concepts with the highest error counts or lowest accuracy.

6. Engagement & Behavioral Signals
Session Length & Question Volume

Correlate session duration or # of questions with accuracy to find optimal study “dose.”

Time-of-Day Performance

Track whether morning vs evening sessions yield better accuracy.

7. Comparative & Normative Metrics
Percentile Rank

Show how a student’s accuracy on a topic compares to the platform median (e.g. “You’re in the 30th percentile on Mechanics”).

Pacing Benchmarks

Recommended vs actual practice frequency per topic (e.g. “Recommended: 5 per week; You did 2”).

8. Follow-Through & Feedback Uptake
Explanation Review Rate

% of times a student opens the detailed feedback after an incorrect answer.

Post-Feedback Improvement

Accuracy on questions of the same concept before vs after reading feedback explanations.