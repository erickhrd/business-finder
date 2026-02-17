import express from 'express';
import multer from 'multer';
import { parse } from 'csv-parse';
import { createLogger } from '../utils/logger.js';
import {
  getAllBusinesses,
  getBusinessById,
  createBusiness,
  createManyBusinesses,
  updateBusiness,
  deleteBusiness,
  getStats
} from '../data/database.js';
import {
  searchGoogleMapsPlaces,
  searchYelpBusinesses
} from '../services/externalDataService.js';

const router = express.Router();
const logger = createLogger('BusinessRoutes');
const upload = multer({ storage: multer.memoryStorage() });

// GET /api/businesses - Get all businesses
router.get('/', async (req, res) => {
  try {
    const businesses = await getAllBusinesses();
    res.json({
      success: true,
      data: businesses,
      count: businesses.length
    });
  } catch (error) {
    logger.error('Failed to get businesses:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/businesses/stats - Get statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await getStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    logger.error('Failed to get stats:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/businesses/:id - Get single business
router.get('/:id', async (req, res) => {
  try {
    const business = await getBusinessById(req.params.id);
    if (!business) {
      return res.status(404).json({ success: false, error: 'Business not found' });
    }
    res.json({ success: true, data: business });
  } catch (error) {
    logger.error('Failed to get business:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/businesses - Create single business
router.post('/', async (req, res) => {
  try {
    const { name, category, address, phone, websiteUrl, notes } = req.body;

    if (!name || !category || !address) {
      return res.status(400).json({
        success: false,
        error: 'Name, category, and address are required'
      });
    }

    const business = await createBusiness({
      name,
      category,
      address,
      phone: phone || null,
      websiteUrl: websiteUrl || null,
      notes: notes || null,
      source: 'manual'
    });

    logger.info(`Created business: ${business.name}`);
    res.status(201).json({ success: true, data: business });
  } catch (error) {
    logger.error('Failed to create business:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/businesses/upload - Upload CSV file
router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    const csvContent = req.file.buffer.toString('utf-8');

    // Parse CSV
    const records = await new Promise((resolve, reject) => {
      parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      }, (err, records) => {
        if (err) reject(err);
        else resolve(records);
      });
    });

    // Normalize and validate records
    const businesses = records.map((record, index) => {
      const name = record.business_name || record.name || record.Name;
      const category = record.category || record.Category || record.type || 'Unknown';
      const address = record.address || record.Address || record.location;

      if (!name || !address) {
        logger.warn(`Row ${index + 1}: Missing required fields, skipping`);
        return null;
      }

      return {
        name,
        category,
        address,
        phone: record.phone || record.Phone || null,
        websiteUrl: record.website_url || record.website || record.Website || null,
        notes: record.notes || record.Notes || null,
        source: 'csv_upload'
      };
    }).filter(Boolean);

    if (businesses.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No valid businesses found in CSV. Required columns: business_name/name, address'
      });
    }

    const created = await createManyBusinesses(businesses);

    logger.info(`Uploaded ${created.length} businesses from CSV`);
    res.json({
      success: true,
      data: created,
      count: created.length,
      skipped: records.length - created.length
    });
  } catch (error) {
    logger.error('CSV upload failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/businesses/fetch - Fetch from external APIs
router.post('/fetch', async (req, res) => {
  try {
    const { query, location, source = 'google' } = req.body;

    if (!query || !location) {
      return res.status(400).json({
        success: false,
        error: 'Query and location are required'
      });
    }

    logger.info(`Fetching businesses: "${query}" in "${location}" from ${source}`);

    let externalBusinesses;
    if (source === 'yelp') {
      externalBusinesses = await searchYelpBusinesses(query, location);
    } else {
      externalBusinesses = await searchGoogleMapsPlaces(query, location);
    }

    // Filter out businesses we already have (by name and address)
    const existingBusinesses = await getAllBusinesses();
    const existingKeys = new Set(
      existingBusinesses.map(b => `${b.name.toLowerCase()}|${b.address.toLowerCase()}`)
    );

    const newBusinesses = externalBusinesses.filter(b => {
      const key = `${b.name.toLowerCase()}|${b.address.toLowerCase()}`;
      return !existingKeys.has(key);
    });

    // Create new businesses
    const created = await createManyBusinesses(
      newBusinesses.map(b => ({
        ...b,
        source: source === 'yelp' ? 'yelp_api' : 'google_maps_api'
      }))
    );

    res.json({
      success: true,
      data: created,
      fetched: externalBusinesses.length,
      added: created.length,
      duplicatesSkipped: externalBusinesses.length - created.length
    });
  } catch (error) {
    logger.error('Failed to fetch businesses:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// PUT /api/businesses/:id - Update business
router.put('/:id', async (req, res) => {
  try {
    const updated = await updateBusiness(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Business not found' });
    }
    res.json({ success: true, data: updated });
  } catch (error) {
    logger.error('Failed to update business:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// DELETE /api/businesses/:id - Delete business
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await deleteBusiness(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Business not found' });
    }
    res.json({ success: true, message: 'Business deleted' });
  } catch (error) {
    logger.error('Failed to delete business:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
