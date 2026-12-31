/** Public address of the site (set as SITE_URL by the installer). */
export const siteUrl = () => (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
