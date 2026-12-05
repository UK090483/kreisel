declare namespace NodeJS {
  interface ProcessEnv {
    EMAIL_SERVER_USER: string;
    EMAIL_SERVER_PASSWORD: string;
    EMAIL_SERVER_HOST: string;
    EMAIL_SERVER_PORT: number;
    EMAIL_FROM: string;
    /** Set in preview/dev only: every mail goes to this address instead. */
    EMAIL_REDIRECT_TO?: string;
    AUTH_SECRET: string;
    IRONSESSION_PASSWORD: string;
  }
}
