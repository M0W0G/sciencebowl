# Vercel Environment Variables

## Phase 1: Minimal Deployment (Deploy First)
Add these 4 variables to get the app running:

```
DATABASE_URL=postgresql://postgres:password@your-railway-db.railway.app:5432/railway
OPENAI_API_KEY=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
ADAPTIVE_SERVICE_URL=https://your-python-service.railway.app
ADAPTIVE_SERVICE_API_KEY=your_railway_generated_api_key
```

## Phase 2: Add Auth0 After Getting Vercel URL
Once you get your Vercel URL (e.g., `sciencebowl-abc123.vercel.app`), add these:

```
AUTH0_SECRET=WLvIL6fCfTPB394L45qYejlNq0Y9wIgYhcxjMbcJQMw=
AUTH0_BASE_URL=https://sciencebowl-abc123.vercel.app
AUTH0_ISSUER_BASE_URL=https://dev-wa6xszr1wknb820f.us.auth0.com
AUTH0_CLIENT_ID=8Sx7yZzJr893ME2E6kwr0jE7G0hDBfv3
AUTH0_CLIENT_SECRET=uYdfVvlZc6C9OaH-rjyXt9METvu2oTRAxGYe0XDfoTjJRvnD1dH88_KUcUkqToOK
```

## Phase 3: Optional Sentry (If Needed Later)
```
NEXT_PUBLIC_SENTRY_DSN=https://e2be5ac3acf93049b91e2f6c5036e4bd@o4509742686339072.ingest.us.sentry.io/4509742709669888
SENTRY_ORG=unc-zp
SENTRY_PROJECT=javascript-nextjs
```

## Instructions:
1. **Start with Phase 1** - Add just the 4 variables to get basic functionality
2. **Deploy and get your URL** from Vercel
3. **Configure Auth0** with your Vercel URL in Auth0 dashboard
4. **Add Phase 2 variables** and redeploy for full authentication

## Railway Environment Variables Needed:
Make sure Railway has these for your Python service:
```
DATABASE_URL=your_railway_postgres_url
SECRET_KEY=generate_random_jwt_secret  
INTERNAL_API_KEY=generate_random_api_key
API_KEY_HEADER=X-API-Key
```