# Portfolio

The home page introduces the owner and links to selected work at `/work`. Case-study copy and evidence links live in `src/content/caseStudies.ts`.

To enable a direct interview contact link, set `contactEmail` in `src/content/profile.ts` or set `VITE_CONTACT_EMAIL` in the frontend build environment. This address is public in the generated site. Without it, the contact section links to the GitHub profile.

The author's display name and role are in `src/content/profile.ts`. The site's own name, tagline, description, logo and favicon are in `src/brand/brand.json` and `src/brand/assets/` (see "Renaming the site" in the README); `index.html` takes its title, description and favicon from there.
