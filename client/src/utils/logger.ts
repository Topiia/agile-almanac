/**
 * Centralized logging utility with environment-aware verbosity
 * Provides structured logging with safe error serialization
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
    [key: string]: unknown;
}

interface LogOptions {
    context?: LogContext;
    error?: Error | unknown;
}

class Logger {
    private isDevelopment: boolean;

    constructor() {
        this.isDevelopment = import.meta.env.MODE === 'development';
    }

    /**
     * Sanitize error objects to prevent sensitive data leaks
     */
    private sanitizeError(error: unknown): Record<string, unknown> {
        if (error instanceof Error) {
            return {
                message: error.message,
                name: error.name,
                stack: this.isDevelopment ? error.stack : undefined,
            };
        }

        if (typeof error === 'object' && error !== null) {
            // Remove potentially sensitive fields
            const sanitized: Record<string, unknown> = {};
            const safeKeys = ['message', 'code', 'status', 'statusCode', 'type'];

            for (const key of safeKeys) {
                if (key in error) {
                    sanitized[key] = (error as Record<string, unknown>)[key];
                }
            }

            return sanitized;
        }

        return { value: String(error) };
    }

    /**
     * Format log message with timestamp and level
     */
    private formatMessage(level: LogLevel, message: string): string {
        const timestamp = new Date().toISOString();
        const prefix = this.isDevelopment
            ? `[${timestamp}] [${level.toUpperCase()}]`
            : `[${level.toUpperCase()}]`;
        return `${prefix} ${message}`;
    }

    /**
     * Log a debug message (development only)
     */
    debug(message: string, options?: LogOptions): void {
        if (!this.isDevelopment) return;

        console.debug(this.formatMessage('debug', message));
        if (options?.context) {
            console.debug('Context:', options.context);
        }
        if (options?.error) {
            console.debug('Error:', this.sanitizeError(options.error));
        }
    }

    /**
     * Log an info message
     */
    info(message: string, options?: LogOptions): void {
        console.info(this.formatMessage('info', message));
        if (this.isDevelopment && options?.context) {
            console.info('Context:', options.context);
        }
    }

    /**
     * Log a warning message
     */
    warn(message: string, options?: LogOptions): void {
        console.warn(this.formatMessage('warn', message));
        if (options?.context) {
            console.warn('Context:', options.context);
        }
        if (options?.error) {
            console.warn('Error:', this.sanitizeError(options.error));
        }
    }

    /**
     * Log an error message
     */
    error(message: string, options?: LogOptions): void {
        console.error(this.formatMessage('error', message));

        if (options?.context) {
            console.error('Context:', options.context);
        }

        if (options?.error) {
            const sanitized = this.sanitizeError(options.error);
            console.error('Error:', sanitized);

            // In development, log full error object for debugging
            if (this.isDevelopment && options.error instanceof Error) {
                console.error('Full error:', options.error);
            }
        }

        // TODO: Send to external logging service (e.g., Sentry) in production
        // if (!this.isDevelopment) {
        //   this.sendToExternalService(message, options);
        // }
    }

    /**
     * Placeholder for external service integration
     */
    // private sendToExternalService(message: string, options?: LogOptions): void {
    //   // Integrate with Sentry, LogRocket, or other logging service
    //   // Example: Sentry.captureMessage(message, { level: 'error', extra: options });
    // }
}

// Export singleton instance
export const logger = new Logger();

// Named exports for convenience
export const { debug, info, warn, error } = logger;
