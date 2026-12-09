/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_API_BASE?: string;
  readonly PUBLIC_SG_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}