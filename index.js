const express = require('express');
const fetch = require('node-fetch');
const crypto = require('crypto');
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
  const baseHeaders = {
    'User-Agent': 'GiustiziaCivile/3.4.0 (Android 14)',
    'Accept': 'application/json',
    'Content-Type': 'application/json',
    'Accept-Language': 'it-IT'
  };

  const logs = [];
  let bearerToken = '';

  // Etapa 1: Handshake anônimo de dispositivo (igual ao app oficial)
  try {
    const devId = crypto.randomUUID();
    const regResp = await fetch(host + '/giustiziacivile/api/v1/dispositivi', {
      method: 'POST',
      agent: agent,
      timeout: 15000,
      headers: baseHeaders,
      body: JSON.stringify({ idDispositivo: devId, sistemaOperativo: 'ANDROID', versioneApp: '3.4.0' })
    });
    const regText = await regResp.text();
    logs.push(`Handshake: HTTP ${regResp.status}`);
    if (regResp.ok && regText) {
      const regJson = JSON.parse(regText);
      bearerToken = regJson.token || regJson.accessToken || regResp.headers.get('authorization') || '';
    }
  } catch (e) {
    logs.push(`Handshake Err: ${e.message}`);
  }

  // Etapa 2: Consulta ao fascículo usando o token obtido
  const authHeaders = Object.assign({}, baseHeaders);
  if (bearerToken) {
    authHeaders['Authorization'] = bearerToken.startsWith('Bearer') ? bearerToken : 'Bearer ' + bearerToken;
  }

  const qs = `?idUfficio=${encodeURIComponent(idufficio)}&registro=${encodeURIComponent(registro)}&numeroRuolo=${encodeURIComponent(ruolo)}&annoRuolo=${encodeURIComponent(anno)}`;
  try {
    const resp = await fetch(host + '/giustiziacivile/api/v1/fascicoli' + qs, {
      agent: agent,
      timeout: 20000,
      headers: authHeaders
    });
    const text = await resp.text();
    logs.push(`${registro} -> HTTP ${resp.status} ${text.slice(0, 80).replace(/<[^>]*>/g, '').trim()}`);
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

  res.json({ encontrado: false, debug: logs.join(' | ') });
});

app.listen(process.env.PORT || 3000, () => console.log('Proxy IT online'));
