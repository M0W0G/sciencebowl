// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://e2be5ac3acf93049b91e2f6c5036e4bd@o4509742686339072.ingest.us.sentry.io/4509742709669888",

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Enable logs to be sent to Sentry
  enableLogs: true,

  // Ensure Sentry is enabled in all environments
  enabled: true,
  
  // Set the environment
  environment: process.env.NODE_ENV || 'development',
  
  // Log events in development for debugging
  beforeSend(event, hint) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[Sentry Edge] Capturing event:', event.event_id, event.level);
    }
    return event;
  },
});
