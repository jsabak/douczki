import { serve } from '../scripts/serve.mjs';

export default async function setup(config) {
  const server = await serve(Number(new URL(config.projects[0].use.baseURL).port));
  return () => new Promise((resolve) => server.close(resolve));
}
