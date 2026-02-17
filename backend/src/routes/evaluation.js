import express from 'express';
import { createLogger } from '../utils/logger.js';
import {
  getAllBusinesses,
  getBusinessById,
  saveEvaluation,
  getEvaluationByBusinessId,
  getAllEvaluations,
  getPrioritizedLeads,
  updateBusiness,
  logWorkflowStep
} from '../data/database.js';
import { evaluateBusiness } from '../services/aiService.js';

const router = express.Router();
const logger = createLogger('EvaluationRoutes');

// GET /api/evaluation - Get all evaluations
router.get('/', async (req, res) => {
  try {
    const evaluations = await getAllEvaluations();
    res.json({ success: true, data: evaluations, count: evaluations.length });
  } catch (error) {
    logger.error('Failed to get evaluations:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/evaluation/prioritized - Get prioritized leads
router.get('/prioritized', async (req, res) => {
  try {
    const leads = await getPrioritizedLeads();

    // Filter by minimum score if provided
    const minScore = parseFloat(req.query.minScore) || 0;
    const filtered = leads.filter(l => l.priorityScore >= minScore);

    res.json({
      success: true,
      data: filtered,
      count: filtered.length,
      totalEvaluated: leads.length
    });
  } catch (error) {
    logger.error('Failed to get prioritized leads:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/evaluation/:businessId - Get evaluation for specific business
router.get('/:businessId', async (req, res) => {
  try {
    const evaluation = await getEvaluationByBusinessId(req.params.businessId);
    if (!evaluation) {
      return res.status(404).json({
        success: false,
        error: 'No evaluation found for this business'
      });
    }
    res.json({ success: true, data: evaluation });
  } catch (error) {
    logger.error('Failed to get evaluation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/evaluation/evaluate - Evaluate single business
router.post('/evaluate', async (req, res) => {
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

    logger.info(`Evaluating business: ${business.name}`);

    // Run AI evaluation agent
    const agentOutput = await evaluateBusiness(business);

    // Validate JSON-only output (agent requirement)
    if (typeof agentOutput !== 'object' || agentOutput === null) {
      throw new Error('Agent did not return valid JSON object');
    }

    // Save evaluation result
    const evaluation = await saveEvaluation({
      businessId,
      name: agentOutput.name,
      address: agentOutput.address,
      businessCategory: agentOutput.business_category,
      websiteExists: agentOutput.website_exists,
      websiteOutdated: agentOutput.website_outdated,
      priorityScore: agentOutput.priority_score,
      recommendedAction: agentOutput.recommended_action,
      reasoning: {
        rawAgentOutput: agentOutput,
        evaluatedAt: new Date().toISOString()
      }
    });

    // Log workflow step
    await logWorkflowStep(businessId, 'evaluation', {
      agentDecision: agentOutput.priority_score >= 0.7 ? 'high_priority_lead' :
                     agentOutput.priority_score >= 0.4 ? 'medium_priority_lead' : 'low_priority',
      priorityScore: agentOutput.priority_score
    });

    logger.info(`Evaluation complete: ${business.name} - Score: ${agentOutput.priority_score}`);

    res.json({
      success: true,
      data: evaluation,
      agentOutput // Include raw agent output for transparency
    });
  } catch (error) {
    logger.error('Evaluation failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/evaluation/evaluate-batch - Evaluate multiple businesses
router.post('/evaluate-batch', async (req, res) => {
  try {
    const { businessIds } = req.body;

    // If no IDs provided, evaluate all pending businesses
    let idsToEvaluate = businessIds;
    if (!idsToEvaluate || idsToEvaluate.length === 0) {
      const allBusinesses = await getAllBusinesses();
      idsToEvaluate = allBusinesses
        .filter(b => b.status === 'pending')
        .map(b => b.id);
    }

    if (idsToEvaluate.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: 'No businesses to evaluate'
      });
    }

    logger.info(`Batch evaluating ${idsToEvaluate.length} businesses`);

    const results = [];
    const errors = [];

    for (const businessId of idsToEvaluate) {
      try {
        const business = await getBusinessById(businessId);
        if (!business) {
          errors.push({ businessId, error: 'Business not found' });
          continue;
        }

        // Run AI evaluation
        const agentOutput = await evaluateBusiness(business);

        // Save evaluation
        const evaluation = await saveEvaluation({
          businessId,
          name: agentOutput.name,
          address: agentOutput.address,
          businessCategory: agentOutput.business_category,
          websiteExists: agentOutput.website_exists,
          websiteOutdated: agentOutput.website_outdated,
          priorityScore: agentOutput.priority_score,
          recommendedAction: agentOutput.recommended_action,
          reasoning: {
            rawAgentOutput: agentOutput,
            evaluatedAt: new Date().toISOString()
          }
        });

        await logWorkflowStep(businessId, 'evaluation', {
          agentDecision: agentOutput.priority_score >= 0.7 ? 'high_priority_lead' : 'medium_or_low',
          priorityScore: agentOutput.priority_score
        });

        results.push(evaluation);
        logger.info(`Evaluated: ${business.name} - Score: ${agentOutput.priority_score}`);
      } catch (err) {
        logger.error(`Failed to evaluate ${businessId}:`, err);
        errors.push({ businessId, error: err.message });
      }
    }

    res.json({
      success: true,
      data: results,
      evaluated: results.length,
      failed: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    logger.error('Batch evaluation failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/evaluation/prioritize - Run prioritization on evaluated leads
router.post('/prioritize', async (req, res) => {
  try {
    const { minScore = 0.5 } = req.body;

    const leads = await getPrioritizedLeads();
    const prioritized = leads.filter(l => l.priorityScore >= minScore);

    // Update businesses as prioritized leads
    for (const lead of prioritized) {
      await updateBusiness(lead.businessId, {
        isPrioritizedLead: true,
        priorityScore: lead.priorityScore
      });
    }

    logger.info(`Prioritized ${prioritized.length} leads above score ${minScore}`);

    res.json({
      success: true,
      data: prioritized,
      count: prioritized.length,
      criteria: { minScore }
    });
  } catch (error) {
    logger.error('Prioritization failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/evaluation/select - Mark businesses as selected for website generation
router.post('/select', async (req, res) => {
  try {
    const { businessIds } = req.body;

    if (!businessIds || !Array.isArray(businessIds) || businessIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'businessIds array is required'
      });
    }

    const selected = [];
    for (const businessId of businessIds) {
      const updated = await updateBusiness(businessId, {
        selectedForWebsite: true,
        selectedAt: new Date().toISOString()
      });
      if (updated) {
        selected.push(updated);
        await logWorkflowStep(businessId, 'selection', {
          action: 'selected_for_website_generation'
        });
      }
    }

    logger.info(`Selected ${selected.length} businesses for website generation`);

    res.json({
      success: true,
      data: selected,
      count: selected.length
    });
  } catch (error) {
    logger.error('Selection failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
