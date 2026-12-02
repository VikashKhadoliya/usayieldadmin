import React from 'react';
import type { Metadata } from 'next';
import {
  isAdminAuthConfigured,
  isAdminAuthenticated,
  isUsingDevDefaultPassword,
} from '@/lib/admin-auth';
import { getAdminDashboardSnapshot } from '@/app/admin/actions';
import AdminLoginGate from '@/components/admin/AdminLoginGate';
import AdminDashboard from '@/components/admin/AdminDashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin CMS & Real-Time API Hub | USAYield',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return (
      <AdminLoginGate
        authConfigured={isAdminAuthConfigured()}
        devDefaultMode={isUsingDevDefaultPassword()}
      />
    );
  }

  const snapshot = await getAdminDashboardSnapshot();

  return <AdminDashboard initialSnapshot={snapshot} />;
}
