import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('AIService');

// Initialize AI clients (lazy loaded)
let openaiClient = null;
let anthropicClient = null;

function getOpenAIClient() {
  if (!openaiClient && process.env.OPENAI_API_KEY) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

function getAnthropicClient() {
  if (!anthropicClient && process.env.ANTHROPIC_API_KEY) {
    anthropicClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return anthropicClient;
}

function isOfflineMode() {
  const hasKeys = process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY;
  return process.env.OFFLINE_MODE === 'true' || !hasKeys;
}

// ============================================
// BUSINESS EVALUATION AGENT
// ============================================

const EVALUATION_SYSTEM_PROMPT = `You are a Business Evaluation Agent. Your task is to analyze businesses and determine their likelihood of purchasing a new website or dashboard.

CRITICAL: You MUST respond with ONLY valid JSON. No prose, no explanations, no markdown. Just the JSON object.

Evaluate businesses based on:
1. Whether they have a website
2. If they have a website, whether it's outdated (no HTTPS, not mobile-friendly, old design, missing CTA/contact)
3. Their business category and typical web needs
4. Their likelihood of purchasing web services (0.0 to 1.0)

Output MUST follow this exact schema:
{
  "name": "Business Name",
  "address": "Full Address",
  "business_category": "Category",
  "website_exists": boolean,
  "website_outdated": boolean | null,
  "priority_score": float (0.0-1.0),
  "recommended_action": "Specific actionable recommendation"
}`;

export async function evaluateBusiness(business) {
  if (isOfflineMode()) {
    logger.info('Using mock evaluation (offline mode)');
    return generateMockEvaluation(business);
  }

  const prompt = `Evaluate this business for web services needs:

Business Name: ${business.name}
Category: ${business.category}
Address: ${business.address}
Current Website: ${business.websiteUrl || 'None'}
Notes: ${business.notes || 'None'}

Remember: Respond with ONLY the JSON object, no other text.`;

  try {
    const response = await callAI(EVALUATION_SYSTEM_PROMPT, prompt);
    const parsed = parseJSONResponse(response);

    // Validate required fields
    if (!parsed.name || typeof parsed.priority_score !== 'number') {
      throw new Error('Invalid response schema');
    }

    return parsed;
  } catch (error) {
    logger.error('Evaluation failed, using mock:', error.message);
    return generateMockEvaluation(business);
  }
}

// ============================================
// WEBSITE CONTENT GENERATION AGENT
// ============================================

export async function generateWebsiteContent(business, evaluation) {
  // Always use real business data when available
  const hasRealPhotos = business.photos && business.photos.length > 0;
  const hasRealReviews = business.reviews && business.reviews.length > 0;

  logger.info(`Generating content for ${business.name} - Photos: ${hasRealPhotos ? business.photos.length : 0}, Reviews: ${hasRealReviews ? business.reviews.length : 0}`);

  // Build content using REAL data from Google Maps/Yelp
  const content = {
    heroTitle: business.name,
    heroSubtitle: generateTaglineForCategory(business.category),
    sections: ['about', 'gallery', 'reviews', 'contact'],
    ctaText: getCTAForCategory(business.category),
    // Use REAL photos from Google Maps/Yelp
    photos: business.photos || [],
    // Use REAL reviews from Google Maps/Yelp
    reviews: hasRealReviews ? business.reviews : [],
    // Use real rating data
    rating: business.rating || null,
    reviewCount: business.reviewCount || null,
    // For Google Maps embed
    placeId: business.placeId || null,
    latitude: business.latitude || null,
    longitude: business.longitude || null,
    // Contact info from real data
    contactInfo: {
      phone: business.phone || null,
      address: business.address,
      hours: business.hours || 'Contact for hours',
      hoursArray: business.hoursArray || []
    }
  };

  // Generate About text using AI if available, otherwise use template
  if (!isOfflineMode()) {
    try {
      const prompt = `Write a compelling 2-3 sentence "About Us" paragraph for this business:
Business Name: ${business.name}
Category: ${business.category}
Address: ${business.address}
Rating: ${business.rating || 'N/A'} stars (${business.reviewCount || 0} reviews)

Write in first person ("We..."). Be specific to this type of business. Do NOT include quotes around your response.`;

      const aboutText = await callAI('You are a copywriter. Respond with ONLY the paragraph text, no JSON, no quotes.', prompt);
      content.aboutText = aboutText.replace(/^["']|["']$/g, '').trim();
    } catch (error) {
      logger.warn('AI about text failed, using template');
      content.aboutText = generateAboutText(business);
    }
  } else {
    content.aboutText = generateAboutText(business);
  }

  // Add services based on category
  content.services = getServicesForCategory(business.category);

  return content;
}

function generateTaglineForCategory(category) {
  const taglines = {
    'Restaurant': 'Authentic Flavors, Unforgettable Experiences',
    'Mexican Restaurant': 'Sabor Auténtico • Authentic Mexican Cuisine',
    'Barbershop': 'Where Style Meets Tradition',
    'Hair Salon': 'Your Style, Our Passion',
    'Beauty Salon': 'Beauty Refined',
    'Spa': 'Relax. Refresh. Renew.',
    'Auto Repair': 'Expert Care for Your Vehicle',
    'Fitness': 'Transform Your Body, Transform Your Life',
    'Coffee Shop': 'Crafted with Care, Served with Love',
    'Florist': 'Beautiful Blooms for Every Occasion',
    'Legal Services': 'Trusted Legal Counsel',
    'default': 'Quality Service You Can Trust'
  };
  return taglines[category] || taglines.default;
}

function getCTAForCategory(category) {
  const ctas = {
    'Restaurant': 'View Our Menu',
    'Mexican Restaurant': 'Order Now',
    'Barbershop': 'Book Appointment',
    'Hair Salon': 'Book Your Visit',
    'Beauty Salon': 'Schedule Appointment',
    'Spa': 'Book Your Experience',
    'Auto Repair': 'Get a Quote',
    'Fitness': 'Start Your Journey',
    'Coffee Shop': 'Find Us',
    'Florist': 'Shop Now',
    'Legal Services': 'Free Consultation',
    'default': 'Contact Us'
  };
  return ctas[category] || ctas.default;
}

function generateAboutText(business) {
  const city = business.address?.split(',')[1]?.trim() || 'the community';
  return `Welcome to ${business.name}, proudly serving ${city}. We're dedicated to providing exceptional ${business.category?.toLowerCase() || 'service'} with attention to quality and customer satisfaction. Visit us today and experience the difference.`;
}

function getServicesForCategory(category) {
  const services = {
    'Restaurant': [
      { name: 'Dine-In', price: '', description: 'Enjoy our full menu in a welcoming atmosphere' },
      { name: 'Takeout', price: '', description: 'Fresh food ready for pickup' },
      { name: 'Catering', price: 'Custom', description: 'Let us cater your next event' }
    ],
    'Mexican Restaurant': [
      { name: 'Dine-In', price: '', description: 'Authentic Mexican dining experience' },
      { name: 'Takeout', price: '', description: 'Fresh Mexican food to go' },
      { name: 'Catering', price: 'Custom', description: 'Tacos, burritos & more for your event' }
    ],
    'Barbershop': [
      { name: 'Haircut', price: '', description: 'Classic cuts and modern styles' },
      { name: 'Beard Trim', price: '', description: 'Expert beard grooming' },
      { name: 'Hot Shave', price: '', description: 'Traditional straight razor shave' }
    ],
    'default': [
      { name: 'Consultation', price: 'Free', description: 'Discuss your needs with our experts' },
      { name: 'Standard Service', price: '', description: 'Our most popular option' },
      { name: 'Premium Service', price: '', description: 'Enhanced experience' }
    ]
  };
  return services[category] || services.default;
}

// ============================================
// WEBSITE CODE GENERATION
// ============================================

const CODE_GENERATION_SYSTEM_PROMPT = `You are a Website Code Generation Agent. Your task is to generate clean, professional HTML code for single-page business websites.

Generate a complete, self-contained HTML file with:
1. Embedded Tailwind CSS (via CDN)
2. Mobile-responsive design
3. Professional, modern styling
4. All content sections as specified
5. SEO-friendly meta tags

The code should be production-ready and deployable as a static site.

Respond with ONLY the HTML code, no explanations or markdown code blocks.`;

export async function generateWebsiteCode(content, business) {
  if (isOfflineMode()) {
    logger.info('Using template-based generation (offline mode)');
    return generateTemplateWebsite(content, business);
  }

  const prompt = `Generate a complete HTML website with Tailwind CSS for:

Business: ${business.name}
Category: ${business.category}

Content:
${JSON.stringify(content, null, 2)}

Generate clean, modern HTML with embedded Tailwind CSS. Make it mobile-responsive and professional.
Do NOT use markdown code blocks. Just output the raw HTML starting with <!DOCTYPE html>.`;

  try {
    let response = await callAI(CODE_GENERATION_SYSTEM_PROMPT, prompt);

    // Clean up response if it has markdown code blocks
    response = response.replace(/```html\n?/g, '').replace(/```\n?/g, '').trim();

    // Validate it's actual HTML
    if (!response.includes('<!DOCTYPE html>') && !response.includes('<html')) {
      throw new Error('Invalid HTML response');
    }

    return response;
  } catch (error) {
    logger.error('Code generation failed, using template:', error.message);
    return generateTemplateWebsite(content, business);
  }
}

// ============================================
// AI API CALLS
// ============================================

async function callAI(systemPrompt, userPrompt) {
  const provider = process.env.AI_PROVIDER || 'openai';

  if (provider === 'anthropic' && process.env.ANTHROPIC_API_KEY) {
    return callAnthropic(systemPrompt, userPrompt);
  }

  return callOpenAI(systemPrompt, userPrompt);
}

async function callOpenAI(systemPrompt, userPrompt) {
  const client = getOpenAIClient();
  if (!client) throw new Error('OpenAI client not initialized');

  const response = await client.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.7,
    max_tokens: 4000,
    response_format: { type: 'json_object' }
  });

  return response.choices[0].message.content;
}

async function callAnthropic(systemPrompt, userPrompt) {
  const client = getAnthropicClient();
  if (!client) throw new Error('Anthropic client not initialized');

  const response = await client.messages.create({
    model: 'claude-3-sonnet-20240229',
    max_tokens: 4000,
    system: systemPrompt,
    messages: [
      { role: 'user', content: userPrompt }
    ]
  });

  return response.content[0].text;
}

// ============================================
// MOCK RESPONSES FOR OFFLINE MODE
// ============================================

function generateMockEvaluation(business) {
  const hasWebsite = !!business.websiteUrl;
  const isOutdated = hasWebsite && (
    business.websiteUrl.startsWith('http://') ||
    business.websiteUrl.includes('geocities') ||
    business.websiteUrl.includes('tripod') ||
    business.websiteUrl.includes('angelfire')
  );

  // Calculate priority score based on heuristics
  let score = 0;

  // No website = high priority
  if (!hasWebsite) score += 0.5;

  // Outdated website = medium-high priority
  if (isOutdated) score += 0.4;

  // Category bonuses
  const highValueCategories = ['restaurant', 'legal', 'medical', 'beauty', 'auto'];
  if (highValueCategories.some(cat => business.category.toLowerCase().includes(cat))) {
    score += 0.2;
  }

  // Has notes about no website or digital presence
  if (business.notes?.toLowerCase().includes('no') &&
      (business.notes?.toLowerCase().includes('website') || business.notes?.toLowerCase().includes('online'))) {
    score += 0.15;
  }

  // Cap at 0.95 and ensure minimum of 0.1 if relevant
  score = Math.min(0.95, Math.max(hasWebsite && !isOutdated ? 0.1 : 0.3, score));

  // If business has modern website, low score
  if (hasWebsite && business.websiteUrl.startsWith('https://') && !isOutdated) {
    score = Math.random() * 0.2 + 0.05; // 0.05 - 0.25
  }

  const recommendedActions = {
    noWebsite: `Create professional 1-page website with online ${getActionForCategory(business.category)}`,
    outdated: `Replace outdated website with modern, mobile-friendly design including ${getActionForCategory(business.category)}`,
    modern: 'No action needed - business has adequate web presence'
  };

  return {
    name: business.name,
    address: business.address,
    business_category: business.category,
    website_exists: hasWebsite,
    website_outdated: hasWebsite ? isOutdated : null,
    priority_score: Math.round(score * 100) / 100,
    recommended_action: !hasWebsite ? recommendedActions.noWebsite :
                       isOutdated ? recommendedActions.outdated :
                       recommendedActions.modern
  };
}

function getActionForCategory(category) {
  const actions = {
    'restaurant': 'menu, online ordering, and reservations',
    'barbershop': 'booking system, service menu, and gallery',
    'beauty salon': 'appointment booking and service gallery',
    'florist': 'product showcase and online ordering',
    'auto repair': 'service listings and appointment scheduler',
    'legal services': 'practice areas, attorney profiles, and contact forms',
    'fitness': 'class schedules and membership signup',
    'landscaping': 'portfolio gallery and quote request form',
    'coffee shop': 'menu, location info, and loyalty program',
    'default': 'service information, contact form, and photo gallery'
  };

  const key = Object.keys(actions).find(k => category.toLowerCase().includes(k));
  return actions[key] || actions.default;
}

// Legacy functions removed - now using real data from Google Maps/Yelp

function generateTemplateWebsite(content, business) {
  // Get theme colors based on category
  const theme = getThemeForCategory(business.category);

  // Check for real data
  const hasPhotos = content.photos && content.photos.length > 0;
  const hasReviews = content.reviews && content.reviews.length > 0;
  const hasMap = content.placeId || (content.latitude && content.longitude);

  // Hero background - use first photo or gradient
  const heroStyle = hasPhotos
    ? `background-image: linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.7)), url('${content.photos[0].url}'); background-size: cover; background-position: center;`
    : `background: linear-gradient(135deg, ${theme.primary} 0%, ${theme.secondary} 100%);`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${content.heroSubtitle} - ${business.name} located at ${business.address}">
  <meta property="og:title" content="${content.heroTitle}">
  <meta property="og:description" content="${content.heroSubtitle}">
  ${hasPhotos ? `<meta property="og:image" content="${content.photos[0].url}">` : ''}
  <title>${content.heroTitle} | ${content.heroSubtitle}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Inter', sans-serif; }
    .theme-gradient { background: linear-gradient(135deg, ${theme.primary} 0%, ${theme.secondary} 100%); }
    .theme-text { color: ${theme.primary}; }
    .theme-bg { background-color: ${theme.primary}; }

    /* Animations */
    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(30px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
    .animate-fade-in-up { animation: fadeInUp 0.6s ease-out forwards; }
    .animate-fade-in { animation: fadeIn 0.8s ease-out forwards; }
    .animate-scale-in { animation: scaleIn 0.5s ease-out forwards; }
    .delay-100 { animation-delay: 0.1s; opacity: 0; }
    .delay-200 { animation-delay: 0.2s; opacity: 0; }
    .delay-300 { animation-delay: 0.3s; opacity: 0; }
    .delay-400 { animation-delay: 0.4s; opacity: 0; }

    /* Photo gallery hover */
    .photo-card { transition: all 0.3s ease; }
    .photo-card:hover { transform: scale(1.05); box-shadow: 0 20px 40px rgba(0,0,0,0.2); }

    /* Smooth scroll */
    html { scroll-behavior: smooth; }

    /* Star rating */
    .stars { color: #fbbf24; letter-spacing: 2px; }
  </style>
</head>
<body class="bg-gray-50">
  <!-- Hero Section -->
  <header class="min-h-screen flex flex-col text-white relative" style="${heroStyle}">
    <nav class="container mx-auto px-6 py-6 flex justify-between items-center relative z-10">
      <div class="text-2xl font-bold">${content.heroTitle}</div>
      <div class="hidden md:flex space-x-8">
        <a href="#about" class="hover:text-gray-200 transition font-medium">About</a>
        ${hasPhotos ? '<a href="#gallery" class="hover:text-gray-200 transition font-medium">Gallery</a>' : ''}
        ${hasReviews ? '<a href="#reviews" class="hover:text-gray-200 transition font-medium">Reviews</a>' : ''}
        <a href="#contact" class="hover:text-gray-200 transition font-medium">Contact</a>
      </div>
    </nav>
    <div class="flex-1 flex items-center justify-center relative z-10">
      <div class="container mx-auto px-6 text-center">
        <h1 class="text-5xl md:text-7xl font-extrabold mb-6 animate-fade-in-up">${content.heroTitle}</h1>
        <p class="text-xl md:text-2xl mb-4 text-gray-100 animate-fade-in-up delay-100">${content.heroSubtitle}</p>
        ${content.rating ? `
        <div class="flex items-center justify-center gap-2 mb-8 animate-fade-in-up delay-200">
          <span class="stars text-2xl">${'★'.repeat(Math.round(content.rating))}</span>
          <span class="text-lg">${content.rating} · ${content.reviewCount || ''} reviews</span>
        </div>
        ` : ''}
        <a href="#contact" class="inline-block bg-white theme-text px-10 py-4 rounded-full font-bold text-lg hover:shadow-2xl transition-all transform hover:scale-105 animate-fade-in-up delay-300">
          ${content.ctaText}
        </a>
      </div>
    </div>
    <div class="absolute bottom-8 left-1/2 transform -translate-x-1/2 animate-bounce">
      <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 14l-7 7m0 0l-7-7m7 7V3"></path></svg>
    </div>
  </header>

  <!-- About Section -->
  <section id="about" class="py-24">
    <div class="container mx-auto px-6">
      <h2 class="text-4xl md:text-5xl font-bold text-center mb-6 text-gray-800">About Us</h2>
      <div class="w-24 h-1 theme-bg mx-auto mb-12 rounded-full"></div>
      <div class="max-w-3xl mx-auto text-center">
        <p class="text-xl text-gray-600 leading-relaxed">${content.aboutText}</p>
      </div>
      ${content.services && content.services.length > 0 ? `
      <div class="grid md:grid-cols-3 gap-8 mt-16">
        ${content.services.map((service, i) => `
        <div class="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all animate-scale-in delay-${(i + 1) * 100}">
          <h3 class="text-xl font-bold mb-3 text-gray-800">${service.name}</h3>
          ${service.price ? `<p class="theme-text font-bold mb-3">${service.price}</p>` : ''}
          <p class="text-gray-600">${service.description}</p>
        </div>
        `).join('')}
      </div>
      ` : ''}
    </div>
  </section>

  ${hasPhotos ? `
  <!-- Photo Gallery Section -->
  <section id="gallery" class="py-24 bg-gray-100">
    <div class="container mx-auto px-6">
      <h2 class="text-4xl md:text-5xl font-bold text-center mb-6 text-gray-800">Gallery</h2>
      <div class="w-24 h-1 theme-bg mx-auto mb-12 rounded-full"></div>
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        ${content.photos.slice(0, 8).map((photo, i) => `
        <div class="photo-card rounded-xl overflow-hidden aspect-square animate-fade-in delay-${Math.min(i * 100, 400)}">
          <img src="${photo.url}" alt="${business.name} photo ${i + 1}" class="w-full h-full object-cover" loading="lazy">
        </div>
        `).join('')}
      </div>
    </div>
  </section>
  ` : ''}

  ${hasReviews ? `
  <!-- Reviews Section -->
  <section id="reviews" class="py-24 ${hasPhotos ? 'bg-white' : 'bg-gray-100'}">
    <div class="container mx-auto px-6">
      <h2 class="text-4xl md:text-5xl font-bold text-center mb-6 text-gray-800">Customer Reviews</h2>
      <div class="w-24 h-1 theme-bg mx-auto mb-4 rounded-full"></div>
      ${content.rating ? `
      <div class="text-center mb-12">
        <span class="stars text-3xl">${'★'.repeat(Math.round(content.rating))}</span>
        <p class="text-gray-600 mt-2">${content.rating} out of 5 · Based on ${content.reviewCount || content.reviews.length} reviews</p>
      </div>
      ` : ''}
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
        ${content.reviews.slice(0, 6).map((review, i) => `
        <div class="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-all animate-fade-in-up delay-${Math.min(i * 100, 400)}">
          <div class="flex items-center gap-4 mb-4">
            ${review.profilePhoto ? `<img src="${review.profilePhoto}" alt="${review.author}" class="w-12 h-12 rounded-full object-cover">` : `<div class="w-12 h-12 rounded-full theme-gradient flex items-center justify-center text-white font-bold text-lg">${review.author?.charAt(0) || 'U'}</div>`}
            <div>
              <p class="font-bold text-gray-800">${review.author}</p>
              ${review.date ? `<p class="text-sm text-gray-500">${review.date}</p>` : ''}
            </div>
          </div>
          <div class="stars mb-3">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div>
          <p class="text-gray-600 leading-relaxed">"${review.text}"</p>
        </div>
        `).join('')}
      </div>
    </div>
  </section>
  ` : ''}

  <!-- Contact Section -->
  <section id="contact" class="py-24 bg-white">
    <div class="container mx-auto px-6">
      <h2 class="text-4xl md:text-5xl font-bold text-center mb-6 text-gray-800">Visit Us</h2>
      <div class="w-24 h-1 theme-bg mx-auto mb-12 rounded-full"></div>
      <div class="max-w-5xl mx-auto">
        <div class="grid md:grid-cols-2 gap-12">
          <div>
            <h3 class="text-2xl font-bold mb-6 text-gray-800">Contact Information</h3>
            ${content.contactInfo.phone ? `
            <div class="flex items-center gap-4 mb-4">
              <div class="w-12 h-12 theme-gradient rounded-full flex items-center justify-center">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
              </div>
              <div>
                <p class="text-sm text-gray-500">Phone</p>
                <a href="tel:${content.contactInfo.phone}" class="text-lg font-semibold text-gray-800 hover:theme-text transition">${content.contactInfo.phone}</a>
              </div>
            </div>
            ` : ''}
            <div class="flex items-start gap-4 mb-4">
              <div class="w-12 h-12 theme-gradient rounded-full flex items-center justify-center flex-shrink-0">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              </div>
              <div>
                <p class="text-sm text-gray-500">Address</p>
                <p class="text-lg font-semibold text-gray-800">${content.contactInfo.address}</p>
              </div>
            </div>
            ${content.contactInfo.hoursArray && content.contactInfo.hoursArray.length > 0 ? `
            <div class="flex items-start gap-4">
              <div class="w-12 h-12 theme-gradient rounded-full flex items-center justify-center flex-shrink-0">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <div>
                <p class="text-sm text-gray-500">Hours</p>
                <div class="text-gray-800">
                  ${content.contactInfo.hoursArray.map(h => `<p class="text-sm">${h}</p>`).join('')}
                </div>
              </div>
            </div>
            ` : content.contactInfo.hours ? `
            <div class="flex items-start gap-4">
              <div class="w-12 h-12 theme-gradient rounded-full flex items-center justify-center flex-shrink-0">
                <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <div>
                <p class="text-sm text-gray-500">Hours</p>
                <p class="text-gray-800">${content.contactInfo.hours}</p>
              </div>
            </div>
            ` : ''}
          </div>
          <div>
            ${hasMap ? `
            <div class="rounded-2xl overflow-hidden shadow-lg h-80">
              <iframe
                width="100%"
                height="100%"
                style="border:0"
                loading="lazy"
                allowfullscreen
                referrerpolicy="no-referrer-when-downgrade"
                src="https://www.google.com/maps/embed/v1/place?key=${process.env.GOOGLE_MAPS_API_KEY || 'YOUR_API_KEY'}&q=${encodeURIComponent(business.name + ' ' + business.address)}">
              </iframe>
            </div>
            ` : `
            <div class="bg-gray-100 rounded-2xl p-8 h-full flex items-center justify-center">
              <div class="text-center">
                <svg class="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                <p class="text-gray-600">${content.contactInfo.address}</p>
              </div>
            </div>
            `}
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Footer -->
  <footer class="theme-gradient text-white py-12">
    <div class="container mx-auto px-6 text-center">
      <h3 class="text-2xl font-bold mb-2">${content.heroTitle}</h3>
      <p class="text-gray-200 mb-4">${content.heroSubtitle}</p>
      <p class="text-sm text-gray-300">${content.contactInfo.address}</p>
      <div class="mt-8 pt-8 border-t border-white/20">
        <p class="text-sm text-gray-300">&copy; ${new Date().getFullYear()} ${content.heroTitle}. All rights reserved.</p>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

function getThemeForCategory(category) {
  const themes = {
    'Restaurant': { primary: '#dc2626', secondary: '#991b1b' },        // Red
    'Mexican Restaurant': { primary: '#059669', secondary: '#047857' }, // Green
    'Barbershop': { primary: '#1e40af', secondary: '#1e3a8a' },        // Blue
    'Hair Salon': { primary: '#db2777', secondary: '#be185d' },        // Pink
    'Beauty Salon': { primary: '#be185d', secondary: '#9d174d' },      // Rose
    'Spa': { primary: '#0891b2', secondary: '#0e7490' },               // Cyan
    'Auto Repair': { primary: '#ea580c', secondary: '#c2410c' },       // Orange
    'Fitness': { primary: '#7c3aed', secondary: '#6d28d9' },           // Purple
    'Coffee Shop': { primary: '#78350f', secondary: '#92400e' },       // Brown
    'Florist': { primary: '#be185d', secondary: '#9d174d' },           // Pink
    'Legal Services': { primary: '#1e3a5f', secondary: '#1e3a8a' },    // Dark Blue
    'default': { primary: '#6366f1', secondary: '#4f46e5' }            // Indigo
  };
  return themes[category] || themes.default;
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function parseJSONResponse(response) {
  // Try to parse as-is first
  try {
    return JSON.parse(response);
  } catch (e) {
    // Try to extract JSON from markdown code blocks
    const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1].trim());
    }

    // Try to find JSON object in response
    const objectMatch = response.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      return JSON.parse(objectMatch[0]);
    }

    throw new Error('Could not parse JSON from response');
  }
}

export default {
  evaluateBusiness,
  generateWebsiteContent,
  generateWebsiteCode
};
