/**
 * Rate Limiting Middleware (no external dependencies)
 * ====================================================
 * In-memory rate limiter using a sliding window counter.
 *
 * For production scaling across multiple instances,
 * replace with Redis-based rate limiting.
 */

class RateLimitStore {
    constructor() {
        this.hits = new Map();
        // Cleanup expired entries every 60 seconds
        this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
    }

    /**
     * Increment hit count for a key and return current count
     */
    increment(key, windowMs) {
        const now = Date.now();
        const windowStart = now - windowMs;

        if (!this.hits.has(key)) {
            this.hits.set(key, []);
        }

        const timestamps = this.hits.get(key);

        // Remove expired timestamps
        while (timestamps.length > 0 && timestamps[0] <= windowStart) {
            timestamps.shift();
        }

        // Add current timestamp
        timestamps.push(now);

        return timestamps.length;
    }

    /**
     * Get remaining hits for a key
     */
    getRemaining(key, max, windowMs) {
        const now = Date.now();
        const windowStart = now - windowMs;

        if (!this.hits.has(key)) {
            return max;
        }

        const timestamps = this.hits.get(key);
        const validHits = timestamps.filter((t) => t > windowStart).length;

        return Math.max(0, max - validHits);
    }

    /**
     * Clean up expired entries
     */
    cleanup() {
        const now = Date.now();
        const maxAge = 15 * 60 * 1000; // 15 minutes max window

        for (const [key, timestamps] of this.hits.entries()) {
            // Remove all expired timestamps
            while (timestamps.length > 0 && timestamps[0] <= now - maxAge) {
                timestamps.shift();
            }

            // Remove empty entries
            if (timestamps.length === 0) {
                this.hits.delete(key);
            }
        }
    }

    /**
     * Destroy the cleanup interval
     */
    destroy() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
        }
    }
}

// Shared store singleton
const store = new RateLimitStore();

/**
 * Create a rate limiting middleware
 *
 * @param {Object} options
 * @param {number} options.windowMs - Time window in milliseconds (default: 60000 = 1 minute)
 * @param {number} options.max - Max requests per window (default: 60)
 * @param {string} options.message - Error message when rate limited
 * @param {Function} options.keyGenerator - Custom function to generate the rate limit key
 * @param {boolean} options.skipFailedRequests - Don't count failed requests
 */
function rateLimit(options = {}) {
    const {
        windowMs = 60 * 1000,
        max = 60,
        message = 'Too many requests, please try again later.',
        keyGenerator = null,
        skipSuccessfulRequests = false,
    } = options;

    return (req, res, next) => {
        // Generate key (default: IP + route)
        const key = keyGenerator
            ? keyGenerator(req)
            : `${req.ip || req.connection.remoteAddress}:${req.path}`;

        const currentHits = store.increment(key, windowMs);
        const remaining = Math.max(0, max - currentHits);

        // Set rate limit headers
        res.set('X-RateLimit-Limit', String(max));
        res.set('X-RateLimit-Remaining', String(remaining));
        res.set('X-RateLimit-Reset', String(Math.ceil((Date.now() + windowMs) / 1000)));

        if (currentHits > max) {
            res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
            return res.status(429).json({
                success: false,
                message,
                retryAfter: Math.ceil(windowMs / 1000),
            });
        }

        next();
    };
}

// Pre-configured rate limiters for common use cases
const rateLimiters = {
    // General API: 60 requests per minute
    general: rateLimit({
        windowMs: 60 * 1000,
        max: 60,
        message: 'Too many requests. Please slow down.',
    }),

    // Auth-related: stricter (20 per minute)
    auth: rateLimit({
        windowMs: 60 * 1000,
        max: 20,
        message: 'Too many authentication attempts. Please wait before trying again.',
    }),

    // Game actions: more lenient (120 per minute — fast-paced game)
    gameActions: rateLimit({
        windowMs: 60 * 1000,
        max: 120,
        message: 'Too many game actions. Please slow down.',
    }),

    // Matchmaking: 10 per minute
    matchmaking: rateLimit({
        windowMs: 60 * 1000,
        max: 10,
        message: 'Too many matchmaking requests. Please wait.',
    }),

    // Wallet operations: stricter (15 per minute)
    wallet: rateLimit({
        windowMs: 60 * 1000,
        max: 15,
        message: 'Too many wallet operations. Please wait.',
    }),

    // Lobby create: 5 per minute  
    lobbyCreate: rateLimit({
        windowMs: 60 * 1000,
        max: 5,
        message: 'Too many room creation requests. Please wait.',
    }),
};

module.exports = {
    rateLimit,
    rateLimiters,
};
