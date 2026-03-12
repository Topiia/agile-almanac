import mongoose from 'mongoose';

/**
 * Validate JWT secret to prevent using weak or default values
 */
const validateJWTSecret = (): void => {
  const jwtSecret = process.env.JWT_SECRET;

  // In test environment, allow missing or shorter secrets (they can be set later)
  if (process.env.NODE_ENV === 'test') {
    if (jwtSecret && jwtSecret.length > 0) {
      console.log('✓ JWT_SECRET present in test environment');
    }
    return;
  }

  if (!jwtSecret) {
    throw new Error('JWT_SECRET is not defined in environment variables');
  }

  // List of weak/default secrets that should never be used
  const weakSecrets = [
    'your-secret-key-change-this-in-production',
    'secret',
    'password',
    'jwt-secret',
    '12345',
    'changeme',
  ];

  // Check if using a weak/default secret
  if (weakSecrets.includes(jwtSecret.toLowerCase())) {
    throw new Error(
      'JWT_SECRET is using a default or weak value. ' +
      'Please use a strong, randomly generated secret of at least 32 characters.'
    );
  }

  // Enforce minimum length (32 characters for security)
  if (jwtSecret.length < 32) {
    throw new Error(
      `JWT_SECRET is too short (${jwtSecret.length} characters). ` +
      'Please use a secret of at least 32 characters for production security.'
    );
  }

  console.log('✓ JWT_SECRET validation passed');
};

export const connectDatabase = async (): Promise<void> => {
  try {
    // Validate JWT secret before connecting to database
    validateJWTSecret();

    const dbUri = process.env.DB_URI;

    if (!dbUri) {
      throw new Error('DB_URI is not defined in environment variables');
    }

    await mongoose.connect(dbUri);
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
});

mongoose.connection.on('error', (error) => {
  console.error('MongoDB error:', error);
});
