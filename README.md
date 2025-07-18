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

## Recent Updates & Features

### Database Schema Enhancements
- **Enhanced Question Model**: Updated to support both text and image-based questions with separate fields for question images (`questionImageUrl`) and answer images (`answerImageUrl`)
- **Multiple Answer Support**: Added `QuestionAnswer` model to handle questions with multiple correct answers
- **Question Types**: Added `SHORT_ANSWER` type to support Science Bowl "SA" questions alongside existing `TOSSUP`, `BONUS`, and `MULTIPLE_CHOICE` types
- **Flexible Content**: Questions can now have optional text prompts (for image-only questions) and comprehensive metadata storage via JSON fields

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