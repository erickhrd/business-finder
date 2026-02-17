'use client';

import { useState } from 'react';
import {
  MagnifyingGlassIcon,
  GlobeAltIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  XCircleIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';
import { generateWebsite, selectForWebsite, type Evaluation, type Website } from '@/lib/api';

interface LeadsListProps {
  leads: Evaluation[];
  websites: Website[];
  onRefresh: () => void;
  showNotification: (type: 'success' | 'error', message: string) => void;
}

export default function LeadsList({ leads, websites, onRefresh, showNotification }: LeadsListProps) {
  const [search, setSearch] = useState('');
  const [minScore, setMinScore] = useState(0.5);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.name.toLowerCase().includes(search.toLowerCase()) ||
      lead.businessCategory.toLowerCase().includes(search.toLowerCase());
    const matchesScore = lead.priorityScore >= minScore;
    return matchesSearch && matchesScore;
  });

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const selectAll = () => {
    const selectableIds = filteredLeads
      .filter((l) => !websites.find((w) => w.businessId === l.businessId))
      .map((l) => l.businessId);
    setSelectedIds(new Set(selectableIds));
  };

  const handleGenerate = async (businessId: string) => {
    setLoading(businessId);
    try {
      await generateWebsite(businessId);
      showNotification('success', 'Website generated successfully');
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to generate website');
    } finally {
      setLoading(null);
    }
  };

  const handleBatchGenerate = async () => {
    if (selectedIds.size === 0) return;

    setLoading('batch');
    try {
      await selectForWebsite(Array.from(selectedIds));
      for (const id of selectedIds) {
        await generateWebsite(id);
      }
      showNotification('success', `Generated ${selectedIds.size} websites`);
      setSelectedIds(new Set());
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to generate websites');
    } finally {
      setLoading(null);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 0.7) return 'bg-green-500';
    if (score >= 0.4) return 'bg-yellow-500';
    return 'bg-gray-400';
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search leads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10 w-64"
            />
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-sm text-gray-600">Min Score:</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={minScore}
              onChange={(e) => setMinScore(parseFloat(e.target.value))}
              className="w-24"
            />
            <span className="text-sm font-medium w-12">{(minScore * 100).toFixed(0)}%</span>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button onClick={selectAll} className="btn btn-secondary btn-sm">
            Select All
          </button>
          <button
            onClick={handleBatchGenerate}
            disabled={selectedIds.size === 0 || loading === 'batch'}
            className="btn btn-success btn-sm flex items-center space-x-2"
          >
            {loading === 'batch' ? (
              <ArrowPathIcon className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <GlobeAltIcon className="w-4 h-4" />
                <span>Generate ({selectedIds.size})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Leads Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredLeads.map((lead) => {
          const hasWebsite = websites.find((w) => w.businessId === lead.businessId);
          const isSelected = selectedIds.has(lead.businessId);
          const isExpanded = expandedId === lead.id;

          return (
            <div
              key={lead.id}
              className={`card transition-all cursor-pointer ${
                isSelected ? 'ring-2 ring-primary-500' : ''
              } ${hasWebsite ? 'opacity-75' : ''}`}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1" onClick={() => setExpandedId(isExpanded ? null : lead.id)}>
                  <h3 className="font-semibold text-gray-900">{lead.name}</h3>
                  <p className="text-sm text-gray-500">{lead.businessCategory}</p>
                </div>
                {!hasWebsite && (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(lead.businessId)}
                    className="w-5 h-5 text-primary-600 rounded border-gray-300 focus:ring-primary-500"
                    onClick={(e) => e.stopPropagation()}
                  />
                )}
              </div>

              {/* Score */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-gray-500">Priority Score</span>
                  <span className="text-sm font-bold text-gray-900">
                    {(lead.priorityScore * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${getScoreColor(lead.priorityScore)}`}
                    style={{ width: `${lead.priorityScore * 100}%` }}
                  />
                </div>
              </div>

              {/* Website Status */}
              <div className="flex items-center space-x-2 mb-4 text-sm">
                {lead.websiteExists ? (
                  lead.websiteOutdated ? (
                    <>
                      <XCircleIcon className="w-4 h-4 text-red-500" />
                      <span className="text-red-600">Outdated website</span>
                    </>
                  ) : (
                    <>
                      <CheckCircleIcon className="w-4 h-4 text-green-500" />
                      <span className="text-green-600">Modern website</span>
                    </>
                  )
                ) : (
                  <>
                    <XCircleIcon className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">No website</span>
                  </>
                )}
              </div>

              {/* Recommendation */}
              <p className="text-sm text-gray-600 mb-4 line-clamp-2">{lead.recommendedAction}</p>

              {/* Expanded Details */}
              {isExpanded && lead.reasoning && (
                <div className="border-t border-gray-200 pt-4 mt-2 space-y-3">
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase">Factors</p>
                    <ul className="mt-1 space-y-1">
                      {lead.reasoning.factors?.map((factor, i) => (
                        <li key={i} className="text-sm text-gray-600 flex items-start space-x-2">
                          <InformationCircleIcon className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                          <span>{factor}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {lead.reasoning.websiteAnalysis && (
                    <div>
                      <p className="text-xs font-medium text-gray-500 uppercase">Website Analysis</p>
                      <div className="mt-1 grid grid-cols-2 gap-2 text-sm">
                        <div className="flex items-center space-x-1">
                          {lead.reasoning.websiteAnalysis.hasHttps ? (
                            <CheckCircleIcon className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircleIcon className="w-4 h-4 text-red-500" />
                          )}
                          <span>HTTPS</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          {lead.reasoning.websiteAnalysis.isMobileFriendly ? (
                            <CheckCircleIcon className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircleIcon className="w-4 h-4 text-red-500" />
                          )}
                          <span>Mobile</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          {lead.reasoning.websiteAnalysis.hasClearCTA ? (
                            <CheckCircleIcon className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircleIcon className="w-4 h-4 text-red-500" />
                          )}
                          <span>CTA</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          {lead.reasoning.websiteAnalysis.hasContactInfo ? (
                            <CheckCircleIcon className="w-4 h-4 text-green-500" />
                          ) : (
                            <XCircleIcon className="w-4 h-4 text-red-500" />
                          )}
                          <span>Contact</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action */}
              <div className="pt-4 border-t border-gray-200">
                {hasWebsite ? (
                  <span className="badge badge-success">Website Generated</span>
                ) : (
                  <button
                    onClick={() => handleGenerate(lead.businessId)}
                    disabled={loading === lead.businessId}
                    className="btn btn-primary btn-sm w-full flex items-center justify-center space-x-2"
                  >
                    {loading === lead.businessId ? (
                      <ArrowPathIcon className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <GlobeAltIcon className="w-4 h-4" />
                        <span>Generate Website</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredLeads.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          No leads match your criteria. Try adjusting the minimum score filter.
        </div>
      )}

      {/* Summary */}
      <div className="text-sm text-gray-500">
        Showing {filteredLeads.length} leads with score ≥ {(minScore * 100).toFixed(0)}%
      </div>
    </div>
  );
}
