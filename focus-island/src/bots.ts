/* Programs that collect pages for AI, or copy whole sites. robots.txt asks them to stay away (vite.config.ts), and the
 * Worker turns away the ones that come for people's data anyway. Search engines and link previews are not on the list. */
export const BOTS = [
  'GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'Claude-Web', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Google-CloudVertexBot', 'GoogleOther', 'Applebot-Extended', 'Amazonbot', 'Amzn-User', 'Meta-ExternalAgent', 'Meta-ExternalFetcher', 'FacebookBot',
  'Bytespider', 'CCBot', 'cohere-ai', 'MistralAI-User', 'DuckAssistBot', 'DeepSeekBot', 'YouBot', 'AI2Bot', 'Diffbot', 'ImagesiftBot', 'Omgilibot', 'Timpibot', 'PanguBot',
  'FirecrawlAgent', 'img2dataset', 'Scrapy', 'HTTrack', 'WebCopier',
];
const LIST = new RegExp(BOTS.join('|'), 'i');
export const isBot = (agent: string): boolean => LIST.test(agent);

export const ROBOTS = `# People, search engines and link previews are welcome.
# Collecting anything here for AI, or copying the site, is not allowed: https://island.blurdec.homes/terms-en
${BOTS.map((b) => `User-agent: ${b}`).join('\n')}
Disallow: /

User-agent: *
Content-Signal: search=yes, ai-input=no, ai-train=no
Allow: /
Disallow: /api/

Sitemap: https://island.blurdec.homes/sitemap.xml
`;
