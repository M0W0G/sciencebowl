# Security Guide for Adaptive Practice Service

## 🔒 Security Features Implemented

### Authentication & Authorization
- ✅ **JWT Token Validation** with Auth0 integration
- ✅ **Role-based Access Control** (RBAC) with user/admin permissions
- ✅ **Session Ownership Validation** - users can only access their own data
- ✅ **Resource-level Authorization** with fine-grained permissions

### Input Validation & Sanitization
- ✅ **Comprehensive Input Validation** using Pydantic with custom validators
- ✅ **SQL Injection Prevention** with parameterized queries
- ✅ **XSS Protection** with input sanitization and HTML escaping
- ✅ **Request Size Limits** to prevent DoS attacks
- ✅ **Parameter Type Validation** with strict typing

### Rate Limiting & DoS Protection
- ✅ **Multi-strategy Rate Limiting** (sliding window, token bucket, fixed window)
- ✅ **Per-endpoint Rate Limits** with different thresholds
- ✅ **User-based and IP-based** rate limiting
- ✅ **Redis-backed Distributed** rate limiting with local fallback

### Secure Database Operations
- ✅ **SQL Injection Protection** with parameterized queries only
- ✅ **Input Sanitization** before database operations
- ✅ **Transaction Safety** with proper rollback handling
- ✅ **Connection Pool Security** with limited connections

### Error Handling & Information Disclosure
- ✅ **Secure Error Responses** that don't expose internal details
- ✅ **Structured Logging** with sensitive data filtering
- ✅ **Error ID Tracking** for debugging without exposure
- ✅ **Production-safe Exception Handling**

### Security Headers & Transport Security
- ✅ **Comprehensive Security Headers** (CSP, HSTS, XSS Protection)
- ✅ **CORS Configuration** with strict origin validation
- ✅ **Content Type Protection** (X-Content-Type-Options: nosniff)
- ✅ **Frame Protection** (X-Frame-Options: DENY)

## 🚀 Production Deployment Checklist

### Pre-deployment Security Setup

1. **Environment Configuration**
   ```bash
   # Copy and configure production environment
   cp .env.production .env
   
   # Generate secure secrets
   openssl rand -hex 32  # For ENCRYPTION_KEY
   openssl rand -base64 32  # For INTERNAL_API_TOKEN
   ```

2. **Auth0 Configuration**
   - Set up Auth0 tenant and API
   - Configure JWT audience and issuer
   - Set proper CORS origins
   - Configure custom claims for roles/permissions

3. **Database Security**
   ```sql
   -- Create dedicated database user
   CREATE USER adaptive_service WITH PASSWORD 'secure_password';
   GRANT CONNECT ON DATABASE sciencebowl TO adaptive_service;
   GRANT USAGE ON SCHEMA public TO adaptive_service;
   GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO adaptive_service;
   ```

4. **Redis Security**
   ```bash
   # Configure Redis with authentication
   echo "requirepass your_redis_password" >> /etc/redis/redis.conf
   echo "bind 127.0.0.1" >> /etc/redis/redis.conf
   ```

### Docker Deployment

1. **Build Secure Image**
   ```bash
   docker build -f docker/Dockerfile.secure -t adaptive-service:secure .
   ```

2. **Run with Security**
   ```bash
   docker run -d \
     --name adaptive-service \
     --restart unless-stopped \
     --env-file .env \
     --user 1000:1000 \
     --read-only \
     --tmpfs /tmp \
     --cap-drop ALL \
     --security-opt no-new-privileges \
     -p 8001:8001 \
     adaptive-service:secure
   ```

### Kubernetes Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: adaptive-service
spec:
  replicas: 3
  template:
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        fsGroup: 1000
      containers:
      - name: adaptive-service
        image: adaptive-service:secure
        securityContext:
          allowPrivilegeEscalation: false
          readOnlyRootFilesystem: true
          capabilities:
            drop:
            - ALL
        resources:
          limits:
            memory: "512Mi"
            cpu: "500m"
          requests:
            memory: "256Mi"
            cpu: "250m"
        livenessProbe:
          httpGet:
            path: /api/v1/health/live
            port: 8001
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /api/v1/health/ready
            port: 8001
          initialDelaySeconds: 5
          periodSeconds: 5
```

## 🔍 Security Monitoring & Alerting

### Metrics to Monitor
- Authentication failures
- Rate limit violations
- SQL injection attempts
- XSS attempts
- Error rates by endpoint
- Response times
- Database connection pool usage

### Log Analysis
```bash
# Monitor security events
tail -f /var/log/adaptive-service.log | grep -E "(WARN|ERROR|authentication|injection|xss)"

# Rate limit violations
grep "Rate limit exceeded" /var/log/adaptive-service.log

# Authentication failures
grep "Authentication.*failed" /var/log/adaptive-service.log
```

### Alerting Rules (Prometheus)
```yaml
groups:
- name: adaptive-service-security
  rules:
  - alert: HighAuthenticationFailures
    expr: rate(adaptive_service_auth_failures_total[5m]) > 0.1
    labels:
      severity: warning
    annotations:
      summary: "High authentication failure rate"
      
  - alert: SQLInjectionAttempt
    expr: increase(adaptive_service_security_violations_total{type="sql_injection"}[1m]) > 0
    labels:
      severity: critical
    annotations:
      summary: "SQL injection attempt detected"
```

## 🧪 Security Testing

### Automated Security Scanning
```bash
# Install security tools
pip install bandit safety semgrep

# Run security scans
bandit -r app/
safety check
semgrep --config=auto app/
```

### Penetration Testing Checklist
- [ ] Authentication bypass attempts
- [ ] SQL injection testing
- [ ] XSS payload testing
- [ ] Rate limit testing
- [ ] Authorization bypass testing
- [ ] Input validation fuzzing
- [ ] Error handling analysis

### Load Testing with Security
```bash
# Test rate limiting
ab -n 1000 -c 50 -H "Authorization: Bearer valid_token" \
   http://localhost:8001/api/v1/adaptive/session/start

# Test authentication
ab -n 100 -c 10 http://localhost:8001/api/v1/adaptive/ability/test_user
```

## 🔧 Security Maintenance

### Regular Security Updates
1. **Weekly**: Update Python dependencies
2. **Monthly**: Security patch review and application
3. **Quarterly**: Security architecture review
4. **Annually**: Penetration testing and security audit

### Security Monitoring
- Monitor CVE databases for dependency vulnerabilities
- Review security logs weekly
- Analyze rate limiting patterns
- Monitor authentication patterns

### Incident Response
1. **Detection**: Automated alerts and monitoring
2. **Assessment**: Log analysis and impact assessment
3. **Containment**: Rate limiting and access restriction
4. **Eradication**: Patch application and system hardening
5. **Recovery**: Service restoration and monitoring
6. **Lessons Learned**: Post-incident review and improvements

## 📋 Security Configuration Reference

### Required Environment Variables
```bash
# Critical security settings
REQUIRE_AUTH=true
INTERNAL_API_TOKEN=<32-char-random-string>
ENCRYPTION_KEY=<32-byte-hex-string>

# Auth0 settings (required)
AUTH0_DOMAIN=<your-domain>.auth0.com
AUTH0_AUDIENCE=<your-api-identifier>

# Rate limiting (requests per minute)
RATE_LIMIT_SESSION_START=5
RATE_LIMIT_RESPONSE_SUBMIT=300
RATE_LIMIT_ABILITY_CHECK=30
```

### Security Headers Configuration
All responses include:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy: default-src 'self'`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`

## 🆘 Emergency Procedures

### Security Incident Response
1. **Immediate**: Enable emergency rate limiting
2. **Assessment**: Check logs for attack patterns
3. **Mitigation**: Block malicious IPs via firewall
4. **Communication**: Notify security team
5. **Recovery**: Deploy patches and monitor

### Emergency Contacts
- Security Team: security@yourdomain.com
- DevOps Team: devops@yourdomain.com
- On-call Engineer: +1-xxx-xxx-xxxx

---

## ⚠️ Important Security Reminders

1. **Never commit secrets** to version control
2. **Always use HTTPS** in production
3. **Regularly rotate** API keys and tokens
4. **Monitor security logs** continuously
5. **Keep dependencies updated** with security patches
6. **Test security controls** regularly
7. **Follow least privilege** principle for all access
8. **Use strong authentication** for all admin functions