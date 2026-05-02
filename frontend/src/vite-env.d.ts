/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BACKEND_URL?: string;
  readonly VITE_COMETCHAT_APP_ID?: string;
  readonly VITE_COMETCHAT_REGION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

