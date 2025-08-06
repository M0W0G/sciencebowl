import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';

export async function GET(request: NextRequest) {
  try {
    // Intentionally throw an error to test Sentry
    throw new Error('This is a test API error from the Sentry example endpoint!');
  } catch (error) {
    // Capture the error in Sentry with additional context
    Sentry.captureException(error, {
      tags: {
        endpoint: 'sentry-example-api',
        method: 'GET',
        test: true
      },
      extra: {
        url: request.url,
        timestamp: new Date().toISOString(),
        headers: Object.fromEntries(request.headers.entries())
      }
    });

    // Return error response
    return NextResponse.json(
      { 
        error: 'Intentional test error', 
        message: 'This error has been sent to Sentry',
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Test different error types based on request body
    if (body.errorType === 'typeError') {
      const obj: any = null;
      obj.nonExistentMethod(); // This will throw a TypeError
    } else if (body.errorType === 'rangeError') {
      const arr = new Array(-1); // This will throw a RangeError
    } else if (body.errorType === 'custom') {
      throw new Error(body.message || 'Custom API error from POST request');
    } else {
      throw new Error('Generic test error from POST endpoint');
    }
  } catch (error) {
    // Capture with request body context
    Sentry.captureException(error, {
      tags: {
        endpoint: 'sentry-example-api',
        method: 'POST',
        test: true
      },
      extra: {
        url: request.url,
        timestamp: new Date().toISOString(),
        requestBody: await request.text().catch(() => 'Could not read body')
      }
    });

    return NextResponse.json(
      { 
        error: 'Test error triggered', 
        type: error instanceof Error ? error.constructor.name : 'Unknown',
        message: error instanceof Error ? error.message : 'Unknown error',
        sentToSentry: true
      },
      { status: 500 }
    );
  }
}