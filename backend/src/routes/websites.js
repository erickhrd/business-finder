import express from 'express';
import { createLogger } from '../utils/logger.js';
import {
  getBusinessById,
  getEvaluationByBusinessId,
  saveWebsite,
  getWebsiteByBusinessId,
  getAllWebsites,
  updateWebsiteContent,
  logWorkflowStep
} from '../data/database.js';
import {
  generateWebsiteContent,
  generateWebsiteCode
} from '../services/aiService.js';
import {
  saveGeneratedWebsite,
  getGeneratedWebsite,
  updateGeneratedWebsite
} from '../services/deploymentService.js';
import {
  searchGoogleMapsPlaces
} from '../services/externalDataService.js';

const router = express.Router();
const logger = createLogger('WebsiteRoutes');

// GET /api/websites - Get all websites
router.get('/', async (req, res) => {
  try {
    const websites = await getAllWebsites();
    res.json({ success: true, data: websites, count: websites.length });
  } catch (error) {
    logger.error('Failed to get websites:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/websites/:businessId - Get website for specific business
router.get('/:businessId', async (req, res) => {
  try {
    const website = await getWebsiteByBusinessId(req.params.businessId);
    if (!website) {
      return res.status(404).json({
        success: false,
        error: 'No website found for this business'
      });
    }

    // Also get the generated files if available
    const files = await getGeneratedWebsite(req.params.businessId);

    res.json({
      success: true,
      data: {
        ...website,
        files: files ? {
          html: files.html,
          previewPath: `/generated-sites/${req.params.businessId}/index.html`
        } : null
      }
    });
  } catch (error) {
    logger.error('Failed to get website:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/websites/generate - Generate website for a business
router.post('/generate', async (req, res) => {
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

    // Get evaluation for context
    const evaluation = await getEvaluationByBusinessId(businessId);
    if (!evaluation) {
      return res.status(400).json({
        success: false,
        error: 'Business must be evaluated before website generation'
      });
    }

    logger.info(`Generating website for: ${business.name}`);

    // Step 0: Enrich business data if photos/reviews are missing
    let enrichedBusiness = { ...business };
    if (!business.photos || business.photos.length === 0) {
      logger.info('Step 0: Fetching fresh data from Google Maps...');
      try {
        const freshData = await searchGoogleMapsPlaces(business.name, business.address);
        if (freshData && freshData.length > 0) {
          const match = freshData.find(b =>
            b.name.toLowerCase().includes(business.name.toLowerCase().split(' ')[0]) ||
            business.name.toLowerCase().includes(b.name.toLowerCase().split(' ')[0])
          ) || freshData[0];

          enrichedBusiness = {
            ...business,
            photos: match.photos || [],
            reviews: match.reviews || business.reviews || [],
            rating: match.rating || business.rating,
            reviewCount: match.reviewCount || business.reviewCount,
            placeId: match.placeId || business.placeId,
            latitude: match.latitude || business.latitude,
            longitude: match.longitude || business.longitude,
            hours: match.hours || business.hours,
            hoursArray: match.hoursArray || business.hoursArray || []
          };
          logger.info(`Enriched with ${enrichedBusiness.photos.length} photos and ${enrichedBusiness.reviews.length} reviews`);
        }
      } catch (err) {
        logger.warn('Could not fetch fresh data:', err.message);
      }
    }

    // Step 1: Generate website content (AI Agent)
    logger.info('Step 1: Generating content...');
    const content = await generateWebsiteContent(enrichedBusiness, evaluation);

    // Validate content structure
    if (!content.heroTitle || !content.sections) {
      throw new Error('Content generation returned invalid structure');
    }

    // Step 2: Generate website code (AI Agent or Template)
    logger.info('Step 2: Generating code...');
    const htmlCode = await generateWebsiteCode(content, enrichedBusiness);

    // Step 3: Save generated files
    logger.info('Step 3: Saving files...');
    const savedFiles = await saveGeneratedWebsite(businessId, htmlCode, content);

    // Step 4: Save to database
    const website = await saveWebsite({
      businessId,
      content,
      sourceCode: htmlCode,
      templateUsed: 'ai-generated'
    });

    // Log workflow step
    await logWorkflowStep(businessId, 'website_generation', {
      contentGenerated: true,
      codeGenerated: true,
      files: savedFiles.files
    });

    logger.info(`Website generated for: ${business.name}`);

    res.json({
      success: true,
      data: website,
      files: savedFiles,
      previewUrl: `/generated-sites/${businessId}/index.html`
    });
  } catch (error) {
    logger.error('Website generation failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/websites/generate-batch - Generate websites for multiple businesses
router.post('/generate-batch', async (req, res) => {
  try {
    const { businessIds } = req.body;

    if (!businessIds || !Array.isArray(businessIds) || businessIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'businessIds array is required'
      });
    }

    logger.info(`Batch generating websites for ${businessIds.length} businesses`);

    const results = [];
    const errors = [];

    for (const businessId of businessIds) {
      try {
        const business = await getBusinessById(businessId);
        if (!business) {
          errors.push({ businessId, error: 'Business not found' });
          continue;
        }

        const evaluation = await getEvaluationByBusinessId(businessId);
        if (!evaluation) {
          errors.push({ businessId, error: 'Business not evaluated' });
          continue;
        }

        // Generate content and code
        const content = await generateWebsiteContent(business, evaluation);
        const htmlCode = await generateWebsiteCode(content, business);

        // Save files
        await saveGeneratedWebsite(businessId, htmlCode, content);

        // Save to database
        const website = await saveWebsite({
          businessId,
          content,
          sourceCode: htmlCode,
          templateUsed: 'ai-generated'
        });

        await logWorkflowStep(businessId, 'website_generation', {
          contentGenerated: true,
          codeGenerated: true,
          batch: true
        });

        results.push(website);
        logger.info(`Generated website for: ${business.name}`);
      } catch (err) {
        logger.error(`Failed to generate website for ${businessId}:`, err);
        errors.push({ businessId, error: err.message });
      }
    }

    res.json({
      success: true,
      data: results,
      generated: results.length,
      failed: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    logger.error('Batch generation failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// PUT /api/websites/:businessId/content - Update website content
router.put('/:businessId/content', async (req, res) => {
  try {
    const { businessId } = req.params;
    const newContent = req.body;

    const website = await getWebsiteByBusinessId(businessId);
    if (!website) {
      return res.status(404).json({
        success: false,
        error: 'No website found for this business'
      });
    }

    // Merge content
    const mergedContent = {
      ...website.content,
      ...newContent
    };

    // Regenerate HTML with updated content
    const business = await getBusinessById(businessId);
    const htmlCode = await generateWebsiteCode(mergedContent, business);

    // Update files
    await updateGeneratedWebsite(businessId, htmlCode, mergedContent);

    // Update database
    const updated = await updateWebsiteContent(businessId, mergedContent);

    await logWorkflowStep(businessId, 'content_update', {
      fieldsUpdated: Object.keys(newContent)
    });

    logger.info(`Updated website content for: ${businessId}`);

    res.json({
      success: true,
      data: updated,
      previewUrl: `/generated-sites/${businessId}/index.html`
    });
  } catch (error) {
    logger.error('Content update failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/websites/:businessId/regenerate - Regenerate website code
router.post('/:businessId/regenerate', async (req, res) => {
  try {
    const { businessId } = req.params;

    const website = await getWebsiteByBusinessId(businessId);
    if (!website) {
      return res.status(404).json({
        success: false,
        error: 'No website found for this business'
      });
    }

    const business = await getBusinessById(businessId);

    // Regenerate code with existing content
    const htmlCode = await generateWebsiteCode(website.content, business);

    // Update files
    await updateGeneratedWebsite(businessId, htmlCode, website.content);

    // Update database
    const updated = await saveWebsite({
      ...website,
      sourceCode: htmlCode,
      updatedAt: new Date().toISOString()
    });

    await logWorkflowStep(businessId, 'website_regeneration', {
      regeneratedAt: new Date().toISOString()
    });

    logger.info(`Regenerated website for: ${businessId}`);

    res.json({
      success: true,
      data: updated,
      previewUrl: `/generated-sites/${businessId}/index.html`
    });
  } catch (error) {
    logger.error('Regeneration failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/websites/:businessId/preview - Get HTML preview
router.get('/:businessId/preview', async (req, res) => {
  try {
    const files = await getGeneratedWebsite(req.params.businessId);

    if (!files) {
      return res.status(404).json({
        success: false,
        error: 'No generated website found'
      });
    }

    res.type('html').send(files.html);
  } catch (error) {
    logger.error('Preview fetch failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
