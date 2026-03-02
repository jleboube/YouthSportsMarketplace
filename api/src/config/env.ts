export interface AppConfig {
  nodeEnv: string;
  port: number;

  postgres: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };

  redis: {
    host: string;
    port: number;
  };

  jwt: {
    secret: string;
    refreshSecret: string;
    expiresIn: string;
    refreshExpiresIn: string;
  };

  stripe: {
    secretKey: string;
    webhookSecret: string;
    platformFeePercent: number;
  };

  smtp: {
    host: string;
    port: number;
    from: string;
  };

  twilio: {
    accountSid: string;
    authToken: string;
    phoneNumber: string;
  };

  checkr: {
    apiKey: string;
    webhookSecret: string;
  };
}

function requiredInProduction(key: string, fallback: string): string {
  const value = process.env[key];
  if (!value && process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value || fallback;
}

export const config: AppConfig = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.API_PORT || '4000', 10),

  postgres: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
    database: process.env.POSTGRES_DB || 'coachconnect',
    user: process.env.POSTGRES_USER || 'coachconnect',
    password: process.env.POSTGRES_PASSWORD || 'coachconnect_dev',
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },

  jwt: {
    secret: requiredInProduction('JWT_SECRET', 'dev-jwt-secret-change-in-production'),
    refreshSecret: requiredInProduction('JWT_REFRESH_SECRET', 'dev-jwt-refresh-secret'),
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    platformFeePercent: parseInt(process.env.STRIPE_PLATFORM_FEE_PERCENT || '15', 10),
  },

  smtp: {
    host: process.env.SMTP_HOST || 'maildev',
    port: parseInt(process.env.SMTP_PORT || '1025', 10),
    from: process.env.SMTP_FROM || 'noreply@coachconnect.local',
  },

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || '',
  },

  checkr: {
    apiKey: process.env.CHECKR_API_KEY || '',
    webhookSecret: process.env.CHECKR_WEBHOOK_SECRET || '',
  },
};
