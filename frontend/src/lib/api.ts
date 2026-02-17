import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Types
export interface Business {
  id: string;
  name: string;
  category: string;
  address: string;
  phone?: string;
  websiteUrl?: string;
  notes?: string;
  status: 'pending' | 'evaluated' | 'website_generated' | 'deployed';
  priorityScore?: number;
  selectedForWebsite?: boolean;
  source: string;
  createdAt: string;
  updatedAt: string;
}

export interface Evaluation {
  id: string;
  businessId: string;
  name: string;
  address: string;
  businessCategory: string;
  websiteExists: boolean;
  websiteOutdated: boolean | null;
  priorityScore: number;
  recommendedAction: string;
  reasoning?: {
    factors?: string[];
    websiteAnalysis?: {
      hasHttps: boolean;
      isMobileFriendly: boolean;
      hasClearCTA: boolean;
      hasContactInfo: boolean;
      designAge: string;
    };
  };
  evaluatedAt: string;
  business?: Business;
}

export interface Website {
  id: string;
  businessId: string;
  content: WebsiteContent;
  sourceCode?: string;
  templateUsed: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteContent {
  heroTitle: string;
  heroSubtitle: string;
  sections: string[];
  ctaText: string;
  aboutText: string;
  services: Array<{
    name: string;
    price: string;
    description: string;
  }>;
  contactInfo: {
    phone: string;
    address: string;
    hours: string;
  };
  reviews: Array<{
    author: string;
    rating: number;
    text: string;
  }>;
}

export interface Deployment {
  id: string;
  businessId: string;
  siteUrl: string;
  repoUrl?: string;
  provider: string;
  status: string;
  isMock?: boolean;
  previewUrl?: string;
  lastDeployed: string;
  deploymentLog?: string[];
}

export interface Stats {
  totalBusinesses: number;
  evaluatedBusinesses: number;
  generatedWebsites: number;
  deployedWebsites: number;
  pendingEvaluation: number;
  highPriorityLeads: number;
}

// API Functions

// Health & Status
export async function getHealth() {
  const response = await api.get('/health');
  return response.data;
}

export async function getStatus() {
  const response = await api.get('/status');
  return response.data;
}

// Businesses
export async function getBusinesses(): Promise<{ data: Business[]; count: number }> {
  const response = await api.get('/businesses');
  return response.data;
}

export async function getBusiness(id: string): Promise<{ data: Business }> {
  const response = await api.get(`/businesses/${id}`);
  return response.data;
}

export async function getStats(): Promise<{ data: Stats }> {
  const response = await api.get('/businesses/stats');
  return response.data;
}

export async function createBusiness(business: Partial<Business>): Promise<{ data: Business }> {
  const response = await api.post('/businesses', business);
  return response.data;
}

export async function uploadCSV(file: File): Promise<{ data: Business[]; count: number }> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post('/businesses/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function fetchFromAPI(query: string, location: string, source: string = 'google'): Promise<{ data: Business[]; added: number }> {
  const response = await api.post('/businesses/fetch', { query, location, source });
  return response.data;
}

export async function deleteBusiness(id: string): Promise<void> {
  await api.delete(`/businesses/${id}`);
}

// Evaluations
export async function getEvaluations(): Promise<{ data: Evaluation[]; count: number }> {
  const response = await api.get('/evaluation');
  return response.data;
}

export async function getEvaluation(businessId: string): Promise<{ data: Evaluation }> {
  const response = await api.get(`/evaluation/${businessId}`);
  return response.data;
}

export async function getPrioritizedLeads(minScore: number = 0): Promise<{ data: Evaluation[]; count: number }> {
  const response = await api.get('/evaluation/prioritized', { params: { minScore } });
  return response.data;
}

export async function evaluateBusiness(businessId: string): Promise<{ data: Evaluation; agentOutput: any }> {
  const response = await api.post('/evaluation/evaluate', { businessId });
  return response.data;
}

export async function evaluateBatch(businessIds?: string[]): Promise<{ data: Evaluation[]; evaluated: number; failed: number }> {
  const response = await api.post('/evaluation/evaluate-batch', { businessIds });
  return response.data;
}

export async function selectForWebsite(businessIds: string[]): Promise<{ data: Business[]; count: number }> {
  const response = await api.post('/evaluation/select', { businessIds });
  return response.data;
}

// Websites
export async function getWebsites(): Promise<{ data: Website[]; count: number }> {
  const response = await api.get('/websites');
  return response.data;
}

export async function getWebsite(businessId: string): Promise<{ data: Website & { files?: { html: string; previewPath: string } } }> {
  const response = await api.get(`/websites/${businessId}`);
  return response.data;
}

export async function generateWebsite(businessId: string): Promise<{ data: Website; previewUrl: string }> {
  const response = await api.post('/websites/generate', { businessId });
  return response.data;
}

export async function generateWebsiteBatch(businessIds: string[]): Promise<{ data: Website[]; generated: number; failed: number }> {
  const response = await api.post('/websites/generate-batch', { businessIds });
  return response.data;
}

export async function updateWebsiteContent(businessId: string, content: Partial<WebsiteContent>): Promise<{ data: Website }> {
  const response = await api.put(`/websites/${businessId}/content`, content);
  return response.data;
}

export async function regenerateWebsite(businessId: string): Promise<{ data: Website; previewUrl: string }> {
  const response = await api.post(`/websites/${businessId}/regenerate`);
  return response.data;
}

// Deployments
export async function getDeployments(): Promise<{ data: Deployment[]; count: number }> {
  const response = await api.get('/deployment');
  return response.data;
}

export async function getDeployment(businessId: string): Promise<{ data: Deployment }> {
  const response = await api.get(`/deployment/${businessId}`);
  return response.data;
}

export async function deployWebsite(businessId: string): Promise<{ data: Deployment; message: string }> {
  const response = await api.post('/deployment/deploy', { businessId });
  return response.data;
}

export async function deployBatch(businessIds: string[]): Promise<{ data: Deployment[]; deployed: number; failed: number }> {
  const response = await api.post('/deployment/deploy-batch', { businessIds });
  return response.data;
}

export async function redeployWebsite(businessId: string): Promise<{ data: Deployment }> {
  const response = await api.post(`/deployment/${businessId}/redeploy`);
  return response.data;
}

export async function getDeploymentStatus(businessId: string): Promise<{ data: Deployment & { healthy: boolean } }> {
  const response = await api.get(`/deployment/${businessId}/status`);
  return response.data;
}

export default api;
