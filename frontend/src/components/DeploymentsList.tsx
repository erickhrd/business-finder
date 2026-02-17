'use client';

import { useState } from 'react';
import {
  ArrowTopRightOnSquareIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import { redeployWebsite, getDeploymentStatus, type Deployment, type Business } from '@/lib/api';

interface DeploymentsListProps {
  deployments: Deployment[];
  businesses: Business[];
  onRefresh: () => void;
  showNotification: (type: 'success' | 'error', message: string) => void;
}

export default function DeploymentsList({
  deployments,
  businesses,
  onRefresh,
  showNotification,
}: DeploymentsListProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [statusChecking, setStatusChecking] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handleRedeploy = async (businessId: string) => {
    setLoading(businessId);
    try {
      await redeployWebsite(businessId);
      showNotification('success', 'Website redeployed successfully');
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to redeploy website');
    } finally {
      setLoading(null);
    }
  };

  const handleCheckStatus = async (businessId: string) => {
    setStatusChecking(businessId);
    try {
      const result = await getDeploymentStatus(businessId);
      if (result.data.healthy) {
        showNotification('success', 'Site is healthy and accessible');
      } else {
        showNotification('error', 'Site may be experiencing issues');
      }
    } catch (error) {
      showNotification('error', 'Failed to check status');
    } finally {
      setStatusChecking(null);
    }
  };

  const getStatusIcon = (deployment: Deployment) => {
    if (deployment.status === 'deployed') {
      return <CheckCircleIcon className="w-5 h-5 text-green-500" />;
    }
    if (deployment.status === 'pending' || deployment.status === 'building') {
      return <ClockIcon className="w-5 h-5 text-yellow-500" />;
    }
    return <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />;
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <p className="text-sm text-gray-500">Total Deployed</p>
          <p className="text-3xl font-bold text-gray-900">{deployments.length}</p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-500">Demo Mode</p>
          <p className="text-3xl font-bold text-gray-900">
            {deployments.filter((d) => d.isMock).length}
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-500">Live Sites</p>
          <p className="text-3xl font-bold text-gray-900">
            {deployments.filter((d) => !d.isMock).length}
          </p>
        </div>
      </div>

      {/* Deployments Table */}
      <div className="card p-0 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Business</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">URL</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Provider</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Last Deployed</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody>
            {deployments.map((deployment) => {
              const business = businesses.find((b) => b.id === deployment.businessId);
              const isExpanded = expandedId === deployment.id;

              return (
                <>
                  <tr
                    key={deployment.id}
                    className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : deployment.id)}
                  >
                    <td className="py-3 px-4">
                      <p className="font-medium text-gray-900">
                        {business?.name || 'Unknown Business'}
                      </p>
                      <p className="text-sm text-gray-500">
                        {business?.category}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <a
                        href={deployment.siteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary-600 hover:underline flex items-center space-x-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="truncate max-w-xs">{deployment.siteUrl}</span>
                        <ArrowTopRightOnSquareIcon className="w-4 h-4 flex-shrink-0" />
                      </a>
                      {deployment.isMock && (
                        <span className="text-xs text-amber-600">(Demo mode)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600 capitalize">
                      {deployment.provider}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(deployment)}
                        <span className="text-sm text-gray-600 capitalize">
                          {deployment.status}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {new Date(deployment.lastDeployed).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div
                        className="flex items-center justify-end space-x-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleCheckStatus(deployment.businessId)}
                          disabled={statusChecking === deployment.businessId}
                          className="btn btn-secondary btn-sm"
                        >
                          {statusChecking === deployment.businessId ? (
                            <ArrowPathIcon className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircleIcon className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => handleRedeploy(deployment.businessId)}
                          disabled={loading === deployment.businessId}
                          className="btn btn-primary btn-sm"
                        >
                          {loading === deployment.businessId ? (
                            <ArrowPathIcon className="w-4 h-4 animate-spin" />
                          ) : (
                            <ArrowPathIcon className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {isExpanded && deployment.deploymentLog && (
                    <tr className="bg-gray-50">
                      <td colSpan={6} className="px-4 py-4">
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-gray-700">Deployment Log</p>
                          <div className="bg-gray-900 rounded-lg p-4 text-sm font-mono text-green-400 space-y-1">
                            {deployment.deploymentLog.map((log, i) => (
                              <p key={i}>$ {log}</p>
                            ))}
                          </div>
                          {deployment.previewUrl && (
                            <div className="mt-4">
                              <p className="text-sm font-medium text-gray-700 mb-2">Local Preview</p>
                              <a
                                href={deployment.previewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary-600 hover:underline text-sm"
                              >
                                {deployment.previewUrl}
                              </a>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>

        {deployments.length === 0 && (
          <div className="py-12 text-center text-gray-500">
            No deployments yet. Deploy generated websites from the Websites page.
          </div>
        )}
      </div>
    </div>
  );
}
