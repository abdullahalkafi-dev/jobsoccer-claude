import { createHash } from "crypto";
import redisClient from "../../shared/redis/redisClient";

/**
 * Service to manage top search terms for different entity types
 * Uses Redis sorted sets to maintain search term frequencies
 */

export enum SearchEntityType {
  JOB = 'job',
  CANDIDATE = 'candidate',
  EMPLOYER = 'employer'
}

const MAX_RESULTS = 5;

/**
 * Privacy rule for "popular searches" (security item D5): a word is shown to everyone only when at
 * least this many different signed-in people searched it. One person (or one visitor) repeating a
 * search, or typing somebody's name or e-mail, can therefore never make it appear.
 */
export const MIN_DIFFERENT_SEARCHERS = 3;
const MAX_TERM_LENGTH = 40;
/** How many top terms are checked to find enough that pass the rule. */
const CANDIDATES_TO_CHECK = 50;

/** Terms that look like personal data are never shown: e-mail addresses, phone numbers, links. */
export const looksPrivate = (term: string): boolean =>
  term.length > MAX_TERM_LENGTH ||
  /[@:/\\]/.test(term) ||
  (term.match(/\d/g)?.length ?? 0) >= 5;

const getWhoKey = (entityType: SearchEntityType, term: string): string =>
  `search:who:${entityType}:${term}`;

/** Searchers are stored as a short one-way hash, never as an account id. Visitors share one "guest" bucket. */
const searcherHash = (searcherId?: string): string =>
  createHash("sha256").update(searcherId || "guest").digest("hex").slice(0, 16);

/**
 * Get the Redis key for a specific entity type
 */
const getKey = (entityType: SearchEntityType): string => {
  return `search:history:${entityType}`;
};

/**
 * Record a search term
 * Increments the score (count) of the search term in the sorted set
 */
const recordSearch = async (
  entityType: SearchEntityType,
  searchTerm: string,
  searcherId?: string
): Promise<void> => {
  try {
    if (!searchTerm || searchTerm.trim().length === 0) {
      return;
    }

    const normalizedTerm = searchTerm.trim().toLowerCase();
    const key = getKey(entityType);
    
    await redisClient.ensureConnected();
    
    if (looksPrivate(normalizedTerm)) return;

    // Increment the score of the search term
    await redisClient.client.zincrby(key, 1, normalizedTerm);

    // Remember who searched it (hashed), to count different people
    const whoKey = getWhoKey(entityType, normalizedTerm);
    await redisClient.client.sadd(whoKey, searcherHash(searcherId));
    await redisClient.client.expire(whoKey, 30 * 24 * 60 * 60);
    
    // Set expiry to 30 days (optional - keeps data fresh)
    await redisClient.client.expire(key, 30 * 24 * 60 * 60);
  } catch (error) {
    console.error(`Error recording search for ${entityType}:`, error);
    // Don't throw - search history is non-critical
  }
};

/**
 * Get top N search terms for an entity type
 * Returns terms ordered by frequency (most searched first)
 */
const getTopSearches = async (entityType: SearchEntityType, limit: number = MAX_RESULTS): Promise<string[]> => {
  try {
    const key = getKey(entityType);
    
    await redisClient.ensureConnected();
    
    // Most searched first, then keep only terms that enough different people searched
    const results = await redisClient.client.zrevrange(key, 0, CANDIDATES_TO_CHECK - 1);
    const counts = await Promise.all(
      results.map((term) => redisClient.client.scard(getWhoKey(entityType, term)))
    );
    return results
      .filter((term, i) => !looksPrivate(term) && counts[i] >= MIN_DIFFERENT_SEARCHERS)
      .slice(0, limit);
  } catch (error) {
    console.error(`Error getting top searches for ${entityType}:`, error);
    return [];
  }
};

/**
 * Get top 5 searches for all entity types
 * Returns an object with job, candidate, and employer search terms
 */
const getAllTopSearches = async (): Promise<{
  jobs: string[];
  candidates: string[];
  employers: string[];
}> => {
  try {
    const [jobs, candidates, employers] = await Promise.all([
      getTopSearches(SearchEntityType.JOB),
      getTopSearches(SearchEntityType.CANDIDATE),
      getTopSearches(SearchEntityType.EMPLOYER)
    ]);

    return {
      jobs,
      candidates,
      employers
    };
  } catch (error) {
    console.error('Error getting all top searches:', error);
    return {
      jobs: [],
      candidates: [],
      employers: []
    };
  }
};

/**
 * Get top searches with their counts
 */
const getTopSearchesWithCounts = async (entityType: SearchEntityType, limit: number = MAX_RESULTS): Promise<Array<{ term: string; count: number }>> => {
  try {
    const key = getKey(entityType);
    
    await redisClient.ensureConnected();
    
    // Get top terms with scores
    const results = await redisClient.client.zrevrange(key, 0, limit - 1, 'WITHSCORES');
    
    // Parse results into term-count pairs
    const searchTerms: Array<{ term: string; count: number }> = [];
    for (let i = 0; i < results.length; i += 2) {
      searchTerms.push({
        term: results[i],
        count: parseInt(results[i + 1], 10)
      });
    }
    
    return searchTerms;
  } catch (error) {
    console.error(`Error getting top searches with counts for ${entityType}:`, error);
    return [];
  }
};

/**
 * Clear search history for a specific entity type
 */
const clearSearchHistory = async (entityType: SearchEntityType): Promise<void> => {
  try {
    const key = getKey(entityType);
    await redisClient.del(key);
  } catch (error) {
    console.error(`Error clearing search history for ${entityType}:`, error);
    throw error;
  }
};

/**
 * Clear all search histories
 */
const clearAllSearchHistories = async (): Promise<void> => {
  try {
    await Promise.all([
      clearSearchHistory(SearchEntityType.JOB),
      clearSearchHistory(SearchEntityType.CANDIDATE),
      clearSearchHistory(SearchEntityType.EMPLOYER)
    ]);
  } catch (error) {
    console.error('Error clearing all search histories:', error);
    throw error;
  }
};

export const SearchHistoryService = {
  recordSearch,
  getTopSearches,
  getAllTopSearches,
  getTopSearchesWithCounts,
  clearSearchHistory,
  clearAllSearchHistories,
};
