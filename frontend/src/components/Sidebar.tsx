'use client';

import {
  HomeIcon,
  BuildingStorefrontIcon,
  ChartBarIcon,
  GlobeAltIcon,
  RocketLaunchIcon,
  CloudArrowUpIcon,
  CpuChipIcon,
} from '@heroicons/react/24/outline';
import type { Stats } from '@/lib/api';

interface SystemStatus {
  offlineMode: boolean;
  aiProvider: string;
  hasGoogleMapsKey: boolean;
  hasYelpKey: boolean;
  deployProvider: string;
  hasDeploymentCredentials: boolean;
}

interface SidebarProps {
  currentView: string;
  onViewChange: (view: any) => void;
  stats: Stats | null;
  status: SystemStatus | null;
}

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: HomeIcon },
  { id: 'businesses', label: 'Businesses', icon: BuildingStorefrontIcon },
  { id: 'leads', label: 'Leads', icon: ChartBarIcon },
  { id: 'websites', label: 'Websites', icon: GlobeAltIcon },
  { id: 'deployments', label: 'Deployments', icon: RocketLaunchIcon },
  { id: 'ingestion', label: 'Data Ingestion', icon: CloudArrowUpIcon },
];

export default function Sidebar({ currentView, onViewChange, stats, status }: SidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 flex flex-col">
      {/* Logo */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
            <CpuChipIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-gray-900">Business Finder</h1>
            <p className="text-xs text-gray-500">AI Agent</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;

          let badge = null;
          if (stats) {
            if (item.id === 'businesses') badge = stats.totalBusinesses;
            if (item.id === 'leads') badge = stats.highPriorityLeads;
            if (item.id === 'websites') badge = stats.generatedWebsites;
            if (item.id === 'deployments') badge = stats.deployedWebsites;
          }

          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg transition-colors ${
                isActive
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className="w-5 h-5" />
                <span className="font-medium">{item.label}</span>
              </div>
              {badge !== null && badge > 0 && (
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-primary-200 text-primary-800' : 'bg-gray-200 text-gray-600'
                }`}>
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* System Status */}
      <div className="p-4 border-t border-gray-200">
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          System Status
        </h3>
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Mode</span>
            <span className={`font-medium ${status?.offlineMode ? 'text-amber-600' : 'text-green-600'}`}>
              {status?.offlineMode ? 'Offline' : 'Live'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600">AI Provider</span>
            <span className="font-medium text-gray-900 capitalize">
              {status?.aiProvider || 'N/A'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Deploy To</span>
            <span className="font-medium text-gray-900 capitalize">
              {status?.deployProvider || 'N/A'}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
