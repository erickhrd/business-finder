import axios from 'axios';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('ExternalDataService');

// ============================================
// GOOGLE MAPS PLACES API
// ============================================

export async function searchGoogleMapsPlaces(query, location) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    logger.info('No Google Maps API key, using mock data');
    return getMockPlacesData(query, location);
  }

  try {
    // Text search for businesses
    const searchResponse = await axios.get(
      'https://maps.googleapis.com/maps/api/place/textsearch/json',
      {
        params: {
          query: `${query} in ${location}`,
          key: apiKey
        }
      }
    );

    const places = searchResponse.data.results || [];

    // Get detailed info for each place
    const detailedPlaces = await Promise.all(
      places.slice(0, 10).map(async (place) => {
        try {
          const detailsResponse = await axios.get(
            'https://maps.googleapis.com/maps/api/place/details/json',
            {
              params: {
                place_id: place.place_id,
                fields: 'name,formatted_address,formatted_phone_number,website,photos,reviews,opening_hours,types,place_id,geometry,rating,user_ratings_total',
                key: apiKey
              }
            }
          );
          return normalizeGooglePlace(detailsResponse.data.result);
        } catch (err) {
          logger.warn(`Failed to get details for ${place.name}:`, err.message);
          return normalizeGooglePlace(place);
        }
      })
    );

    return detailedPlaces;
  } catch (error) {
    logger.error('Google Maps API error:', error.message);
    return getMockPlacesData(query, location);
  }
}

function normalizeGooglePlace(place) {
  return {
    name: place.name,
    address: place.formatted_address || place.vicinity || '',
    phone: place.formatted_phone_number || null,
    websiteUrl: place.website || null,
    category: categorizePlace(place.types || []),
    // Store placeId for Google Maps embed
    placeId: place.place_id || null,
    // Store coordinates for map positioning
    latitude: place.geometry?.location?.lat || null,
    longitude: place.geometry?.location?.lng || null,
    // Store up to 10 photos with full URLs
    photos: place.photos?.slice(0, 10).map(p => ({
      reference: p.photo_reference,
      url: p.photo_reference
        ? `https://maps.googleapis.com/maps/api/place/photo?maxwidth=800&photo_reference=${p.photo_reference}&key=${process.env.GOOGLE_MAPS_API_KEY}`
        : null,
      attribution: p.html_attributions?.[0] || 'Google'
    })).filter(p => p.url) || [],
    // Store real reviews with dates
    reviews: place.reviews?.slice(0, 5).map(r => ({
      author: r.author_name,
      rating: r.rating,
      text: r.text,
      date: r.relative_time_description || null,
      profilePhoto: r.profile_photo_url || null
    })) || [],
    // Store overall rating
    rating: place.rating || null,
    reviewCount: place.user_ratings_total || null,
    hours: place.opening_hours?.weekday_text?.join(', ') || null,
    hoursArray: place.opening_hours?.weekday_text || [],
    source: 'google_maps'
  };
}

function categorizePlace(types) {
  const categoryMap = {
    'restaurant': 'Restaurant',
    'food': 'Restaurant',
    'bar': 'Bar',
    'cafe': 'Coffee Shop',
    'hair_care': 'Hair Salon',
    'beauty_salon': 'Beauty Salon',
    'spa': 'Spa',
    'gym': 'Fitness',
    'car_repair': 'Auto Repair',
    'car_dealer': 'Auto Dealer',
    'lawyer': 'Legal Services',
    'accounting': 'Accounting',
    'dentist': 'Dental',
    'doctor': 'Medical',
    'florist': 'Florist',
    'store': 'Retail',
    'lodging': 'Hotel'
  };

  for (const type of types) {
    if (categoryMap[type]) {
      return categoryMap[type];
    }
  }
  return 'Local Business';
}

// ============================================
// YELP FUSION API
// ============================================

export async function searchYelpBusinesses(query, location) {
  const apiKey = process.env.YELP_API_KEY;

  if (!apiKey) {
    logger.info('No Yelp API key, using mock data');
    return getMockPlacesData(query, location);
  }

  try {
    const response = await axios.get(
      'https://api.yelp.com/v3/businesses/search',
      {
        headers: {
          Authorization: `Bearer ${apiKey}`
        },
        params: {
          term: query,
          location: location,
          limit: 20
        }
      }
    );

    const businesses = response.data.businesses || [];

    // Get detailed info for each business
    const detailedBusinesses = await Promise.all(
      businesses.slice(0, 10).map(async (biz) => {
        try {
          const detailsResponse = await axios.get(
            `https://api.yelp.com/v3/businesses/${biz.id}`,
            {
              headers: {
                Authorization: `Bearer ${apiKey}`
              }
            }
          );
          return normalizeYelpBusiness(detailsResponse.data);
        } catch (err) {
          logger.warn(`Failed to get Yelp details for ${biz.name}:`, err.message);
          return normalizeYelpBusiness(biz);
        }
      })
    );

    return detailedBusinesses;
  } catch (error) {
    logger.error('Yelp API error:', error.message);
    return getMockPlacesData(query, location);
  }
}

function normalizeYelpBusiness(business) {
  return {
    name: business.name,
    address: [
      business.location?.address1,
      business.location?.city,
      business.location?.state,
      business.location?.zip_code
    ].filter(Boolean).join(', '),
    phone: business.display_phone || business.phone || null,
    websiteUrl: business.url?.includes('yelp.com') ? null : business.url,
    category: business.categories?.[0]?.title || 'Local Business',
    // Store Yelp ID for potential embed
    yelpId: business.id || null,
    // Store coordinates
    latitude: business.coordinates?.latitude || null,
    longitude: business.coordinates?.longitude || null,
    // Store photos (Yelp provides direct URLs)
    photos: business.photos?.slice(0, 10).map(url => ({
      url,
      attribution: 'Yelp'
    })) || [],
    reviews: [],  // Yelp API requires separate call for reviews
    hours: formatYelpHours(business.hours),
    hoursArray: business.hours?.[0]?.open?.map(h => {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      return `${days[h.day]}: ${formatTime(h.start)}-${formatTime(h.end)}`;
    }) || [],
    rating: business.rating,
    reviewCount: business.review_count,
    source: 'yelp'
  };
}

function formatYelpHours(hours) {
  if (!hours || !hours[0]?.open) return null;

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const formatted = hours[0].open.map(h => {
    const day = days[h.day];
    const start = formatTime(h.start);
    const end = formatTime(h.end);
    return `${day}: ${start}-${end}`;
  });

  return formatted.join(', ');
}

function formatTime(time) {
  const hours = parseInt(time.slice(0, 2));
  const minutes = time.slice(2);
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h = hours % 12 || 12;
  return `${h}:${minutes}${ampm}`;
}

// ============================================
// MOCK DATA FOR OFFLINE MODE
// ============================================

function getMockPlacesData(query, location) {
  const mockBusinesses = [
    {
      name: "Lucky Star Dry Cleaners",
      address: `123 ${location} Street, ${location}`,
      phone: "(555) 111-2222",
      websiteUrl: null,
      category: "Dry Cleaning",
      photos: [],
      reviews: [
        { author: "Amy T.", rating: 5, text: "Fast service and reasonable prices!" }
      ],
      hours: "Mon-Sat: 7AM-7PM",
      source: "mock"
    },
    {
      name: "Mama Rosa's Italian Kitchen",
      address: `456 Main Ave, ${location}`,
      phone: "(555) 333-4444",
      websiteUrl: "http://mamarosas-old.tripod.com",
      category: "Restaurant",
      photos: [],
      reviews: [
        { author: "John K.", rating: 5, text: "Best pasta in town! Family recipes." }
      ],
      hours: "Tue-Sun: 11AM-10PM",
      source: "mock"
    },
    {
      name: "Quick Fix Auto Center",
      address: `789 Industrial Rd, ${location}`,
      phone: "(555) 555-6666",
      websiteUrl: null,
      category: "Auto Repair",
      photos: [],
      reviews: [
        { author: "Mike S.", rating: 4, text: "Honest mechanics, fair prices." }
      ],
      hours: "Mon-Fri: 8AM-6PM, Sat: 9AM-3PM",
      source: "mock"
    },
    {
      name: "Serenity Day Spa",
      address: `321 Wellness Blvd, ${location}`,
      phone: "(555) 777-8888",
      websiteUrl: null,
      category: "Spa",
      photos: [],
      reviews: [
        { author: "Lisa M.", rating: 5, text: "Relaxing atmosphere, professional staff." }
      ],
      hours: "Mon-Sat: 10AM-8PM, Sun: 11AM-6PM",
      source: "mock"
    },
    {
      name: "The Book Nook",
      address: `654 Reader Lane, ${location}`,
      phone: "(555) 999-0000",
      websiteUrl: "https://thebooknook-modern.com",
      category: "Bookstore",
      photos: [],
      reviews: [
        { author: "Emma W.", rating: 5, text: "Great selection and cozy atmosphere!" }
      ],
      hours: "Mon-Sun: 9AM-9PM",
      source: "mock"
    }
  ];

  // Filter by query if provided
  if (query) {
    const queryLower = query.toLowerCase();
    return mockBusinesses.filter(b =>
      b.name.toLowerCase().includes(queryLower) ||
      b.category.toLowerCase().includes(queryLower)
    );
  }

  return mockBusinesses;
}

// ============================================
// BUSINESS DATA ENRICHMENT
// ============================================

export async function enrichBusinessData(business) {
  // Try to fetch additional data from APIs
  const enriched = { ...business };

  // If we have a website, try to check if it's valid/outdated
  if (business.websiteUrl) {
    try {
      const siteCheck = await checkWebsite(business.websiteUrl);
      enriched.websiteStatus = siteCheck;
    } catch (err) {
      enriched.websiteStatus = { accessible: false, error: err.message };
    }
  }

  return enriched;
}

async function checkWebsite(url) {
  try {
    const response = await axios.get(url, {
      timeout: 10000,
      maxRedirects: 5,
      validateStatus: () => true
    });

    const html = response.data?.toString() || '';

    return {
      accessible: response.status < 400,
      statusCode: response.status,
      hasHttps: url.startsWith('https://'),
      hasViewport: html.includes('viewport'),
      hasSocialTags: html.includes('og:') || html.includes('twitter:'),
      approximateAge: estimateWebsiteAge(html)
    };
  } catch (error) {
    return {
      accessible: false,
      error: error.message
    };
  }
}

function estimateWebsiteAge(html) {
  // Very rough heuristics
  if (html.includes('tailwind') || html.includes('react') || html.includes('vue')) {
    return 'modern';
  }
  if (html.includes('bootstrap') || html.includes('jquery')) {
    return 'recent';
  }
  if (html.includes('table') && html.includes('bgcolor')) {
    return 'outdated';
  }
  return 'unknown';
}

export default {
  searchGoogleMapsPlaces,
  searchYelpBusinesses,
  enrichBusinessData
};
