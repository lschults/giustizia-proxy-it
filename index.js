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

  try {
    // Passo 1: Abre a página pública para obter os cookies de sessão do inPA
    const homeResp = await fetch('https://inpa.gov.it', {
      agent: agent,
      timeout: 18000,
      headers: {
        'User-Agent': ua,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'it-IT,it;q=0.9'
      }
    });

    const rawCookies = homeResp.headers.raw()['set-cookie'] || [];
    const cookieHeader = rawCookies.map(c => c.split(';')[0]).join('; ');

    // Passo 2: Consulta a API oficial usando os cookies obtidos
    const apiUrl = 'https://inpa.gov.it';
    const payload = {
      text: q,
      categoriaId: null,
      regioneId: null,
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

    const resp = await fetch(apiUrl, {
      method: 'POST',
      agent: agent,
      timeout: 22000,
      headers: {
        'User-Agent': ua,
        'Accept': 'application/json, text/plain, */*',
        'Content-Type': 'application/json',
        'Accept-Language': 'it-IT,it;q=0.9',
        'Origin': 'https://inpa.gov.it',
        'Referer': 'https://inpa.gov.it',
        ...(cookieHeader ? { 'Cookie': cookieHeader } : {})
      },
      body: JSON.stringify(payload)
    });

    const text = await resp.text();
    if (!resp.ok) {
      return res.status(200).json({ ok: false, status: resp.status, cookieLen: cookieHeader.length, debug: text.slice(0, 120) });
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
      link: c.id ? ('https://inpa.gov.it' + encodeURIComponent(c.id)) : 'https://inpa.gov.it'
    }));

    res.json({ ok: true, total: json.totalElements || items.length, items });
  } catch (e) {
    res.status(200).json({ ok: false, error: e.message });
  }
});

app.listen(process.env.PORT || 3000, () => console.log('Proxy IT inPA online'));
