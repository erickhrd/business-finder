'use client';

import {
  BuildingStorefrontIcon,
  ChartBarIcon,
  GlobeAltIcon,
  RocketLaunchIcon,
  ArrowPathIcon,
  PlayIcon,
} from '@heroicons/react/24/outline';
import type { Stats, Business, Evaluation, Website, Deployment } from '@/lib/api';

interface DashboardProps {
  stats: Stats | null;
  businesses: Business[];
  leads: Evaluation[];
  websites: Website[];
  deployments: Deployment[];
  onEvaluateAll: () => void;
  onGenerateAll: () => void;
  onDeployAll: () => void;
  actionLoading: boolean;
}

export default function Dashboard({
  stats,
  businesses,
  leads,
  websites,
  deployments,
  onEvaluateAll,
  onGenerateAll,
  onDeployAll,
  actionLoading,
}: DashboardProps) {
  const statCards = [
    {
      label: 'Total Businesses',
      value: stats?.totalBusinesses || 0,
      icon: BuildingStorefrontIcon,
      color: 'bg-blue-500',
    },
    {
      label: 'Evaluated',
      value: stats?.evaluatedBusinesses || 0,
      icon: ChartBarIcon,
      color: 'bg-purple-500',
    },
    {
      label: 'Websites Generated',
      value: stats?.generatedWebsites || 0,
      icon: GlobeAltIcon,
      color: 'bg-green-500',
    },
    {
      label: 'Deployed',
      value: stats?.deployedWebsites || 0,
      icon: RocketLaunchIcon,
      color: 'bg-orange-500',
    },
  ];

  const pendingEvaluation = businesses.filter(b => b.status === 'pending').length;
  const readyForGeneration = leads.filter(
    l => l.priorityScore >= 0.5 && !websites.find(w => w.businessId === l.businessId)
  ).length;
  const readyForDeployment = websites.filter(
    w => !deployments.find(d => d.businessId === w.businessId)
  ).length;

  return (
    <div className="space-y-8">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.label}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
                </div>
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pipeline Status */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">Agent Pipeline</h2>
        <div className="flex items-center justify-between">
          {/* Step 1: Ingestion */}
          <div className="flex-1 text-center">
            <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center mx-auto mb-2">
              <BuildingStorefrontIcon className="w-6 h-6" />
            </div>
            <p className="font-medium text-gray-900">{stats?.totalBusinesses || 0}</p>
            <p className="text-sm text-gray-500">Ingested</p>
          </div>

          <div className="w-16 h-0.5 bg-gray-200"></div>

          {/* Step 2: Evaluation */}
          <div className="flex-1 text-center">
            <div className="w-12 h-12 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mx-auto mb-2">
              <ChartBarIcon className="w-6 h-6" />
            </div>
            <p className="font-medium text-gray-900">{stats?.evaluatedBusinesses || 0}</p>
            <p className="text-sm text-gray-500">Evaluated</p>
          </div>

          <div className="w-16 h-0.5 bg-gray-200"></div>

          {/* Step 3: Generation */}
          <div className="flex-1 text-center">
            <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-2">
              <GlobeAltIcon className="w-6 h-6" />
            </div>
            <p className="font-medium text-gray-900">{stats?.generatedWebsites || 0}</p>
            <p className="text-sm text-gray-500">Generated</p>
          </div>

          <div className="w-16 h-0.5 bg-gray-200"></div>

          {/* Step 4: Deployment */}
          <div className="flex-1 text-center">
            <div className="w-12 h-12 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center mx-auto mb-2">
              <RocketLaunchIcon className="w-6 h-6" />
            </div>
            <p className="font-medium text-gray-900">{stats?.deployedWebsites || 0}</p>
            <p className="text-sm text-gray-500">Deployed</p>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Evaluate Action */}
        <div className="card">
          <h3 className="font-semibold text-gray-900 mb-2">Evaluation Agent</h3>
          <p className="text-sm text-gray-500 mb-4">
            {pendingEvaluation > 0
              ? `${pendingEvaluation} businesses pending evaluation`
              : 'All businesses evaluated'}
          </p>
          <button
            onClick={onEvaluateAll}
            disabled={actionLoading || pendingEvaluation === 0}
            className="btn btn-primary w-full flex items-center justify-center space-x-2"
          >
            {actionLoading ? (
              <ArrowPathIcon className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <PlayIcon className="w-5 h-5" />
                <span>Run Evaluation</span>
              </>
            )}
          </button>
        </div>

        {/* Generate Action */}
        <div className="card">
          <h3 className="font-semibold text-gray-900 mb-2">Website Generation Agent</h3>
          <p className="text-sm text-gray-500 mb-4">
            {readyForGeneration > 0
              ? `${readyForGeneration} high-priority leads ready`
              : 'No leads ready for generation'}
          </p>
          <button
            onClick={onGenerateAll}
            disabled={actionLoading || readyForGeneration === 0}
            className="btn btn-success w-full flex items-center justify-center space-x-2"
          >
            {actionLoading ? (
              <ArrowPathIcon className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <GlobeAltIcon className="w-5 h-5" />
                <span>Generate Websites</span>
              </>
            )}
          </button>
        </div>

        {/* Deploy Action */}
        <div className="card">
          <h3 className="font-semibold text-gray-900 mb-2">Deployment Agent</h3>
          <p className="text-sm text-gray-500 mb-4">
            {readyForDeployment > 0
              ? `${readyForDeployment} websites ready to deploy`
              : 'All websites deployed'}
          </p>
          <button
            onClick={onDeployAll}
            disabled={actionLoading || readyForDeployment === 0}
            className="btn btn-primary w-full flex items-center justify-center space-x-2"
          >
            {actionLoading ? (
              <ArrowPathIcon className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <RocketLaunchIcon className="w-5 h-5" />
                <span>Deploy All</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* High Priority Leads Preview */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">High Priority Leads</h2>
          <span className="badge badge-success">{stats?.highPriorityLeads || 0} leads</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Business</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Category</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Score</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
              </tr>
            </thead>
            <tbody>
              {leads.slice(0, 5).map((lead) => (
                <tr key={lead.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <p className="font-medium text-gray-900">{lead.name}</p>
                    <p className="text-sm text-gray-500">{lead.address}</p>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">{lead.businessCategory}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center space-x-2">
                      <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            lead.priorityScore >= 0.7
                              ? 'bg-green-500'
                              : lead.priorityScore >= 0.4
                              ? 'bg-yellow-500'
                              : 'bg-gray-400'
                          }`}
                          style={{ width: `${lead.priorityScore * 100}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-gray-900">
                        {(lead.priorityScore * 100).toFixed(0)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {deployments.find(d => d.businessId === lead.businessId) ? (
                      <span className="badge badge-success">Deployed</span>
                    ) : websites.find(w => w.businessId === lead.businessId) ? (
                      <span className="badge badge-info">Generated</span>
                    ) : (
                      <span className="badge badge-warning">Ready</span>
                    )}
                  </td>
                </tr>
              ))}
              {leads.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-gray-500">
                    No leads yet. Evaluate businesses to generate leads.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
