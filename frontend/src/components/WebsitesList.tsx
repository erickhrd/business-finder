'use client';

import { useState } from 'react';
import {
  EyeIcon,
  PencilIcon,
  RocketLaunchIcon,
  ArrowPathIcon,
  CodeBracketIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import {
  deployWebsite,
  updateWebsiteContent,
  regenerateWebsite,
  type Website,
  type Business,
  type Deployment,
  type WebsiteContent,
} from '@/lib/api';

interface WebsitesListProps {
  websites: Website[];
  businesses: Business[];
  deployments: Deployment[];
  onRefresh: () => void;
  showNotification: (type: 'success' | 'error', message: string) => void;
}

export default function WebsitesList({
  websites,
  businesses,
  deployments,
  onRefresh,
  showNotification,
}: WebsitesListProps) {
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState<Partial<WebsiteContent> | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const handleDeploy = async (businessId: string) => {
    setLoading(businessId);
    try {
      await deployWebsite(businessId);
      showNotification('success', 'Website deployed successfully');
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to deploy website');
    } finally {
      setLoading(null);
    }
  };

  const handleRegenerate = async (businessId: string) => {
    setLoading(businessId);
    try {
      await regenerateWebsite(businessId);
      showNotification('success', 'Website regenerated successfully');
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to regenerate website');
    } finally {
      setLoading(null);
    }
  };

  const startEdit = (website: Website) => {
    setEditId(website.businessId);
    setEditContent({
      heroTitle: website.content.heroTitle,
      heroSubtitle: website.content.heroSubtitle,
      ctaText: website.content.ctaText,
      aboutText: website.content.aboutText,
    });
  };

  const handleSaveEdit = async () => {
    if (!editId || !editContent) return;

    setLoading(editId);
    try {
      await updateWebsiteContent(editId, editContent);
      showNotification('success', 'Content updated successfully');
      setEditId(null);
      setEditContent(null);
      await onRefresh();
    } catch (error) {
      showNotification('error', 'Failed to update content');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Websites Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {websites.map((website) => {
          const business = businesses.find((b) => b.id === website.businessId);
          const deployment = deployments.find((d) => d.businessId === website.businessId);

          return (
            <div key={website.id} className="card">
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {website.content.heroTitle}
                  </h3>
                  <p className="text-sm text-gray-500">{website.content.heroSubtitle}</p>
                </div>
                {deployment ? (
                  <span className="badge badge-success">Deployed</span>
                ) : (
                  <span className="badge badge-warning">Ready</span>
                )}
              </div>

              {/* Content Preview */}
              <div className="bg-gray-50 rounded-lg p-4 mb-4">
                <div className="text-sm space-y-2">
                  <p>
                    <span className="font-medium text-gray-700">CTA:</span>{' '}
                    <span className="text-gray-600">{website.content.ctaText}</span>
                  </p>
                  <p>
                    <span className="font-medium text-gray-700">Sections:</span>{' '}
                    <span className="text-gray-600">
                      {website.content.sections.join(', ')}
                    </span>
                  </p>
                  <p>
                    <span className="font-medium text-gray-700">Services:</span>{' '}
                    <span className="text-gray-600">
                      {website.content.services.length} items
                    </span>
                  </p>
                </div>
              </div>

              {/* Deployment Info */}
              {deployment && (
                <div className="bg-green-50 rounded-lg p-4 mb-4">
                  <p className="text-sm font-medium text-green-800">Live at:</p>
                  <a
                    href={deployment.siteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-green-600 hover:underline break-all"
                  >
                    {deployment.siteUrl}
                  </a>
                  {deployment.isMock && (
                    <p className="text-xs text-green-600 mt-1">
                      (Demo mode - local preview only)
                    </p>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center space-x-2 pt-4 border-t border-gray-200">
                <button
                  onClick={() => setPreviewId(website.businessId)}
                  className="btn btn-secondary btn-sm flex items-center space-x-1"
                >
                  <EyeIcon className="w-4 h-4" />
                  <span>Preview</span>
                </button>
                <button
                  onClick={() => startEdit(website)}
                  className="btn btn-secondary btn-sm flex items-center space-x-1"
                >
                  <PencilIcon className="w-4 h-4" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={() => handleRegenerate(website.businessId)}
                  disabled={loading === website.businessId}
                  className="btn btn-secondary btn-sm flex items-center space-x-1"
                >
                  {loading === website.businessId ? (
                    <ArrowPathIcon className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CodeBracketIcon className="w-4 h-4" />
                      <span>Regenerate</span>
                    </>
                  )}
                </button>
                {!deployment && (
                  <button
                    onClick={() => handleDeploy(website.businessId)}
                    disabled={loading === website.businessId}
                    className="btn btn-primary btn-sm flex items-center space-x-1 ml-auto"
                  >
                    {loading === website.businessId ? (
                      <ArrowPathIcon className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <RocketLaunchIcon className="w-4 h-4" />
                        <span>Deploy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {websites.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          No websites generated yet. Generate websites from the Leads page.
        </div>
      )}

      {/* Preview Modal */}
      {previewId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Website Preview</h3>
              <button
                onClick={() => setPreviewId(null)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="h-[70vh]">
              <iframe
                src={`/generated-sites/${previewId}/index.html`}
                className="w-full h-full border-0"
                title="Website Preview"
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editId && editContent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900">Edit Website Content</h3>
              <button
                onClick={() => {
                  setEditId(null);
                  setEditContent(null);
                }}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hero Title
                </label>
                <input
                  type="text"
                  value={editContent.heroTitle || ''}
                  onChange={(e) =>
                    setEditContent({ ...editContent, heroTitle: e.target.value })
                  }
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hero Subtitle
                </label>
                <input
                  type="text"
                  value={editContent.heroSubtitle || ''}
                  onChange={(e) =>
                    setEditContent({ ...editContent, heroSubtitle: e.target.value })
                  }
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  CTA Text
                </label>
                <input
                  type="text"
                  value={editContent.ctaText || ''}
                  onChange={(e) =>
                    setEditContent({ ...editContent, ctaText: e.target.value })
                  }
                  className="input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  About Text
                </label>
                <textarea
                  rows={4}
                  value={editContent.aboutText || ''}
                  onChange={(e) =>
                    setEditContent({ ...editContent, aboutText: e.target.value })
                  }
                  className="input"
                />
              </div>
            </div>
            <div className="flex items-center justify-end space-x-3 p-4 border-t border-gray-200">
              <button
                onClick={() => {
                  setEditId(null);
                  setEditContent(null);
                }}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={loading === editId}
                className="btn btn-primary"
              >
                {loading === editId ? (
                  <ArrowPathIcon className="w-5 h-5 animate-spin" />
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
