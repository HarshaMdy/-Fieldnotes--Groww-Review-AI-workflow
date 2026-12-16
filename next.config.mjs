import { fileURLToPath } from 'node:url';

export default {
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
  outputFileTracingIncludes: {
    '/load': ['./groww_coursework_2000_reviews.csv'],
    '/insights': ['./groww_coursework_2000_reviews.csv'],
    '/pulse': ['./groww_coursework_2000_reviews.csv', './weekly_product_pulse.md'],
    '/approve': ['./groww_coursework_2000_reviews.csv', './weekly_product_pulse.md'],
    '/api/email-report': ['./groww_coursework_2000_reviews.csv', './weekly_product_pulse.md'],
    '/api/approve': ['./weekly_product_pulse.md'],
    '/api/groww-preview': ['./groww_coursework_2000_reviews.csv'],
    '/api/review-analysis': ['./groww_coursework_2000_reviews.csv'],
  },
};
