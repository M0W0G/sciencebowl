'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, Bug, Zap, AlertTriangle, Info } from 'lucide-react';
import * as Sentry from '@sentry/nextjs';

export default function SentryExamplePage() {
  const [isLoading, setIsLoading] = useState(false);

  const throwClientError = () => {
    throw new Error('This is a test client-side error from Sentry example page!');
  };

  const throwAsyncClientError = async () => {
    setIsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    throw new Error('This is an async client-side error!');
  };

  const sendCustomEvent = () => {
    Sentry.captureMessage('Custom event from Sentry example page', 'info');
    alert('Custom event sent to Sentry!');
  };

  const sendWarning = () => {
    Sentry.captureMessage('This is a warning from the example page', 'warning');
    alert('Warning sent to Sentry!');
  };

  const captureException = () => {
    try {
      // Intentionally cause an error
      const obj: any = null;
      obj.nonExistentMethod();
    } catch (error) {
      Sentry.captureException(error, {
        tags: {
          section: 'sentry-example',
          test: true
        },
        extra: {
          timestamp: new Date().toISOString(),
          user_action: 'clicked_capture_exception'
        }
      });
      alert('Exception captured and sent to Sentry!');
    }
  };

  const testAPIError = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/sentry-example-api');
      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }
    } catch (error) {
      console.error('API Error caught:', error);
      alert('API error triggered - check Sentry dashboard!');
    } finally {
      setIsLoading(false);
    }
  };

  const addBreadcrumb = () => {
    Sentry.addBreadcrumb({
      message: 'User clicked breadcrumb button',
      category: 'user-action',
      level: 'info',
      data: {
        timestamp: new Date().toISOString()
      }
    });
    alert('Breadcrumb added! It will be included with the next error.');
  };

  const setUserContext = () => {
    Sentry.setUser({
      id: 'test-user-123',
      email: 'test@example.com',
      username: 'testuser'
    });
    alert('User context set for future events!');
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bug className="w-6 h-6 text-red-500" />
            Sentry Testing Page
          </CardTitle>
          <CardDescription>
            Test different types of errors and events to verify Sentry integration
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Error Types Section */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Error Types
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Button 
                onClick={throwClientError} 
                variant="destructive"
                className="w-full"
                disabled={isLoading}
              >
                Throw Client Error
              </Button>
              <Button 
                onClick={throwAsyncClientError} 
                variant="destructive"
                className="w-full"
                disabled={isLoading}
              >
                Throw Async Error
              </Button>
              <Button 
                onClick={captureException} 
                variant="destructive"
                className="w-full"
                disabled={isLoading}
              >
                Capture Exception
              </Button>
              <Button 
                onClick={testAPIError} 
                variant="destructive"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? 'Testing...' : 'Test API Error'}
              </Button>
            </div>
          </div>

          {/* Events Section */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Info className="w-5 h-5" />
              Custom Events
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Button 
                onClick={sendCustomEvent} 
                variant="secondary"
                className="w-full"
              >
                Send Info Message
              </Button>
              <Button 
                onClick={sendWarning} 
                variant="secondary"
                className="w-full"
              >
                <AlertTriangle className="w-4 h-4 mr-2" />
                Send Warning
              </Button>
            </div>
          </div>

          {/* Context Section */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <Zap className="w-5 h-5" />
              Context & Breadcrumbs
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Button 
                onClick={addBreadcrumb} 
                variant="outline"
                className="w-full"
              >
                Add Breadcrumb
              </Button>
              <Button 
                onClick={setUserContext} 
                variant="outline"
                className="w-full"
              >
                Set User Context
              </Button>
            </div>
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-semibold text-blue-900 mb-2">How to verify:</h4>
            <ol className="list-decimal list-inside text-sm text-blue-800 space-y-1">
              <li>Click any button above to trigger an error or event</li>
              <li>Open your Sentry dashboard at sentry.io</li>
              <li>Check the Issues or Events section</li>
              <li>Errors should appear within a few seconds</li>
            </ol>
          </div>

          {/* Current Config */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h4 className="font-semibold text-gray-900 mb-2">Current Configuration:</h4>
            <div className="text-sm text-gray-700 space-y-1">
              <p>DSN: {process.env.NEXT_PUBLIC_SENTRY_DSN ? '✅ Configured' : '❌ Not configured'}</p>
              <p>Environment: {process.env.NODE_ENV}</p>
              <p>Debug: {process.env.SENTRY_DEBUG === 'true' ? 'Enabled' : 'Disabled'}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}