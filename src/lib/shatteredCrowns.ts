/**
 * The game is about 215 MB, so only the GitHub Pages build serves it (see deploy-pages.yml).
 * Keeping it off Vercel protects the portfolio: running over the free plan's monthly
 * data allowance would pause the whole site.
 */
export const SHATTERED_CROWNS_URL = "https://yukeshworks.github.io/yukesh-works/shattered-crowns/";

/** Installing has to start on the game's own site, so the button opens this page there. */
export const SHATTERED_CROWNS_INSTALL_URL = `${SHATTERED_CROWNS_URL}install.html`;
