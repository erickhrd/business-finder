import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { createLogger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logger = createLogger('Database');

// In-memory database with JSON persistence
let db = {
  businesses: [],
  evaluations: [],
  websites: [],
  deployments: [],
  workflowLogs: []
};

const DB_PATH = process.env.JSON_STORAGE_PATH || path.join(__dirname, 'db.json');

// Initialize database
export async function initializeDatabase() {
  try {
    // Ensure data directory exists
    await fs.mkdir(path.dirname(DB_PATH), { recursive: true });

    // Try to load existing data
    try {
      const data = await fs.readFile(DB_PATH, 'utf-8');
      db = JSON.parse(data);
      logger.info(`Loaded database with ${db.businesses.length} businesses`);
    } catch (err) {
      // File doesn't exist, load seed data
      logger.info('No existing database found, loading seed data...');
      await loadSeedData();
    }
  } catch (error) {
    logger.error('Failed to initialize database:', error);
    throw error;
  }
}

// Persist database to disk
async function persistDatabase() {
  try {
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2));
  } catch (error) {
    logger.error('Failed to persist database:', error);
    throw error;
  }
}

// Load seed data
async function loadSeedData() {
  const seedPath = path.join(__dirname, 'seed', 'seedData.json');
  try {
    const seedData = await fs.readFile(seedPath, 'utf-8');
    db = JSON.parse(seedData);
    await persistDatabase();
    logger.info('Seed data loaded successfully');
  } catch (error) {
    logger.warn('No seed data found, starting with empty database');
    await persistDatabase();
  }
}

// ============================================
// BUSINESS OPERATIONS
// ============================================

export async function getAllBusinesses() {
  return db.businesses;
}

export async function getBusinessById(id) {
  return db.businesses.find(b => b.id === id);
}

export async function createBusiness(businessData) {
  const business = {
    id: uuidv4(),
    ...businessData,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'pending'
  };
  db.businesses.push(business);
  await persistDatabase();
  return business;
}

export async function createManyBusinesses(businessesData) {
  const businesses = businessesData.map(data => ({
    id: uuidv4(),
    ...data,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'pending'
  }));
  db.businesses.push(...businesses);
  await persistDatabase();
  return businesses;
}

export async function updateBusiness(id, updates) {
  const index = db.businesses.findIndex(b => b.id === id);
  if (index === -1) return null;

  db.businesses[index] = {
    ...db.businesses[index],
    ...updates,
    updatedAt: new Date().toISOString()
  };
  await persistDatabase();
  return db.businesses[index];
}

export async function deleteBusiness(id) {
  const index = db.businesses.findIndex(b => b.id === id);
  if (index === -1) return false;

  db.businesses.splice(index, 1);
  await persistDatabase();
  return true;
}

// ============================================
// EVALUATION OPERATIONS
// ============================================

export async function saveEvaluation(evaluationData) {
  const existingIndex = db.evaluations.findIndex(e => e.businessId === evaluationData.businessId);

  const evaluation = {
    id: existingIndex >= 0 ? db.evaluations[existingIndex].id : uuidv4(),
    ...evaluationData,
    evaluatedAt: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    db.evaluations[existingIndex] = evaluation;
  } else {
    db.evaluations.push(evaluation);
  }

  // Update business status
  await updateBusiness(evaluationData.businessId, {
    status: 'evaluated',
    priorityScore: evaluationData.priorityScore
  });

  await persistDatabase();
  return evaluation;
}

export async function getEvaluationByBusinessId(businessId) {
  return db.evaluations.find(e => e.businessId === businessId);
}

export async function getAllEvaluations() {
  return db.evaluations;
}

export async function getPrioritizedLeads() {
  // Get evaluations with business details, sorted by priority score
  const evaluationsWithBusiness = await Promise.all(
    db.evaluations.map(async (evaluation) => {
      const business = await getBusinessById(evaluation.businessId);
      return {
        ...evaluation,
        business
      };
    })
  );

  return evaluationsWithBusiness
    .filter(e => e.business)
    .sort((a, b) => b.priorityScore - a.priorityScore);
}

// ============================================
// WEBSITE OPERATIONS
// ============================================

export async function saveWebsite(websiteData) {
  const existingIndex = db.websites.findIndex(w => w.businessId === websiteData.businessId);

  const website = {
    id: existingIndex >= 0 ? db.websites[existingIndex].id : uuidv4(),
    ...websiteData,
    createdAt: existingIndex >= 0 ? db.websites[existingIndex].createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    db.websites[existingIndex] = website;
  } else {
    db.websites.push(website);
  }

  // Update business status
  await updateBusiness(websiteData.businessId, { status: 'website_generated' });

  await persistDatabase();
  return website;
}

export async function getWebsiteByBusinessId(businessId) {
  return db.websites.find(w => w.businessId === businessId);
}

export async function getAllWebsites() {
  return db.websites;
}

export async function updateWebsiteContent(businessId, content) {
  const index = db.websites.findIndex(w => w.businessId === businessId);
  if (index === -1) return null;

  db.websites[index].content = {
    ...db.websites[index].content,
    ...content
  };
  db.websites[index].updatedAt = new Date().toISOString();

  await persistDatabase();
  return db.websites[index];
}

// ============================================
// DEPLOYMENT OPERATIONS
// ============================================

export async function saveDeployment(deploymentData) {
  const existingIndex = db.deployments.findIndex(d => d.businessId === deploymentData.businessId);

  const deployment = {
    id: existingIndex >= 0 ? db.deployments[existingIndex].id : uuidv4(),
    ...deploymentData,
    lastDeployed: new Date().toISOString()
  };

  if (existingIndex >= 0) {
    db.deployments[existingIndex] = deployment;
  } else {
    db.deployments.push(deployment);
  }

  // Update business status
  await updateBusiness(deploymentData.businessId, { status: 'deployed' });

  await persistDatabase();
  return deployment;
}

export async function getDeploymentByBusinessId(businessId) {
  return db.deployments.find(d => d.businessId === businessId);
}

export async function getAllDeployments() {
  return db.deployments;
}

// ============================================
// WORKFLOW LOG OPERATIONS
// ============================================

export async function logWorkflowStep(businessId, step, data) {
  const log = {
    id: uuidv4(),
    businessId,
    step,
    data,
    timestamp: new Date().toISOString()
  };
  db.workflowLogs.push(log);
  await persistDatabase();
  return log;
}

export async function getWorkflowLogsByBusinessId(businessId) {
  return db.workflowLogs.filter(l => l.businessId === businessId);
}

// ============================================
// UTILITY OPERATIONS
// ============================================

export async function resetDatabase() {
  db = {
    businesses: [],
    evaluations: [],
    websites: [],
    deployments: [],
    workflowLogs: []
  };
  await loadSeedData();
  return true;
}

export async function getStats() {
  return {
    totalBusinesses: db.businesses.length,
    evaluatedBusinesses: db.evaluations.length,
    generatedWebsites: db.websites.length,
    deployedWebsites: db.deployments.length,
    pendingEvaluation: db.businesses.filter(b => b.status === 'pending').length,
    highPriorityLeads: db.evaluations.filter(e => e.priorityScore >= 0.7).length
  };
}
