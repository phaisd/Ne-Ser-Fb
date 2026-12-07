'use client';

import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import AutoLogoutManager from './AutoLogoutManager';
import GoogleTranslateScript from './GoogleTranslateScript';
import ThemeProvider from './ThemeProvider';
import { ToastContainer } from './ToastContainer';
import { ConfirmDialogHost } from './ConfirmDialogHost';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith('/admin');
  const isLoginPage = pathname === '/login';

  if (isAdmin) {
    return (
      <ThemeProvider>
        <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
          <GoogleTranslateScript />
          <AutoLogoutManager />
          <ToastContainer />
          <ConfirmDialogHost />
          {children}
        </div>
      </ThemeProvider>
    );
  }

  if (isLoginPage) {
    return (
      <ThemeProvider>
        <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex flex-col justify-center transition-colors duration-200">
          <GoogleTranslateScript />
          <AutoLogoutManager />
          <ToastContainer />
          <ConfirmDialogHost />
          <main className="flex-1 flex items-center justify-center p-4 sm:p-6 my-auto">
            {children}
          </main>
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <GoogleTranslateScript />
      <AutoLogoutManager />
      <ToastContainer />
      <ConfirmDialogHost />
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3.5 sm:py-8 overflow-x-hidden print:py-0 print:px-0 print:max-w-none print:overflow-visible">
        {children}
      </main>
      <Footer />
    </ThemeProvider>
  );
}
