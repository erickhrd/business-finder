'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  getBusinesses,
  getStats,
  getStatus,
  getPrioritizedLeads,
  getWebsites,
  getDeployments,
  evaluateBatch,
  generateWebsiteBatch,
  deployBatch,
  uploadCSV,
  fetchFromAPI,
  type Business,
  type Evaluation,
  type Website,
  type Deployment,
  type Stats,
} from '@/lib/api';
import Sidebar from '@/components/Sidebar';
import Dashboard from '@/components/Dashboard';
import BusinessList from '@/components/BusinessList';
import LeadsList from '@/components/LeadsList';
import WebsitesList from '@/components/WebsitesList';
import DeploymentsList from '@/components/DeploymentsList';
import DataIngestion from '@/components/DataIngestion';

type View = 'dashboard' | 'businesses' | 'leads' | 'websites' | 'deployments' | 'ingestion';

interface SystemStatus {
  offlineMode: boolean;
  aiProvider: string;
  hasGoogleMapsKey: boolean;
  hasYelpKey: boolean;
  deployProvider: string;
  hasDeploymentCredentials: boolean;
}

export default function Home() {
  const [view, setView] = useState<View>('dashboard');
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [leads, setLeads] = useState<Evaluation[]>([]);
  const [websites, setWebsites] = useState<Website[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const loadData = useCallback(async () => {
    try {
      const [
        businessesRes,
        statsRes,
        statusRes,
        leadsRes,
        websitesRes,
        deploymentsRes,
      ] = await Promise.all([
        getBusinesses(),
        getStats(),
        getStatus(),
        getPrioritizedLeads(),
        getWebsites(),
        getDeployments(),
      ]);

      setBusinesses(businessesRes.data);
      setStats(statsRes.data);
      setStatus(statusRes);
      setLeads(leadsRes.data);
      setWebsites(websitesRes.data);
      setDeployments(deploymentsRes.data);
    } catch (error) {
      console.error('Failed to load data:', error);
      showNotification('error', 'Failed to load data from server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEvaluateAll = async () => {
    setActionLoading(true);
    try {
      const pendingIds = businesses
        .filter(b => b.status === 'pending')
        .map(b => b.id);

      if (pendingIds.length === 0) {
        showNotification('error', 'No pending businesses to evaluate');
        return;
      }

      const result = await evaluateBatch(pendingIds);
      showNotification('success', `Evaluated ${result.evaluated} businesses`);
      await loadData();
    } catch (error) {
      showNotification('error', 'Failed to evaluate businesses');
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateAll = async () => {
    setActionLoading(true);
    try {
      const highPriorityIds = leads
        .filter(l => l.priorityScore >= 0.5 && !websites.find(w => w.businessId === l.businessId))
        .map(l => l.businessId);

      if (highPriorityIds.length === 0) {
        showNotification('error', 'No leads ready for website generation');
        return;
      }

      const result = await generateWebsiteBatch(highPriorityIds);
      showNotification('success', `Generated ${result.generated} websites`);
      await loadData();
    } catch (error) {
      showNotification('error', 'Failed to generate websites');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeployAll = async () => {
    setActionLoading(true);
    try {
      const websiteIds = websites
        .filter(w => !deployments.find(d => d.businessId === w.businessId))
        .map(w => w.businessId);

      if (websiteIds.length === 0) {
        showNotification('error', 'No websites ready for deployment');
        return;
      }

      const result = await deployBatch(websiteIds);
      showNotification('success', `Deployed ${result.deployed} websites`);
      await loadData();
    } catch (error) {
      showNotification('error', 'Failed to deploy websites');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCSVUpload = async (file: File) => {
    setActionLoading(true);
    try {
      const result = await uploadCSV(file);
      showNotification('success', `Uploaded ${result.count} businesses`);
      await loadData();
    } catch (error) {
      showNotification('error', 'Failed to upload CSV');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAPIFetch = async (query: string, location: string, source: string) => {
    setActionLoading(true);
    try {
      const result = await fetchFromAPI(query, location, source);
      showNotification('success', `Added ${result.added} new businesses`);
      await loadData();
    } catch (error) {
      showNotification('error', 'Failed to fetch from API');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="loading-spinner w-12 h-12 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading Business Finder AI Agent...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar
        currentView={view}
        onViewChange={setView}
        stats={stats}
        status={status}
      />

      <main className="flex-1 p-8 ml-64">
        {/* Notification */}
        {notification && (
          <div
            className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-lg ${
              notification.type === 'success' ? 'bg-green-500' : 'bg-red-500'
            } text-white`}
          >
            {notification.message}
          </div>
        )}

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            {view === 'dashboard' && 'Dashboard'}
            {view === 'businesses' && 'All Businesses'}
            {view === 'leads' && 'Prioritized Leads'}
            {view === 'websites' && 'Generated Websites'}
            {view === 'deployments' && 'Deployments'}
            {view === 'ingestion' && 'Data Ingestion'}
          </h1>
          {status?.offlineMode && (
            <p className="text-sm text-amber-600 mt-1">
              Running in offline mode with seed data
            </p>
          )}
        </div>

        {/* Content */}
        {view === 'dashboard' && (
          <Dashboard
            stats={stats}
            businesses={businesses}
            leads={leads}
            websites={websites}
            deployments={deployments}
            onEvaluateAll={handleEvaluateAll}
            onGenerateAll={handleGenerateAll}
            onDeployAll={handleDeployAll}
            actionLoading={actionLoading}
          />
        )}

        {view === 'businesses' && (
          <BusinessList
            businesses={businesses}
            onRefresh={loadData}
            showNotification={showNotification}
          />
        )}

        {view === 'leads' && (
          <LeadsList
            leads={leads}
            websites={websites}
            onRefresh={loadData}
            showNotification={showNotification}
          />
        )}

        {view === 'websites' && (
          <WebsitesList
            websites={websites}
            businesses={businesses}
            deployments={deployments}
            onRefresh={loadData}
            showNotification={showNotification}
          />
        )}

        {view === 'deployments' && (
          <DeploymentsList
            deployments={deployments}
            businesses={businesses}
            onRefresh={loadData}
            showNotification={showNotification}
          />
        )}

        {view === 'ingestion' && (
          <DataIngestion
            onCSVUpload={handleCSVUpload}
            onAPIFetch={handleAPIFetch}
            loading={actionLoading}
            status={status}
          />
        )}
      </main>
    </div>
  );
}
