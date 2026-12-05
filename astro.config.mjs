// astro.config.mjs
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.ishantjuyal.com',
  redirects: {
    '/projects/tailorup': '/projects',
    '/projects/appvia': '/projects',
    '/projects/loopwise': '/projects',
    '/lab/tailorup': '/projects',
    '/lab/appvia': '/projects',
    '/lab/loopwise': '/projects',

    '/lab': '/projects',
    '/lab/[slug]': '/projects/[slug]',
    '/writing': '/notes',
    '/writing/[...slug]': '/notes/[...slug]',
    '/resume': '/work',
  },
});
