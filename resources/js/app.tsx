import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Suspense, lazy } from 'react';

import { ToastProvider } from '@/components/ui/Toast';
import { queryClient } from '@/lib/queryClient';

const ReactQueryDevtools = import.meta.env.DEV
    ? lazy(() =>
          import('@tanstack/react-query-devtools').then((module) => ({
              default: module.ReactQueryDevtools,
          })),
      )
    : null;

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#F53003',
    },
    withApp: (app) => (
        <QueryClientProvider client={queryClient}>
            <ToastProvider>{app}</ToastProvider>
            {ReactQueryDevtools && (
                <Suspense fallback={null}>
                    <ReactQueryDevtools initialIsOpen={false} />
                </Suspense>
            )}
        </QueryClientProvider>
    ),
});
