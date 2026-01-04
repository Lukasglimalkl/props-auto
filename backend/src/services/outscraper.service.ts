import axios, { AxiosInstance } from 'axios';
import { config } from '../config/index.js';
import { OutscraperPlace } from '../types/index.js';
import { formatPhoneForWhatsApp, delay } from '../utils/index.js';

interface OutscraperResponse {
  id: string;
  status: string;
  data?: OutscraperPlace[][];
}

class OutscraperService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: 'https://api.app.outscraper.com',
      headers: {
        'X-API-KEY': config.outscraper.apiKey,
        'Content-Type': 'application/json',
      },
      timeout: 120000, // 2 minutes
    });
  }

  async scrapeGoogleMaps(
    query: string,
    city: string,
    country: string = 'BR',
    limit: number = 100
  ): Promise<OutscraperPlace[]> {
    try {
      const searchQuery = `${query} in ${city}, ${country}`;

      console.log(`[Outscraper] Starting scrape: "${searchQuery}" (limit: ${limit})`);

      // Start the scraping task
      const response = await this.client.get('/maps/search-v3', {
        params: {
          query: searchQuery,
          limit,
          language: 'pt',
          region: country.toLowerCase(),
          async: false, // Wait for results
        },
      });

      if (!response.data || !Array.isArray(response.data)) {
        console.error('[Outscraper] Invalid response format');
        return [];
      }

      // Flatten the results (Outscraper returns nested arrays)
      const results: OutscraperPlace[] = response.data.flat().filter(Boolean);

      console.log(`[Outscraper] Scraped ${results.length} places`);

      return results;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error('[Outscraper] API Error:', error.response?.data || error.message);

        if (error.response?.status === 402) {
          throw new Error('Outscraper credits exhausted');
        }
      } else {
        console.error('[Outscraper] Error:', error);
      }
      throw error;
    }
  }

  async scrapeGoogleMapsAsync(
    query: string,
    city: string,
    country: string = 'BR',
    limit: number = 100
  ): Promise<string> {
    try {
      const searchQuery = `${query} in ${city}, ${country}`;

      const response = await this.client.get('/maps/search-v3', {
        params: {
          query: searchQuery,
          limit,
          language: 'pt',
          region: country.toLowerCase(),
          async: true, // Return task ID
        },
      });

      const taskId = response.data?.id;

      if (!taskId) {
        throw new Error('No task ID returned');
      }

      console.log(`[Outscraper] Task created: ${taskId}`);
      return taskId;
    } catch (error) {
      console.error('[Outscraper] Error creating task:', error);
      throw error;
    }
  }

  async getTaskResults(taskId: string): Promise<OutscraperPlace[] | null> {
    try {
      const response = await this.client.get<OutscraperResponse>(`/requests/${taskId}`);

      if (response.data.status === 'Pending') {
        return null; // Still processing
      }

      if (response.data.status === 'Success' && response.data.data) {
        return response.data.data.flat().filter(Boolean);
      }

      throw new Error(`Task failed with status: ${response.data.status}`);
    } catch (error) {
      console.error('[Outscraper] Error getting task results:', error);
      throw error;
    }
  }

  async waitForResults(
    taskId: string,
    maxWaitMs: number = 300000, // 5 minutes
    pollIntervalMs: number = 5000
  ): Promise<OutscraperPlace[]> {
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitMs) {
      const results = await this.getTaskResults(taskId);

      if (results !== null) {
        return results;
      }

      await delay(pollIntervalMs);
    }

    throw new Error('Task timed out');
  }

  transformToLead(place: OutscraperPlace, countryCode: string = '55'): {
    businessName: string;
    phone: string | null;
    whatsappNumber: string | null;
    email: string | null;
    website: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    postalCode: string | null;
    latitude: number | null;
    longitude: number | null;
    googlePlaceId: string;
    googleMapsUrl: string | null;
    rating: number | null;
    reviewCount: number | null;
    categories: string[];
    openingHours: Record<string, string> | null;
  } {
    return {
      businessName: place.name,
      phone: place.phone,
      whatsappNumber: place.phone ? formatPhoneForWhatsApp(place.phone, countryCode) : null,
      email: null, // Outscraper doesn't always provide email
      website: place.site,
      address: place.full_address,
      city: place.city,
      state: place.state,
      country: place.country,
      postalCode: place.postal_code,
      latitude: place.latitude,
      longitude: place.longitude,
      googlePlaceId: place.place_id,
      googleMapsUrl: place.google_maps_url,
      rating: place.rating,
      reviewCount: place.reviews,
      categories: place.categories || [],
      openingHours: place.working_hours,
    };
  }
}

export const outscraperService = new OutscraperService();
