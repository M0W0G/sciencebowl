// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://e2be5ac3acf93049b91e2f6c5036e4bd@o4509742686339072.ingest.us.sentry.io/4509742709669888",

  // Add optional integrations for additional features
  integrations: [
    Sentry.replayIntegration(),
  ],

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,
  // Enable logs to be sent to Sentry
  enableLogs: true,

  // Define how likely Replay events are sampled.
  // This sets the sample rate to be 10%. You may want this to be 100% while
  // in development and sample at a lower rate in production
  replaysSessionSampleRate: 0.1,

  // Define how likely Replay events are sampled when an error occurs.
  replaysOnErrorSampleRate: 1.0,

  // Ensure Sentry is enabled in all environments
  enabled: true,
  
  // Set the environment
  environment: process.env.NODE_ENV || 'development',
  
  // Log events in development for debugging
  beforeSend(event, hint) {
    if (process.env.NODE_ENV === 'development') {
      console.log('[Sentry] Capturing event:', event.event_id, event.level);
    }
    return event;
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;