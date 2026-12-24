import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import deploymentConfig from './deployment.config.json';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const shellApiUrl = process.env.VITE_API_URL || process.env.API_BASE_URL;
  const apiUrl = mode === 'production'
    ? shellApiUrl || deploymentConfig.apiBaseUrl
    : shellApiUrl || env.VITE_API_URL || env.API_BASE_URL || '/api';
  if (mode === 'production') {
    let parsedApiUrl;
    try {
      parsedApiUrl = new URL(apiUrl);
    } catch {
      throw new Error('Configure the production Render API URL as VITE_API_URL or API_BASE_URL.');
    }
    if (parsedApiUrl.protocol !== 'https:' || !parsedApiUrl.pathname.replace(/\/+$/, '').endsWith('/api')) {
      throw new Error('The production API URL must use HTTPS and end in /api.');
    }
  }

  return {
    define: {
      __API_BASE_URL__: JSON.stringify(apiUrl || '')
    },
    plugins: [react()],
    server: {
      proxy: {
        '/api': 'http://localhost:3000'
      }
    }
  };
});
