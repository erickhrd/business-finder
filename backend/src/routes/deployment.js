import express from 'express';
import { createLogger } from '../utils/logger.js';
import {
  getBusinessById,
  getWebsiteByBusinessId,
  saveDeployment,
  getDeploymentByBusinessId,
  getAllDeployments,
  logWorkflowStep
} from '../data/database.js';
import {
  deployWebsite,
  redeployWebsite,
  checkDeploymentStatus,
  getGeneratedWebsite
} from '../services/deploymentService.js';

const router = express.Router();
const logger = createLogger('DeploymentRoutes');

// GET /api/deployment - Get all deployments
router.get('/', async (req, res) => {
  try {
    const deployments = await getAllDeployments();
    res.json({ success: true, data: deployments, count: deployments.length });
  } catch (error) {
    logger.error('Failed to get deployments:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/deployment/:businessId - Get deployment for specific business
router.get('/:businessId', async (req, res) => {
  try {
    const deployment = await getDeploymentByBusinessId(req.params.businessId);
    if (!deployment) {
      return res.status(404).json({
        success: false,
        error: 'No deployment found for this business'
      });
    }
    res.json({ success: true, data: deployment });
  } catch (error) {
    logger.error('Failed to get deployment:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/deployment/deploy - Deploy website for a business
router.post('/deploy', async (req, res) => {
  try {
    const { businessId } = req.body;

    if (!businessId) {
      return res.status(400).json({
        success: false,
        error: 'businessId is required'
      });
    }

    const business = await getBusinessById(businessId);
    if (!business) {
      return res.status(404).json({
        success: false,
        error: 'Business not found'
      });
    }

    const website = await getWebsiteByBusinessId(businessId);
    if (!website) {
      return res.status(400).json({
        success: false,
        error: 'Website must be generated before deployment'
      });
    }

    // Check that generated files exist
    const files = await getGeneratedWebsite(businessId);
    if (!files) {
      return res.status(400).json({
        success: false,
        error: 'Generated website files not found'
      });
    }

    logger.info(`Deploying website for: ${business.name}`);

    // Generate site name from business name
    const siteName = business.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    // Deploy to configured provider
    const deploymentResult = await deployWebsite(businessId, siteName);

    // Save deployment info
    const deployment = await saveDeployment({
      businessId,
      siteUrl: deploymentResult.siteUrl,
      repoUrl: deploymentResult.repoUrl || null,
      provider: deploymentResult.provider,
      status: deploymentResult.status,
      isMock: deploymentResult.isMock || false,
      previewUrl: deploymentResult.previewUrl,
      deploymentLog: deploymentResult.deploymentLog
    });

    // Log workflow step
    await logWorkflowStep(businessId, 'deployment', {
      provider: deploymentResult.provider,
      url: deploymentResult.siteUrl,
      isMock: deploymentResult.isMock || false
    });

    logger.info(`Deployment complete: ${deploymentResult.siteUrl}`);

    res.json({
      success: true,
      data: deployment,
      message: deploymentResult.isMock
        ? 'Site deployed in demo mode (local preview only)'
        : 'Site deployed successfully'
    });
  } catch (error) {
    logger.error('Deployment failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/deployment/deploy-batch - Deploy multiple websites
router.post('/deploy-batch', async (req, res) => {
  try {
    const { businessIds } = req.body;

    if (!businessIds || !Array.isArray(businessIds) || businessIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'businessIds array is required'
      });
    }

    logger.info(`Batch deploying ${businessIds.length} websites`);

    const results = [];
    const errors = [];

    for (const businessId of businessIds) {
      try {
        const business = await getBusinessById(businessId);
        if (!business) {
          errors.push({ businessId, error: 'Business not found' });
          continue;
        }

        const website = await getWebsiteByBusinessId(businessId);
        if (!website) {
          errors.push({ businessId, error: 'Website not generated' });
          continue;
        }

        const siteName = business.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');

        const deploymentResult = await deployWebsite(businessId, siteName);

        const deployment = await saveDeployment({
          businessId,
          siteUrl: deploymentResult.siteUrl,
          repoUrl: deploymentResult.repoUrl || null,
          provider: deploymentResult.provider,
          status: deploymentResult.status,
          isMock: deploymentResult.isMock || false,
          previewUrl: deploymentResult.previewUrl,
          deploymentLog: deploymentResult.deploymentLog
        });

        await logWorkflowStep(businessId, 'deployment', {
          provider: deploymentResult.provider,
          url: deploymentResult.siteUrl,
          batch: true
        });

        results.push(deployment);
        logger.info(`Deployed: ${business.name} -> ${deploymentResult.siteUrl}`);
      } catch (err) {
        logger.error(`Failed to deploy ${businessId}:`, err);
        errors.push({ businessId, error: err.message });
      }
    }

    res.json({
      success: true,
      data: results,
      deployed: results.length,
      failed: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    logger.error('Batch deployment failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/deployment/:businessId/redeploy - Redeploy existing website
router.post('/:businessId/redeploy', async (req, res) => {
  try {
    const { businessId } = req.params;

    const existingDeployment = await getDeploymentByBusinessId(businessId);
    if (!existingDeployment) {
      return res.status(404).json({
        success: false,
        error: 'No existing deployment found. Use deploy endpoint first.'
      });
    }

    logger.info(`Redeploying website for: ${businessId}`);

    const deploymentResult = await redeployWebsite(businessId);

    // Update deployment info
    const deployment = await saveDeployment({
      businessId,
      siteUrl: deploymentResult.siteUrl,
      repoUrl: deploymentResult.repoUrl || null,
      provider: deploymentResult.provider,
      status: deploymentResult.status,
      isMock: deploymentResult.isMock || false,
      previewUrl: deploymentResult.previewUrl,
      deploymentLog: deploymentResult.deploymentLog
    });

    await logWorkflowStep(businessId, 'redeployment', {
      provider: deploymentResult.provider,
      url: deploymentResult.siteUrl
    });

    logger.info(`Redeployment complete: ${deploymentResult.siteUrl}`);

    res.json({
      success: true,
      data: deployment,
      message: 'Site redeployed successfully'
    });
  } catch (error) {
    logger.error('Redeployment failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/deployment/:businessId/status - Check deployment status
router.get('/:businessId/status', async (req, res) => {
  try {
    const deployment = await getDeploymentByBusinessId(req.params.businessId);
    if (!deployment) {
      return res.status(404).json({
        success: false,
        error: 'No deployment found'
      });
    }

    const status = await checkDeploymentStatus(deployment);

    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    logger.error('Status check failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
