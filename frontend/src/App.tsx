import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { SidebarProvider } from '@/contexts/SidebarContext';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { VoiceProvider } from '@/contexts/VoiceContext';
import { AppRouter } from '@/routes/AppRouter';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <VoiceProvider>
            <AuthProvider>
              <SidebarProvider>
                <AppRouter />
              </SidebarProvider>
            </AuthProvider>
          </VoiceProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
