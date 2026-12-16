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
  const { q = '', regione = '' } = req.query;
  const apiUrl = 'https://' + 'portale.inpa.gov.it' + '/concorsi-smart/api/concorso-public-area/search-better?page=0&size=30';

  const payload = {
    text: q,
    categoriaId: null,
    regioneId: regione || null,
    status: ['OPEN'],
    settoreId: null,
    provinciaCodice: null,
    dataPubblicazioneDa: null,
    dataPubblicazioneA: null,
    dataScadenzaDa: null,
    dataScadenzaA: null,
    gradoIstruzioneId: null,
    tipoImpiegoId: null,
    salaryMin: null,
    salaryMax: null,
    enteRiferimentoName: null
  };

  try {
    const resp = await fetch(apiUrl, {
      method: 'POST',
      agent: agent,
      timeout: 22000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        'Origin': 'https://inpa.gov.it',
        'Referer': 'https://inpa.gov.it'
      },
      body: JSON.stringify(payload)
    });

    const text = await resp.text();
    if (!resp.ok) {
      return res.status(resp.status).json({ ok: false, status: resp.status, debug: text.slice(0, 150) });
    }

    const json = JSON.parse(text);
    const content = Array.isArray(json.content) ? json.content : [];

    const items = content.map(c => ({
      id: c.id || c.codice || '',
      codice: c.codice || '',
      titolo: c.titolo || c.descrizioneBreve || 'Bando di Concorso Pubblico',
      ente: (c.enteRiferimento && c.enteRiferimento.denominazione) ? c.enteRiferimento.denominazione : (c.nomeEnte || 'Amministrazione Pubblica'),
      regioni: Array.isArray(c.regioni) ? c.regioni.map(r => r.descrizione || r.nome || r).join(', ') : (c.regione || 'Italia'),
      posti: c.numPosti || c.numeroPosti || 1,
      scadenza: c.dataScadenza || c.dataChiusura || '',
      categoria: (c.categoria && c.categoria.descrizione) ? c.categoria.descrizione : '',
      link: c.id ? `https://inpa.gov.it{c.id}` : 'https://inpa.gov.it'
    }));

    res.json({ ok: true, total: json.totalElements || items.length, items });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.listen(process.env.PORT || 3000, () => console.log('Proxy IT inPA online'));
