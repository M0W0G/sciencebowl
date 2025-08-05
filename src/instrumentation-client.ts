import * as Sentry from "@sentry/nextjs";

console.log('instrumentation-client.ts loading...');
console.log('process.env.NEXT_PUBLIC_SENTRY_DSN:', process.env.NEXT_PUBLIC_SENTRY_DSN);

Sentry.init({
  dsn: "https://ea272d720a95fb91d9881514bccd3cf1@o4509742686339072.ingest.us.sentry.io/4509742688305152",
  debug: true,
  environment: "development",
  release: "test-1.0.0",
});

console.log('Sentry initialized in client');

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart; 