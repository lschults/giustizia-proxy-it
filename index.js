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

  const host = 'https://' + 'mob1.' + 'giustiziacivile.' + 'gov.it';
  const qs = `?idUfficio=${encodeURIComponent(idufficio)}&registro=${encodeURIComponent(registro)}&numeroRuolo=${encodeURIComponent(ruolo)}&annoRuolo=${encodeURIComponent(anno)}`;
  const urls = [
    host + '/giustiziacivile/api/v1/fascicoli' + qs,
    host + '/giustiziacivile/api/v2/fascicoli' + qs
  ];

  const logs = [];
  for (const target of urls) {
    try {
      const resp = await fetch(target, {
        agent: agent,
        timeout: 20000,
        headers: {
          'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 14; Pixel 8 Build/UQ1A.240205.004)',
          'X-Requested-With': 'it.giustizia.giustiziacivile',
          'Accept': 'application/json',
          'Accept-Language': 'it-IT,it;q=0.9'
        }
      });
      const text = await resp.text();
      const srv = resp.headers.get('server') || '';
      const auth = resp.headers.get('www-authenticate') || '';
      logs.push(`${registro} -> HTTP ${resp.status} [${srv} ${auth}] ${text.slice(0, 60).replace(/<[^>]*>/g, '').trim()}`);
      if (resp.ok && text) {
        const json = JSON.parse(text);
        if (json && (json.statoFascicolo || json.storico || json.idFascicolo || json.eventi)) {
          return res.json({
            encontrado: true,
            stato: json.statoFascicolo || json.stato || 'Em tramitação',
            giudice: json.giudice || json.nomeGiudice || 'Designado',
            sezione: json.sezione || registro,
            oggetto: json.oggetto || 'Diritti della cittadinanza',
            sentenzaNumero: json.numeroSentenza || '',
            sentenzaData: json.dataSentenza || '',
            storico: json.storico || json.eventi || [],
            parti: json.parti || []
          });
        }
      }
    } catch (e) {
      logs.push(`${registro} -> Err: ${e.message}`);
    }
  }

  res.json({ encontrado: false, debug: logs.join(' | ') });
});

app.listen(process.env.PORT || 3000, () => console.log('Proxy IT online'));
