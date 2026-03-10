/**
 * Input Validation Middleware (lightweight, no external dependencies)
 * =================================================================
 * Custom validation helpers for all backend services.
 * Avoids adding Joi/Zod as dependencies to keep services lightweight.
 */

/**
 * Validate request body against a schema definition
 * Schema format: { fieldName: { type, required, min, max, pattern, custom } }
 */
function validate(schema) {
    return (req, res, next) => {
        const errors = [];
        const body = req.body || {};

        for (const [field, rules] of Object.entries(schema)) {
            const value = body[field];

            // Required check
            if (rules.required && (value === undefined || value === null || value === '')) {
                errors.push(`${field} is required`);
                continue;
            }

            // Skip further checks if field is not provided and not required
            if (value === undefined || value === null) continue;

            // Type check
            if (rules.type === 'string' && typeof value !== 'string') {
                errors.push(`${field} must be a string`);
                continue;
            }
            if (rules.type === 'number' && (typeof value !== 'number' || isNaN(value))) {
                errors.push(`${field} must be a number`);
                continue;
            }
            if (rules.type === 'integer') {
                if (!Number.isInteger(value)) {
                    errors.push(`${field} must be an integer`);
                    continue;
                }
            }
            if (rules.type === 'boolean' && typeof value !== 'boolean') {
                errors.push(`${field} must be a boolean`);
                continue;
            }

            // String-specific checks
            if (typeof value === 'string') {
                if (rules.minLength && value.length < rules.minLength) {
                    errors.push(`${field} must be at least ${rules.minLength} characters`);
                }
                if (rules.maxLength && value.length > rules.maxLength) {
                    errors.push(`${field} must be at most ${rules.maxLength} characters`);
                }
                if (rules.pattern && !rules.pattern.test(value)) {
                    errors.push(rules.patternMessage || `${field} has an invalid format`);
                }
                if (rules.trim) {
                    req.body[field] = value.trim();
                }
            }

            // Number-specific checks
            if (typeof value === 'number') {
                if (rules.min !== undefined && value < rules.min) {
                    errors.push(`${field} must be at least ${rules.min}`);
                }
                if (rules.max !== undefined && value > rules.max) {
                    errors.push(`${field} must be at most ${rules.max}`);
                }
            }

            // Custom validator
            if (rules.custom) {
                const customError = rules.custom(value, body);
                if (customError) {
                    errors.push(customError);
                }
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors,
            });
        }

        next();
    };
}

/**
 * Validate query parameters
 */
function validateQuery(schema) {
    return (req, res, next) => {
        const errors = [];
        const query = req.query || {};

        for (const [field, rules] of Object.entries(schema)) {
            let value = query[field];

            // Convert string query params to expected types
            if (value !== undefined && rules.type === 'number') {
                value = Number(value);
                if (isNaN(value)) {
                    errors.push(`${field} must be a valid number`);
                    continue;
                }
                req.query[field] = value;
            }
            if (value !== undefined && rules.type === 'integer') {
                value = parseInt(value, 10);
                if (isNaN(value)) {
                    errors.push(`${field} must be a valid integer`);
                    continue;
                }
                req.query[field] = value;
            }

            if (rules.required && (value === undefined || value === '')) {
                errors.push(`Query parameter ${field} is required`);
                continue;
            }

            if (value === undefined) continue;

            if (typeof value === 'number') {
                if (rules.min !== undefined && value < rules.min) {
                    errors.push(`${field} must be at least ${rules.min}`);
                }
                if (rules.max !== undefined && value > rules.max) {
                    errors.push(`${field} must be at most ${rules.max}`);
                }
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors,
            });
        }

        next();
    };
}

/**
 * Validate URL parameters
 */
function validateParams(schema) {
    return (req, res, next) => {
        const errors = [];
        const params = req.params || {};

        for (const [field, rules] of Object.entries(schema)) {
            const value = params[field];

            if (rules.required && (!value || value === '')) {
                errors.push(`URL parameter ${field} is required`);
                continue;
            }

            if (!value) continue;

            if (rules.pattern && !rules.pattern.test(value)) {
                errors.push(rules.patternMessage || `${field} has an invalid format`);
            }

            if (rules.minLength && value.length < rules.minLength) {
                errors.push(`${field} must be at least ${rules.minLength} characters`);
            }

            if (rules.maxLength && value.length > rules.maxLength) {
                errors.push(`${field} must be at most ${rules.maxLength} characters`);
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors,
            });
        }

        next();
    };
}

// =============================================
// Pre-defined validation schemas for each service
// =============================================

const schemas = {
    // User Service
    register: {
        username: {
            type: 'string',
            required: true,
            minLength: 3,
            maxLength: 50,
            trim: true,
            pattern: /^[a-zA-Z0-9_]+$/,
            patternMessage: 'Username can only contain letters, numbers, and underscores',
        },
    },

    updateProfile: {
        username: {
            type: 'string',
            minLength: 3,
            maxLength: 50,
            trim: true,
            pattern: /^[a-zA-Z0-9_]+$/,
            patternMessage: 'Username can only contain letters, numbers, and underscores',
        },
        avatar_url: {
            type: 'string',
            maxLength: 500,
        },
    },

    // Lobby Service
    createRoom: {
        entry_fee: {
            type: 'integer',
            min: 0,
            max: 10000,
        },
    },

    joinRoom: {
        roomCode: {
            required: true,
            type: 'string',
            minLength: 6,
            maxLength: 6,
            pattern: /^[A-Z0-9]+$/,
            patternMessage: 'Room code must be 6 alphanumeric characters',
        },
    },

    // Wallet Service
    walletTransaction: {
        amount: {
            type: 'integer',
            required: true,
            min: 1,
            max: 1000000,
        },
        description: {
            type: 'string',
            maxLength: 200,
        },
    },

    // Query params
    pagination: {
        limit: {
            type: 'integer',
            min: 1,
            max: 100,
        },
        offset: {
            type: 'integer',
            min: 0,
        },
    },
};

module.exports = {
    validate,
    validateQuery,
    validateParams,
    schemas,
};
