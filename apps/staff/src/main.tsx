import { ConfirmProvider } from '@ilera/ui'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { router } from '@/app/router'
import './index.css'

// The clinic floor changes all day, so lists refresh every 20 seconds while open.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchInterval: 20_000 } } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfirmProvider>
        <RouterProvider router={router} />
      </ConfirmProvider>
    </QueryClientProvider>
  </StrictMode>,
)
