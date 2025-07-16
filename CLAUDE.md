# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

- `npm run dev` - Start development server (Next.js)
- `npm run build` - Build production bundle
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run db:generate` - Generate Prisma client
- `npm run db:migrate` - Run database migrations
- `npm run db:push` - Push schema changes to database
- `npm run db:studio` - Open Prisma Studio

## Project Architecture

### Tech Stack
- **Frontend**: Next.js 15 with React 19, TypeScript, Tailwind CSS
- **UI Components**: Shadcn/UI (based on Radix UI)
- **Styling**: Tailwind CSS with custom design system
- **Icons**: Lucide React
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: Auth0 (no custom password storage)
- **Security**: Security headers, CORS, parameterized queries

### Project Structure
```
src/
├── app/                 # Next.js App Router pages
│   ├── api/            # API routes
│   │   ├── auth/       # Auth0 authentication routes
│   │   └── user/       # User management APIs
│   ├── layout.tsx      # Root layout with navbar
│   ├── page.tsx        # Landing page
│   └── globals.css     # Global styles and Tailwind imports
├── components/         # React components
│   ├── ui/            # Shadcn/UI components
│   └── navbar.tsx     # Navigation component with Auth0 integration
├── lib/
│   ├── utils.ts       # Utility functions (cn helper)
│   ├── prisma.ts      # Prisma client instance
│   ├── auth.ts        # Authentication utilities
│   └── security.ts    # Security headers and CORS
├── middleware.ts       # Auth middleware for protected routes
└── prisma/
    └── schema.prisma   # Database schema
```

### Design System
- **Primary Colors**: Blue palette (primary-50 to primary-900)
- **Secondary Colors**: Neutral/gray palette (secondary-50 to secondary-900)
- **Component Classes**: Custom utility classes in globals.css (btn-primary, btn-secondary, btn-outline)
- **Typography**: Inter font family
- **Responsive**: Mobile-first design with Tailwind breakpoints

### Key Components
- **Navbar**: Responsive navigation with mobile menu, sticky positioning
- **Landing Page**: Hero section, stats, features, benefits, and CTA sections
- **Button**: Shadcn/UI button component with variants (default, ghost, outline, secondary)

### Planned Features (from README)
1. AI-powered answer feedback system
2. Performance tracking and analytics  
3. Team/classroom functionality
4. Practice question system

### Backend Architecture (Planned)
- **API**: Node.js with Fastify, TypeScript
- **Database**: Prisma ORM
- **Auth**: Auth0 or Clerk
- **ML Service**: Python FastAPI microservice for AI feedback
- **Hosting**: Vercel (frontend), Google Cloud Run (backend)

### Development Notes
- Uses App Router (not Pages Router)
- Shadcn/UI components configured with neutral color base
- Mobile-responsive design implemented throughout
- TypeScript strict mode enabled
- ESLint configured for Next.js

## Color Theme
The application uses a professional blue and neutral color scheme suitable for an educational platform:
- Primary: Blue shades for call-to-action elements and branding
- Secondary: Neutral grays for text and backgrounds
- Clean, modern aesthetic focused on readability and accessibility