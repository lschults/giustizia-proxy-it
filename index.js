const express = require('express');
const fetch = require('node-fetch');
const { HttpsProxyAgent } = require('https-proxy-agent');

const app = express();
const proxyUrl = 'http://' + '08340bbe6836ecb9c57b__cr.it:00650368a7673951' + '@' + 'gw.' + 'dataimpulse' + '.com:823';
const agent = new HttpsProxyAgent(proxyUrl);

app.get('/', async (req, res) => {
  const { idufficio = '', registro = 'CC', ruolo = '', anno = '' } = req.query;
  if (!idufficio || !ruolo || !anno) {
    return res.status(400).json({ encontrado: false, debug: 'Parametros ausentes' });
  }

  const logs = [];
  const browserHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json,*/*;q=0.8',
    'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8',
    'Referer': 'https://giustizia.it'
  };

  // Testa consulta pública no Portale Servizi Telematici (PST)
  const pstUrls = [
    `https://giustizia.it{encodeURIComponent(idufficio)}&registro=${encodeURIComponent(registro)}&ruolo=${encodeURIComponent(ruolo)}&anno=${encodeURIComponent(anno)}`,
    `https://giustizia.it{encodeURIComponent(idufficio)}&registro=${encodeURIComponent(registro)}&numeroRuolo=${encodeURIComponent(ruolo)}&annoRuolo=${encodeURIComponent(anno)}`
  ];

  for (const target of pstUrls) {
    try {
      const resp = await fetch(target, {
        agent: agent,
        timeout: 22000,
        headers: browserHeaders
      });
      const text = await resp.text();
      logs.push(`PST ${registro} -> HTTP ${resp.status} (len:${text.length})`);

      if (resp.ok && text && (text.includes('Stato fascicolo') || text.includes('Oggetto') || text.includes('Storico') || text.includes('Giudice'))) {
        const getField = (label) => {
          const m = text.match(new RegExp(label + '[^<]*</[^>]+>\\s*<[^>]+>([^<]+)', 'i'));
          return m ? m[1].trim() : '';
        };
        return res.json({
          encontrado: true,
          stato: getField('Stato fascicolo') || 'Em tramitação (PST Oficial)',
          giudice: getField('Giudice') || 'Designado',
          sezione: getField('Sezione') || registro,
          oggetto: getField('Oggetto') || 'Diritti della cittadinanza',
          sentenzaNumero: getField('Numero sentenza') || '',
          sentenzaData: getField('Data sentenza') || '',
          storico: [],
          parti: []
        });
      }
    } catch (e) {
      logs.push(`PST ${registro} -> Err: ${e.message}`);
    }
  }

  res.json({ encontrado: false, debug: logs.join(' | ') });
});

app.listen(process.env.PORT || 3000, () => console.log('Proxy IT online'));
