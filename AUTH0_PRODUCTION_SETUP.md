# Auth0 Production Setup Checklist

## 🚨 Critical Items (Must Fix Before Production)

### 1. **Configure Allowed Callback URLs** ✅
In your Auth0 Application settings, add your production domain:
```
https://yourdomain.com/api/auth/callback
http://localhost:3000/api/auth/callback (for development)
```

### 2. **Configure Allowed Web Origins** ✅
Add your production domain:
```
https://yourdomain.com
http://localhost:3000 (for development)
```

### 3. **Configure Allowed Logout URLs** ✅
Add your production domain:
```
https://yourdomain.com
http://localhost:3000 (for development)
```

### 4. **Set Application Login URI** ✅
In Application settings > Application Login URI:
```
https://yourdomain.com/api/auth/login
```

### 5. **Configure Tenant Settings** ✅
Go to Settings > General:
- **Support Email**: support@yourdomain.com
- **Support URL**: https://yourdomain.com/support

### 6. **Configure Custom Email Provider** ✅
Go to Branding > Email Provider:
- Use SendGrid, AWS SES, or another provider
- Don't use Auth0's default email service in production
- This prevents rate limiting and improves deliverability

### 7. **Use Custom Development Keys for Social Connections** ✅
If using social logins (Google, Facebook, etc.):
- Go to Authentication > Social
- For each provider, use your own OAuth app credentials
- Don't use Auth0's development keys

## 📋 Recommended Items (Highly Suggested)

### 8. **Configure Custom Domain**
- Go to Settings > Custom Domains
- Use: auth.yourdomain.com
- Improves trust and branding

### 9. **Enable Multi-factor Authentication**
- Go to Security > Multi-factor Auth
- Enable for all users or high-risk operations
- Consider SMS, Authenticator apps, or WebAuthn

### 10. **Configure Custom Error Page**
- Go to Branding > Universal Login > Advanced Options
- Create a custom error page matching your brand

### 11. **Enable Log Streaming**
- Go to Monitoring > Streams
- Stream to Datadog, Splunk, or another service
- Critical for security monitoring

### 12. **Customize Email Templates**
- Go to Branding > Email Templates
- Customize verification, welcome, and password reset emails
- Match your brand design

### 13. **Enable WCAG 2.2 AA Compliance**
- Go to Branding > Universal Login
- Enable accessibility features
- Important for compliance

## 🔐 Environment Variables for Production

Create a `.env.production` file (DO NOT commit to git):

```bash
# Production Auth0 Configuration
AUTH0_SECRET="[Generate with: openssl rand -base64 32]"
AUTH0_BASE_URL="https://yourdomain.com"
AUTH0_ISSUER_BASE_URL="https://your-tenant.auth0.com"
AUTH0_CLIENT_ID="your-production-client-id"
AUTH0_CLIENT_SECRET="your-production-client-secret"

# Production Database
DATABASE_URL="postgresql://user:password@production-host:5432/dbname?schema=public&sslmode=require"

# Production API Keys
OPENAI_API_KEY="your-production-openai-key"

# Production Sentry
NEXT_PUBLIC_SENTRY_DSN="your-production-sentry-dsn"
SENTRY_ORG="your-org"
SENTRY_PROJECT="your-project"
SENTRY_AUTH_TOKEN="your-production-auth-token"

# Production Adaptive Service
NEXT_PUBLIC_ADAPTIVE_SERVICE_URL="https://api.yourdomain.com"

# Environment
NODE_ENV="production"
```

## 🚀 Deployment Steps

### For Vercel Deployment:

1. **Add Environment Variables in Vercel Dashboard**:
   - Go to Project Settings > Environment Variables
   - Add all production environment variables
   - Don't expose sensitive variables to client (no NEXT_PUBLIC_ prefix)

2. **Update Auth0 Application Settings**:
   - Replace localhost URLs with your Vercel domain
   - Add both preview and production URLs

3. **Configure Domain**:
   - Add custom domain in Vercel
   - Update Auth0 URLs to match

### For Other Platforms:

1. **AWS/GCP/Azure**:
   - Use their secrets management service
   - Set environment variables in deployment configuration

2. **Docker/Kubernetes**:
   - Use secrets or ConfigMaps
   - Never bake secrets into images

## 📊 Monitoring Setup

1. **Auth0 Attack Protection**:
   - Go to Security > Attack Protection
   - Enable Brute Force Protection
   - Enable Suspicious IP Throttling
   - Enable Breached Password Detection

2. **Set Up Alerts**:
   - Failed login attempts
   - New device logins
   - Password changes
   - Unusual activity patterns

## 🔍 Testing Checklist

Before going live:

- [ ] Test login flow with production URLs
- [ ] Test logout flow
- [ ] Test password reset
- [ ] Test social logins (if applicable)
- [ ] Test MFA (if enabled)
- [ ] Verify email templates
- [ ] Test error handling
- [ ] Load test authentication endpoints
- [ ] Security scan with OWASP ZAP

## 📝 Quick Auth0 Dashboard Links

- [Applications](https://manage.auth0.com/dashboard/us/YOUR-TENANT/applications)
- [APIs](https://manage.auth0.com/dashboard/us/YOUR-TENANT/apis)
- [User Management](https://manage.auth0.com/dashboard/us/YOUR-TENANT/users)
- [Logs](https://manage.auth0.com/dashboard/us/YOUR-TENANT/logs)
- [Security Settings](https://manage.auth0.com/dashboard/us/YOUR-TENANT/security)

## 🆘 Support Resources

- [Auth0 Production Checklist](https://auth0.com/docs/get-started/deploy/production-checklist)
- [Auth0 Security Best Practices](https://auth0.com/docs/secure/security-best-practices)
- [Auth0 Performance Tips](https://auth0.com/docs/troubleshoot/performance)

---

**Note**: Replace `yourdomain.com` and `your-tenant` with your actual values throughout this document.