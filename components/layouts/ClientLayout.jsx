// components/layouts/ClientLayout.jsx
'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider, FiltersProvider, LanguageProvider } from "@/contexts";

import { ModalProvider } from "@/contexts/ModalContext";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import MapSelectorModal from '@/components/ui/RestaurantManagement/MapSelectorModal';
import QueryProvider from '@/components/layouts/QueryProvider';
import Navbar from '@/components/ui/navigation/Navbar';
import { showsNavbar } from '@/components/ui/navigation/showsNavbar';
import GlobalSearch from '@/components/ui/GlobalSearch';
import ReleasePopup from '@/components/releases/ReleasePopup';
import ErrorBoundary from '@/components/ui/ErrorBoundary';
import LoadingProvider from '@/components/loading/LoadingProvider';
import PageEntrance from '@/components/transitions/PageEntrance';
import ServiceWorkerManager from '@/components/pwa/ServiceWorkerManager';
import ConnectionBanner from '@/components/pwa/ConnectionBanner';
import OfflineQueueSync from '@/components/pwa/OfflineQueueSync';
import OfflineNavigationGuard from '@/components/pwa/OfflineNavigationGuard';
import UpdateNotice from '@/components/pwa/UpdateNotice';

export default function ClientLayout({ children, pwaDisabled = false }) {
  const pathname = usePathname();
  return (
    <LanguageProvider>
    <ErrorBoundary>
    <LoadingProvider>
    <AuthProvider>
      <QueryProvider>
      <FiltersProvider>
        <ModalProvider>
          <TooltipProvider>
          {showsNavbar(pathname) && <Navbar />}
          <PageEntrance>{children}</PageEntrance>
          <GlobalSearch />
          <ServiceWorkerManager disabled={pwaDisabled} />
          <UpdateNotice />
          <OfflineNavigationGuard />
          <ConnectionBanner />
          <OfflineQueueSync />
          <ReleasePopup />
          <MapSelectorModal />
          <ToastContainer
            position="top-center"
            autoClose={4000}
            hideProgressBar={false}
            newestOnTop={false}
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
            theme="dark"
            toastClassName="text-sm sm:text-base"
            bodyClassName="text-sm sm:text-base"
          />
          </TooltipProvider>
        </ModalProvider>
      </FiltersProvider>
      </QueryProvider>
    </AuthProvider>
    </LoadingProvider>
    </ErrorBoundary>
    </LanguageProvider>
  );
}
