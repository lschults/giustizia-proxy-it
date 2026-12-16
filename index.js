const express = require('express');
const fetch = require('node-fetch');
const { HttpsProxyAgent } = require('https-proxy-agent');

const app = express();
const proxyUrl = 'http://' + '08340bbe6836ecb9c57b__cr.it:00650368a7673951' + '@' + 'gw.' + 'dataimpulse' + '.com:823';
const agent = new HttpsProxyAgent(proxyUrl);

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'Radar Italiano Proxy IT', endpoints: ['/inpa'] });
});

app.get('/inpa', async (req, res) => {
  const { q = '' } = req.query;
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
  const feedUrl = 'https://www.' + 'inpa.' + 'gov.it/feed/';

  try {
    const resp = await fetch(feedUrl, {
      agent: agent,
      timeout: 22000,
      headers: {
        'User-Agent': ua,
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
        'Accept-Language': 'it-IT,it;q=0.9'
      }
    });

    const xml = await resp.text();
    if (!resp.ok) {
      return res.status(200).json({ ok: false, status: resp.status, debug: xml.slice(0, 120) });
    }

    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const queryLower = q.trim().toLowerCase();

    const extractTag = (block, tag) => {
      const m = block.match(new RegExp('<' + tag + '[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/' + tag + '>', 'i'));
      return m ? m[1].replace(/<[^>]+>/g, '').trim() : '';
    };

    const items = itemMatches.map((block, idx) => {
      const titolo = extractTag(block, 'title') || 'Bando inPA';
      const link = extractTag(block, 'link') || 'https://inpa.gov.it';
      const pubDate = extractTag(block, 'pubDate');
      const desc = extractTag(block, 'description');

      return {
        id: String(idx + 1),
        codice: 'INPA-' + (idx + 1),
        titolo: titolo,
        ente: desc ? desc.slice(0, 85) + (desc.length > 85 ? '...' : '') : 'Portale del Reclutamento (inPA)',
        regioni: 'Italia (inPA Oficial)',
        posti: 1,
        scadenza: pubDate || '',
        link: link
      };
    }).filter(item => !queryLower || item.titolo.toLowerCase().includes(queryLower) || item.ente.toLowerCase().includes(queryLower));

    res.json({ ok: true, total: items.length, items });
  } catch (e) {
    res.status(200).json({ ok: false, error: e.message });
  }
});

app.listen(process.env.PORT || 3000, () => console.log('Proxy IT inPA online'));
