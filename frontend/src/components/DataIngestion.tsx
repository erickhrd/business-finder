'use client';

import { useState, useRef } from 'react';
import {
  CloudArrowUpIcon,
  MagnifyingGlassIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
} from '@heroicons/react/24/outline';

interface SystemStatus {
  offlineMode: boolean;
  aiProvider: string;
  hasGoogleMapsKey: boolean;
  hasYelpKey: boolean;
  deployProvider: string;
  hasDeploymentCredentials: boolean;
}

interface DataIngestionProps {
  onCSVUpload: (file: File) => Promise<void>;
  onAPIFetch: (query: string, location: string, source: string) => Promise<void>;
  loading: boolean;
  status: SystemStatus | null;
}

export default function DataIngestion({
  onCSVUpload,
  onAPIFetch,
  loading,
  status,
}: DataIngestionProps) {
  const [activeTab, setActiveTab] = useState<'csv' | 'api'>('csv');
  const [dragActive, setDragActive] = useState(false);
  const [query, setQuery] = useState('restaurants');
  const [location, setLocation] = useState('Brooklyn, NY');
  const [source, setSource] = useState('google');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        onCSVUpload(file);
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onCSVUpload(e.target.files[0]);
    }
  };

  const handleAPIFetch = (e: React.FormEvent) => {
    e.preventDefault();
    onAPIFetch(query, location, source);
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex space-x-4 border-b border-gray-200">
        <button
          onClick={() => setActiveTab('csv')}
          className={`pb-4 px-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'csv'
              ? 'border-primary-500 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center space-x-2">
            <DocumentTextIcon className="w-5 h-5" />
            <span>CSV Upload</span>
          </div>
        </button>
        <button
          onClick={() => setActiveTab('api')}
          className={`pb-4 px-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'api'
              ? 'border-primary-500 text-primary-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          <div className="flex items-center space-x-2">
            <MagnifyingGlassIcon className="w-5 h-5" />
            <span>API Fetch</span>
          </div>
        </button>
      </div>

      {/* CSV Upload Tab */}
      {activeTab === 'csv' && (
        <div className="space-y-6">
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-4">Upload Business Data</h3>

            {/* Upload Area */}
            <div
              className={`border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
                dragActive
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <CloudArrowUpIcon className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-lg font-medium text-gray-900 mb-2">
                Drop your CSV file here
              </p>
              <p className="text-sm text-gray-500 mb-4">or</p>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="btn btn-primary"
              >
                {loading ? (
                  <ArrowPathIcon className="w-5 h-5 animate-spin" />
                ) : (
                  'Browse Files'
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>

            {/* CSV Format Help */}
            <div className="mt-6 bg-gray-50 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Expected CSV Format</h4>
              <div className="overflow-x-auto">
                <table className="text-sm">
                  <thead>
                    <tr className="text-gray-600">
                      <th className="pr-4 text-left font-medium">business_name*</th>
                      <th className="pr-4 text-left font-medium">category</th>
                      <th className="pr-4 text-left font-medium">address*</th>
                      <th className="pr-4 text-left font-medium">website_url</th>
                      <th className="text-left font-medium">notes</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-500">
                    <tr>
                      <td className="pr-4">Joe's Pizza</td>
                      <td className="pr-4">Restaurant</td>
                      <td className="pr-4">123 Main St, NY</td>
                      <td className="pr-4">(optional)</td>
                      <td>(optional)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-500 mt-2">* Required fields</p>
            </div>
          </div>
        </div>
      )}

      {/* API Fetch Tab */}
      {activeTab === 'api' && (
        <div className="space-y-6">
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-4">Fetch from External APIs</h3>

            {/* API Status */}
            <div className="flex items-center space-x-4 mb-6">
              <div className="flex items-center space-x-2">
                {status?.hasGoogleMapsKey ? (
                  <CheckCircleIcon className="w-5 h-5 text-green-500" />
                ) : (
                  <ExclamationCircleIcon className="w-5 h-5 text-amber-500" />
                )}
                <span className="text-sm text-gray-600">Google Maps API</span>
              </div>
              <div className="flex items-center space-x-2">
                {status?.hasYelpKey ? (
                  <CheckCircleIcon className="w-5 h-5 text-green-500" />
                ) : (
                  <ExclamationCircleIcon className="w-5 h-5 text-amber-500" />
                )}
                <span className="text-sm text-gray-600">Yelp API</span>
              </div>
            </div>

            {status?.offlineMode && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
                <p className="text-sm text-amber-800">
                  <strong>Offline Mode:</strong> API keys not configured. Searches will return
                  mock data for demonstration purposes.
                </p>
              </div>
            )}

            <form onSubmit={handleAPIFetch} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Business Type
                </label>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., restaurants, barbershops, auto repair"
                  className="input"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Brooklyn, NY or 10001"
                  className="input"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Data Source
                </label>
                <div className="flex space-x-4">
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      value="google"
                      checked={source === 'google'}
                      onChange={(e) => setSource(e.target.value)}
                      className="text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-gray-700">Google Maps</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      value="yelp"
                      checked={source === 'yelp'}
                      onChange={(e) => setSource(e.target.value)}
                      className="text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-gray-700">Yelp</span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-full flex items-center justify-center space-x-2"
              >
                {loading ? (
                  <ArrowPathIcon className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <MagnifyingGlassIcon className="w-5 h-5" />
                    <span>Search Businesses</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Popular Searches */}
          <div className="card">
            <h4 className="font-medium text-gray-900 mb-4">Quick Searches</h4>
            <div className="flex flex-wrap gap-2">
              {[
                { query: 'barbershops', location: 'Brooklyn, NY' },
                { query: 'restaurants', location: 'Queens, NY' },
                { query: 'auto repair', location: 'Bronx, NY' },
                { query: 'nail salons', location: 'Manhattan, NY' },
                { query: 'pizza', location: 'Staten Island, NY' },
                { query: 'law offices', location: 'Manhattan, NY' },
              ].map((search) => (
                <button
                  key={`${search.query}-${search.location}`}
                  onClick={() => {
                    setQuery(search.query);
                    setLocation(search.location);
                  }}
                  className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-full text-sm hover:bg-gray-200 transition-colors"
                >
                  {search.query} in {search.location}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
