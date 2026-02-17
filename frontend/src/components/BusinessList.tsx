'use client';

import { useState } from 'react';
import {
  MagnifyingGlassIcon,
  TrashIcon,
  PlayIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/24/outline';
import { evaluateBusiness, deleteBusiness, type Business } from '@/lib/api';

interface BusinessListProps {
  businesses: Business[];
  onRefresh: () => void;
  showNotification: (type: 'success' | 'error', message: string) => void;
}

export default function BusinessList({ businesses, onRefresh, showNotification }: BusinessListProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const filteredBusinesses = businesses.filter((b) => {
    const matchesSearch =
      b.name.toLowerCase().includes(search.toLowerCase()) ||
      b.category.toLowerCase().includes(search.toLowerCase()) ||
      b.address.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || b.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleEvaluate = async (businessId: string) => {
    setLoading(businessId);
    try {
      await evaluateBusiness(businessId);
      showNotification('success', 'Business evaluated successfully');
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to evaluate business');
    } finally {
      setLoading(null);
    }
  };

  const handleDelete = async (businessId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    setLoading(businessId);
    try {
      await deleteBusiness(businessId);
      showNotification('success', 'Business deleted');
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to delete business');
    } finally {
      setLoading(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="badge badge-gray">Pending</span>;
      case 'evaluated':
        return <span className="badge badge-info">Evaluated</span>;
      case 'website_generated':
        return <span className="badge badge-warning">Generated</span>;
      case 'deployed':
        return <span className="badge badge-success">Deployed</span>;
      default:
        return <span className="badge badge-gray">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex items-center space-x-4">
        <div className="relative flex-1 max-w-md">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search businesses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input w-48"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="evaluated">Evaluated</option>
          <option value="website_generated">Generated</option>
          <option value="deployed">Deployed</option>
        </select>
      </div>

      {/* Business List */}
      <div className="card p-0 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Business</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Category</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Website</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
              <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Score</th>
              <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredBusinesses.map((business) => (
              <>
                <tr
                  key={business.id}
                  className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                  onClick={() => setExpandedId(expandedId === business.id ? null : business.id)}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center space-x-2">
                      {expandedId === business.id ? (
                        <ChevronUpIcon className="w-4 h-4 text-gray-400" />
                      ) : (
                        <ChevronDownIcon className="w-4 h-4 text-gray-400" />
                      )}
                      <div>
                        <p className="font-medium text-gray-900">{business.name}</p>
                        <p className="text-sm text-gray-500 truncate max-w-xs">{business.address}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">{business.category}</td>
                  <td className="py-3 px-4">
                    {business.websiteUrl ? (
                      <a
                        href={business.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary-600 hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        View
                      </a>
                    ) : (
                      <span className="text-sm text-gray-400">None</span>
                    )}
                  </td>
                  <td className="py-3 px-4">{getStatusBadge(business.status)}</td>
                  <td className="py-3 px-4">
                    {business.priorityScore !== undefined ? (
                      <span className="text-sm font-medium">
                        {(business.priorityScore * 100).toFixed(0)}%
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400">-</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div
                      className="flex items-center justify-end space-x-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {business.status === 'pending' && (
                        <button
                          onClick={() => handleEvaluate(business.id)}
                          disabled={loading === business.id}
                          className="btn btn-sm btn-primary"
                        >
                          {loading === business.id ? (
                            <ArrowPathIcon className="w-4 h-4 animate-spin" />
                          ) : (
                            <PlayIcon className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(business.id, business.name)}
                        disabled={loading === business.id}
                        className="btn btn-sm btn-danger"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                {expandedId === business.id && (
                  <tr className="bg-gray-50">
                    <td colSpan={6} className="px-4 py-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500">Phone</p>
                          <p className="font-medium">{business.phone || 'Not available'}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Source</p>
                          <p className="font-medium">{business.source}</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-gray-500">Notes</p>
                          <p className="font-medium">{business.notes || 'No notes'}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Created</p>
                          <p className="font-medium">
                            {new Date(business.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500">Last Updated</p>
                          <p className="font-medium">
                            {new Date(business.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
            {filteredBusinesses.length === 0 && (
              <tr>
                <td colSpan={6} className="py-12 text-center text-gray-500">
                  No businesses found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Summary */}
      <div className="text-sm text-gray-500">
        Showing {filteredBusinesses.length} of {businesses.length} businesses
      </div>
    </div>
  );
}
