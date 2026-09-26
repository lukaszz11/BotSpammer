// language: JavaScript, file: bot5-5.js, target: Node.js 18+, mineflayer
// *pelna wersja + viewer 3D*
// *instalacja: npm install mineflayer socks socks-proxy-agent prismarine-viewer express*
// *uruchomienie: node bot5-5.js*

const mineflayer = require('mineflayer');
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const { SocksClient } = require('socks');
const { ProxyAgent } = require('socks-proxy-agent');
const { mineflayer: viewer } = require('prismarine-viewer');

const C = {
  reset: '\x1b[0m', dim: '\x1b[2m', bold: '\x1b[1m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m',
  blue: '\x1b[34m', magenta: '\x1b[35m', cyan: '\x1b[36m', gray: '\x1b[90m',
};

const DOMYSLNA_KONFIG = {
  host: 'donutffa.cldly.gg',
  port: 27973,
  version: '1.21.11',
  sloty: 5,
  opoznienieNowyBot: [3000, 8000],
  opoznienieStartowe: [3000, 5000],
  hasloRejestracji: 'Haslo123',
  prefixBota: 'Bot',
  trybNickow: 'sekwencyjny',
  customNicki: ['Steve', 'Alex', 'Notch'],
  rejestracjaDelay: 2000,
  chodzenie: true,
  chodzenieInterwal: [3000, 8000],
  antiAfk: true,
  antiAfkInterwal: [20000, 60000],
  throttleDelay: 20000,
  pokazChat: true,
  pokazEventy: true,
  spamInterwal: [800, 2000],
  uzywajProxy: false,
  maxRetryProxy: 3,
  humanHotbar: true,
  humanCrouch: true,
  humanReply: true,
  humanToss: true,
  watchdog: true,
  proactiveReconnect: true,
  autosave: true,
  logDoPliku: false,
  sprawdzProxyPrzyStarcie: false,
  adaptiveJoinDelay: true,
  nocnySleep: false,
  nocnySleepOd: 2,
  nocnySleepDo: 6,
  chatFloodLimit: 10,
  chatFloodOkno: 10000,
  viewer: false,
  viewerPortStart: 3000,
};

const PLIK_KONFIG = path.join(__dirname, 'config.json');
const PLIK_PROXY = path.join(__dirname, 'proxies.txt');
const PLIK_LOG = path.join(__dirname, 'boty.log');
const PLIK_STATS = path.join(__dirname, 'stats.csv');

let BOTY_STARTUJA = false;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  historySize: 300,
});

function zapiszLog(msg) {
  if (!KONFIG.logDoPliku) return;
  try {
    const t = new Date().toISOString();
    fs.appendFileSync(PLIK_LOG, `[${t}] ${msg.replace(/\x1b\[[0-9;]*m/g, '')}\n`);
  } catch (e) {}
}

function log(msg) {
  const t = new Date().toTimeString().slice(0, 8);
  process.stdout.write(`\r\x1b[K${C.gray}[${t}]${C.reset} ${msg}\n`);
  zapiszLog(msg);
  if (BOTY_STARTUJA) rl.prompt(true);
}

function logSurowe(msg) {
  process.stdout.write(`\r\x1b[K${msg}\n`);
  zapiszLog(msg);
  if (BOTY_STARTUJA) rl.prompt(true);
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let PROXY_LISTA = [];
let PROXY_DOBRE = new Set();

function zaladujProxy() {
  PROXY_LISTA = [];
  PROXY_DOBRE.clear();
  try {
    if (!fs.existsSync(PLIK_PROXY)) {
      log(`${C.yellow}[!] brak proxies.txt — boty pójdą bez proxy${C.reset}`);
      return;
    }
    const linie = fs.readFileSync(PLIK_PROXY, 'utf8').split('\n');
    for (const linia of linie) {
      const t = linia.trim();
      if (!t || t.startsWith('#')) continue;
      const czesci = t.split(':');
      if (czesci.length >= 2) {
        PROXY_LISTA.push({ ip: czesci[0], port: parseInt(czesci[1]) });
      }
    }
    log(`${C.green}✓${C.reset} wczytano ${PROXY_LISTA.length} proxy`);
  } catch (e) {
    log(`${C.red}✗ błąd proxy: ${e.message}${C.reset}`);
  }
}

function losoweProxy() {
  if (PROXY_LISTA.length === 0) return null;
  if (PROXY_DOBRE.size > 0 && Math.random() < 0.9) {
    const dobre = [...PROXY_DOBRE];
    const ip = dobre[Math.floor(Math.random() * dobre.length)];
    return PROXY_LISTA.find(p => p.ip === ip) || PROXY_LISTA[0];
  }
  return PROXY_LISTA[Math.floor(Math.random() * PROXY_LISTA.length)];
}

function zrobConnectProxy(proxy) {
  return (client) => {
    SocksClient.createConnection({
      proxy: { host: proxy.ip, port: proxy.port, type: 5 },
      command: 'connect',
      destination: { host: KONFIG.host, port: KONFIG.port },
      timeout: 15000,
    }, (err, info) => {
      if (err) { client.emit('error', err); return; }
      try {
        client.setSocket(info.socket);
        client.emit('connect');
      } catch (e) {
        client.emit('error', e);
      }
    });
  };
}

async function testujProxy(proxy, timeout = 3000) {
  return new Promise((resolve) => {
    let ok = false;
    const t = setTimeout(() => { if (!ok) resolve(false); }, timeout);
    SocksClient.createConnection({
      proxy: { host: proxy.ip, port: proxy.port, type: 5 },
      command: 'connect',
      destination: { host: '1.1.1.1', port: 443 },
      timeout: timeout,
    }, (err, info) => {
      clearTimeout(t);
      if (err) { resolve(false); return; }
      ok = true;
      try { info.socket.destroy(); } catch (e) {}
      resolve(true);
    });
  });
}

async function sprawdzWszystkieProxy() {
  if (PROXY_LISTA.length === 0) { log('brak proxy do sprawdzenia'); return; }
  log(`sprawdzam ${PROXY_LISTA.length} proxy...`);
  let ok = 0;
  for (const p of PROXY_LISTA) {
    const wynik = await testujProxy(p);
    if (wynik) { PROXY_DOBRE.add(p.ip); ok++; }
  }
  log(`${C.green}✓${C.reset} działa: ${ok}/${PROXY_LISTA.length}`);
}

function zaladujKonfig() {
  try {
    if (fs.existsSync(PLIK_KONFIG)) {
      const dane = JSON.parse(fs.readFileSync(PLIK_KONFIG, 'utf8'));
      return { ...DOMYSLNA_KONFIG, ...dane };
    }
  } catch (e) {}
  return { ...DOMYSLNA_KONFIG };
}

function zapiszKonfig() {
  try {
    fs.writeFileSync(PLIK_KONFIG, JSON.stringify(KONFIG, null, 2));
    log(`${C.green}✓ zapisano config.json${C.reset}`);
  } catch (e) {
    log(`${C.red}✗ błąd zapisu: ${e.message}${C.reset}`);
  }
}

let KONFIG = zaladujKonfig();
zaladujProxy();

setInterval(() => {
  if (KONFIG.autosave) {
    try { fs.writeFileSync(PLIK_KONFIG, JSON.stringify(KONFIG, null, 2)); } catch (e) {}
  }
}, 60000);

let LICZNIK_BOTOW = 0;
let AKTYWNE_BOTY = 0;
let LACZNIE_WYSLANE = 0;
let BLOKADA_DO = 0;
let ZATRZYMANE = false;
let HISTORIA = [];
let HISTORIA_IDX = -1;
let START_CZAS = Date.now();

const BOTY = new Map();
const TRZYMANE_KLAWISZE = new Map();
const FOLLOW_TARGET = new Map();
const SPAM_STAN = new Map();
const BOT_STATS = new Map();

rl.on('line', (linia) => {
  if (BOTY_STARTUJA) {
    HISTORIA.push(linia);
    HISTORIA_IDX = HISTORIA.length;
    obsluzKomende(linia);
  } else {
    obsluzMenu(linia);
  }
});

process.stdin.on('keypress', (str, key) => {
  if (!key || !BOTY_STARTUJA) return;
  if (key.name === 'up') {
    if (HISTORIA_IDX > 0) {
      HISTORIA_IDX--;
      process.stdout.write('\r\x1b[K');
      rl.write(null, { ctrl: true, name: 'u' });
      rl.write(HISTORIA[HISTORIA_IDX]);
    }
  } else if (key.name === 'down') {
    if (HISTORIA_IDX < HISTORIA.length - 1) {
      HISTORIA_IDX++;
      process.stdout.write('\r\x1b[K');
      rl.write(null, { ctrl: true, name: 'u' });
      rl.write(HISTORIA[HISTORIA_IDX]);
    } else {
      HISTORIA_IDX = HISTORIA.length;
      process.stdout.write('\r\x1b[K');
      rl.write(null, { ctrl: true, name: 'u' });
    }
  }
});

function nastepnyIndex() { LICZNIK_BOTOW++; return LICZNIK_BOTOW; }

function generujNick(index) {
  if (KONFIG.trybNickow === 'custom' && KONFIG.customNicki.length > 0)
    return KONFIG.customNicki[(index - 1) % KONFIG.customNicki.length];
  if (KONFIG.trybNickow === 'losowy') {
    const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', Cif = '0123456789';
    let s = '';
    for (let i = 0; i < 3; i++) s += L[Math.floor(Math.random() * L.length)];
    for (let i = 0; i < 3; i++) s += Cif[Math.floor(Math.random() * Cif.length)];
    return `${KONFIG.prefixBota}${s}${index}`;
  }
  return `${KONFIG.prefixBota}${String(index).padStart(4, '0')}`;
}

function initStats(nick) {
  BOT_STATS.set(nick, {
    nick, czasStart: Date.now(), czasKoniec: 0,
    wiadomosci: 0, ruchy: 0, kicki: 0, reconnects: 0,
  });
}

function zapiszStatsDoCSV() {
  try {
    const linie = ['nick,czasSek,wiadomosci,ruchy,kicki'];
    for (const s of BOT_STATS.values()) {
      const czasSek = Math.floor(((s.czasKoniec || Date.now()) - s.czasStart) / 1000);
      linie.push(`${s.nick},${czasSek},${s.wiadomosci},${s.ruchy},${s.kicki}`);
    }
    fs.writeFileSync(PLIK_STATS, linie.join('\n'));
    log(`${C.green}✓ zapisano stats.csv${C.reset}`);
  } catch (e) {
    log(`${C.red}✗ ${e.message}${C.reset}`);
  }
}function startSpam(bot, nick, tekst, interwal) {
  const stary = SPAM_STAN.get(nick);
  if (stary && stary.dziala) stary.dziala = false;
  const stan = { tekst, dziala: true, interwal: interwal || KONFIG.spamInterwal, wyslane: 0 };
  SPAM_STAN.set(nick, stan);
  (async () => {
    while (bot.entity && !ZATRZYMANE) {
      const s = SPAM_STAN.get(nick);
      if (!s || !s.dziala) break;
      try {
        bot.chat(s.tekst);
        s.wyslane++;
        const st = BOT_STATS.get(nick);
        if (st) st.wiadomosci++;
      } catch (e) { break; }
      const [a, b] = s.interwal;
      await sleep(randomBetween(a, b));
    }
  })();
}

function stopSpam(nick) {
  const s = SPAM_STAN.get(nick);
  if (s) s.dziala = false;
}

function startChodzenie(bot, nick) {
  const akcje = ['forward', 'back', 'left', 'right', 'jump', 'look'];
  (async () => {
    while (!bot.entity && !ZATRZYMANE) await sleep(500);
    while (bot.entity && !ZATRZYMANE) {
      await sleep(randomBetween(...KONFIG.chodzenieInterwal));
      if (!bot.entity) return;
      const trzymane = TRZYMANE_KLAWISZE.get(nick);
      if (trzymane && trzymane.size > 0) continue;
      if (FOLLOW_TARGET.get(nick)) continue;
      const akcja = akcje[Math.floor(Math.random() * akcje.length)];
      try {
        switch (akcja) {
          case 'forward':
            bot.setControlState('forward', true);
            setTimeout(() => { try { bot.setControlState('forward', false); } catch(e){} }, 800);
            break;
          case 'back':
            bot.setControlState('back', true);
            setTimeout(() => { try { bot.setControlState('back', false); } catch(e){} }, 800);
            break;
          case 'left':
            bot.setControlState('left', true);
            setTimeout(() => { try { bot.setControlState('left', false); } catch(e){} }, 600);
            break;
          case 'right':
            bot.setControlState('right', true);
            setTimeout(() => { try { bot.setControlState('right', false); } catch(e){} }, 600);
            break;
          case 'jump':
            bot.setControlState('jump', true);
            setTimeout(() => { try { bot.setControlState('jump', false); } catch(e){} }, 200);
            break;
          case 'look':
            bot.look(Math.random() * Math.PI * 2, (Math.random() - 0.5) * Math.PI, true);
            break;
        }
        const st = BOT_STATS.get(nick);
        if (st) st.ruchy++;
        log(`[🚶] ${nick} ${akcja}`);
      } catch (e) {}
    }
  })();
}

function startAntiAfk(bot, nick) {
  (async () => {
    while (bot.entity && !ZATRZYMANE) {
      await sleep(randomBetween(...KONFIG.antiAfkInterwal));
      if (!bot.entity) return;
      try {
        const a = ['jump','sneak','look','swing'][Math.floor(Math.random()*4)];
        if (a === 'jump') {
          bot.setControlState('jump', true);
          setTimeout(() => { try { bot.setControlState('jump', false); } catch(e){} }, 200);
        } else if (a === 'sneak') {
          bot.setControlState('sneak', true);
          setTimeout(() => { try { bot.setControlState('sneak', false); } catch(e){} }, 500);
        } else if (a === 'look') {
          bot.look(Math.random()*Math.PI*2, (Math.random()-0.5)*Math.PI, true);
        } else if (a === 'swing') {
          bot.swingArm();
        }
      } catch (e) {}
    }
  })();
}

function startFollow(bot, nick) {
  (async () => {
    while (!bot.entity && !ZATRZYMANE) await sleep(500);
    while (bot.entity && !ZATRZYMANE) {
      await sleep(400);
      if (!bot.entity) return;
      const target = FOLLOW_TARGET.get(nick);
      if (!target) continue;
      try {
        const gracz = bot.players[target];
        if (!gracz || !gracz.entity) {
          try { bot.setControlState('forward', false); } catch (e) {}
          continue;
        }
        const dystans = bot.entity.position.distanceTo(gracz.entity.position);
        if (dystans > 3) {
          bot.lookAt(gracz.entity.position.offset(0, 1.6, 0), true);
          bot.setControlState('forward', true);
          if (dystans > 8) { try { bot.setControlState('sprint', true); } catch (e) {} }
          else { try { bot.setControlState('sprint', false); } catch (e) {} }
        } else {
          bot.setControlState('forward', false);
          try { bot.setControlState('sprint', false); } catch (e) {}
        }
      } catch (e) {}
    }
  })();
}

function startHumanHotbar(bot, nick) {
  (async () => {
    while (!bot.entity && !ZATRZYMANE) await sleep(500);
    while (bot.entity && !ZATRZYMANE) {
      await sleep(randomBetween(45000, 180000));
      try { bot.setQuickBarSlot(randomBetween(0, 8)); } catch (e) {}
    }
  })();
}

function startHumanCrouch(bot, nick) {
  (async () => {
    while (!bot.entity && !ZATRZYMANE) await sleep(500);
    while (bot.entity && !ZATRZYMANE) {
      await sleep(randomBetween(30000, 120000));
      try {
        bot.setControlState('sneak', true);
        await sleep(randomBetween(200, 800));
        bot.setControlState('sneak', false);
        log(`[🤫] ${nick} crouch`);
      } catch (e) {}
    }
  })();
}

function startHumanReply(bot, nick) {
  const slowa = ['siema', 'hej', 'yo', 'co tam', 'elo', 'witam', 'no siema', 'dzien dobry'];
  bot.on('message', (msg) => {
    try {
      const text = msg.toString().toLowerCase();
      if (!text) return;
      if (text.includes(nick.toLowerCase()) && randomBetween(0, 100) < 40) {
        setTimeout(() => {
          try {
            const odp = slowa[Math.floor(Math.random() * slowa.length)];
            bot.chat(odp);
            const st = BOT_STATS.get(nick);
            if (st) st.wiadomosci++;
            log(`[💬] ${nick} odpowiada: ${odp}`);
          } catch (e) {}
        }, randomBetween(1000, 4000));
      }
    } catch (e) {}
  });
}

function startHumanToss(bot, nick) {
  (async () => {
    while (!bot.entity && !ZATRZYMANE) await sleep(500);
    while (bot.entity && !ZATRZYMANE) {
      await sleep(randomBetween(120000, 300000));
      try {
        const items = bot.inventory.items();
        if (items.length === 0) continue;
        const item = items[Math.floor(Math.random() * items.length)];
        await bot.toss(item.type, null, 1);
      } catch (e) {}
    }
  })();
}

function startWatchdog(bot, nick) {
  let ostatniaAktywnosc = Date.now();
  const origLook = bot.look.bind(bot);
  bot.look = (...args) => { ostatniaAktywnosc = Date.now(); return origLook(...args); };
  const origSet = bot.setControlState.bind(bot);
  bot.setControlState = (...args) => { ostatniaAktywnosc = Date.now(); return origSet(...args); };
  (async () => {
    while (bot.entity && !ZATRZYMANE) {
      await sleep(30000);
      if (Date.now() - ostatniaAktywnosc > 180000) {
        log(`[🐕] ${nick} watchdog — restart`);
        try { bot.quit(); } catch (e) {}
        return;
      }
    }
  })();
}

function startProactiveReconnect(bot, nick) {
  (async () => {
    while (!bot.entity && !ZATRZYMANE) await sleep(500);
    const przerwa = randomBetween(2 * 60 * 60 * 1000, 3 * 60 * 60 * 1000);
    await sleep(przerwa);
    if (bot.entity && !ZATRZYMANE) {
      log(`[💤] ${nick} przerwa (reconnect)`);
      try { bot.quit(); } catch (e) {}
    }
  })();
}

function startNocnySleep(bot, nick) {
  if (!KONFIG.nocnySleep) return;
  (async () => {
    while (bot.entity && !ZATRZYMANE) {
      await sleep(60000);
      const h = new Date().getHours();
      if (h >= KONFIG.nocnySleepOd && h < KONFIG.nocnySleepDo) {
        log(`[🌙] ${nick} nocny sleep`);
        try { bot.quit(); } catch (e) {}
        return;
      }
    }
  })();
}function spawnBot(index) {
  const nick = generujNick(index);
  const proxy = KONFIG.uzywajProxy ? losoweProxy() : null;
  const proxyInfo = proxy ? `${C.magenta}[proxy ${proxy.ip}:${proxy.port}]${C.reset}` : `${C.dim}[direct]${C.reset}`;

  log(`${C.cyan}[→]${C.reset} ${nick} łączy się ${proxyInfo} ${C.gray}(łącznie: ${LACZNIE_WYSLANE + 1})${C.reset}`);
  initStats(nick);

  return new Promise((resolve) => {
    let zakonczone = false;
    const zakoncz = (powod) => {
      if (zakonczone) return;
      zakonczone = true;
      AKTYWNE_BOTY--;
      BOTY.delete(nick);
      TRZYMANE_KLAWISZE.delete(nick);
      FOLLOW_TARGET.delete(nick);
      const s = SPAM_STAN.get(nick);
      if (s) s.dziala = false;
      SPAM_STAN.delete(nick);
      const st = BOT_STATS.get(nick);
      if (st) st.czasKoniec = Date.now();
      log(`${C.red}[-]${C.reset} ${nick} wyszedł ${C.gray}(${powod}) | aktywne: ${AKTYWNE_BOTY}${C.reset}`);
      resolve();
    };

    const opcjeBota = {
      username: nick,
      version: KONFIG.version,
      auth: 'offline',
      host: KONFIG.host,
      port: KONFIG.port,
    };

    if (proxy) {
      opcjeBota.connect = zrobConnectProxy(proxy);
      try {
        opcjeBota.agent = new ProxyAgent({
          protocol: 'socks5h:',
          host: proxy.ip,
          port: proxy.port,
        });
      } catch (e) {}
    }

    let bot;
    try {
      bot = mineflayer.createBot(opcjeBota);
    } catch (e) {
      log(`${C.red}[!] ${nick} błąd tworzenia: ${e.message}${C.reset}`);
      return zakoncz('create error');
    }

    const timeout = setTimeout(() => {
      if (!bot.entity) {
        log(`${C.yellow}[!]${C.reset} ${nick} timeout połączenia`);
        try { bot.quit(); } catch (e) {}
        zakoncz('timeout');
      }
    }, 20000);

    bot.once('spawn', async () => {
      clearTimeout(timeout);
      log(`${C.green}[+]${C.reset} ${nick} wszedł ${proxyInfo}`);
      AKTYWNE_BOTY++;
      LACZNIE_WYSLANE++;
      BOTY.set(nick, bot);
      TRZYMANE_KLAWISZE.set(nick, new Set());
      FOLLOW_TARGET.set(nick, null);

      // === VIEWER 3D ===
      if (KONFIG.viewer) {
        try {
          const port = KONFIG.viewerPortStart + (index - 1);
          viewer(bot, { port: port, firstPerson: true });
          log(`${C.magenta}[📺]${C.reset} ${nick} → http://localhost:${port}`);
        } catch (e) {
          log(`${C.red}[!]${C.reset} ${nick} viewer błąd: ${e.message}`);
        }
      }
      // =================

      try {
        await sleep(KONFIG.rejestracjaDelay);
        bot.chat(`/register ${KONFIG.hasloRejestracji} ${KONFIG.hasloRejestracji}`);
        log(`${C.green}[✓]${C.reset} ${nick} zarejestrowany`);
      } catch (e) {}

      if (KONFIG.chodzenie) startChodzenie(bot, nick);
      if (KONFIG.antiAfk) startAntiAfk(bot, nick);
      startFollow(bot, nick);

      if (KONFIG.humanHotbar) startHumanHotbar(bot, nick);
      if (KONFIG.humanCrouch) startHumanCrouch(bot, nick);
      if (KONFIG.humanReply) startHumanReply(bot, nick);
      if (KONFIG.humanToss) startHumanToss(bot, nick);
      if (KONFIG.watchdog) startWatchdog(bot, nick);
      if (KONFIG.proactiveReconnect) startProactiveReconnect(bot, nick);
      startNocnySleep(bot, nick);

      const s = SPAM_STAN.get(nick);
      if (s && s.tekst) startSpam(bot, nick, s.tekst, s.interwal);
    });

    if (KONFIG.pokazChat) {
      bot.on('message', (msg) => {
        const text = msg.toString();
        if (!text.trim()) return;
        logSurowe(`${C.blue}[💬 ${nick}]${C.reset} ${text}`);
      });
    }

    if (KONFIG.pokazEventy) {
      bot.on('playerJoined', (p) => {
        if (p.username !== nick) logSurowe(`${C.green}[+]${C.reset} ${C.gray}${p.username} dołączył${C.reset}`);
      });
      bot.on('playerLeft', (p) => {
        if (p.username !== nick) logSurowe(`${C.red}[-]${C.reset} ${C.gray}${p.username} wyszedł${C.reset}`);
      });
    }

    bot.on('error', (err) => {
      const m = err.message || String(err);
      if (m.includes('ECONNRESET') || m.includes('EPIPE')) return;
      log(`${C.red}[!]${C.reset} ${nick} error: ${m}`);
    });

    bot.on('kicked', (reason) => {
      clearTimeout(timeout);
      const r = typeof reason === 'string' ? reason : JSON.stringify(reason);
      log(`${C.yellow}[!]${C.reset} ${nick} kicked: ${r}`);
      const st = BOT_STATS.get(nick);
      if (st) st.kicki++;
      if (r.toLowerCase().includes('throttl')) {
        BLOKADA_DO = Date.now() + KONFIG.throttleDelay;
        log(`${C.yellow}[T]${C.reset} throttle — pauza ${KONFIG.throttleDelay/1000}s`);
      }
      zakoncz('kicked');
    });

    bot.on('end', () => { clearTimeout(timeout); zakoncz('end'); });
  });
}

async function slot(slotId) {
  let failStreak = 0;
  while (!ZATRZYMANE) {
    if (Date.now() < BLOKADA_DO) await sleep(BLOKADA_DO - Date.now());
    const index = nastepnyIndex();
    const startCzas = Date.now();
    await spawnBot(index);

    let opoznienie = randomBetween(...KONFIG.opoznienieNowyBot);
    if (KONFIG.adaptiveJoinDelay) {
      const czasZycia = Date.now() - startCzas;
      if (czasZycia < 5000) {
        failStreak++;
        opoznienie *= (1 + failStreak * 0.5);
        log(`${C.yellow}[A]${C.reset} fail streak ${failStreak} — opóźnienie ${(opoznienie/1000).toFixed(1)}s`);
      } else {
        failStreak = Math.max(0, failStreak - 1);
      }
    }
    if (!ZATRZYMANE) await sleep(opoznienie);
  }
}

async function startBotow() {
  console.log('');
  log(`${C.bold}Start:${C.reset} ${KONFIG.sloty} slotów ${C.gray}|${C.reset} cel: ${KONFIG.host}:${KONFIG.port} ${C.gray}|${C.reset} wersja: ${KONFIG.version}`);
  log(`Opóźnienie: ${(KONFIG.opoznienieNowyBot[0]/1000).toFixed(1)}-${(KONFIG.opoznienieNowyBot[1]/1000).toFixed(1)}s | Proxy: ${KONFIG.uzywajProxy ? `${C.green}ON (${PROXY_LISTA.length})${C.reset}` : `${C.red}OFF${C.reset}`} | Viewer: ${KONFIG.viewer ? `${C.green}ON${C.reset}` : `${C.red}OFF${C.reset}`}`);
  log(`${C.gray}wpisz "help" żeby zobaczyć komendy${C.reset}`);
  console.log('');

  BOTY_STARTUJA = true;
  ZATRZYMANE = false;
  START_CZAS = Date.now();

  rl.setPrompt(`${C.green}>${C.reset} `);
  rl.prompt();

  const p = [];
  for (let i = 1; i <= KONFIG.sloty; i++) {
    p.push((async () => {
      await sleep(randomBetween(...KONFIG.opoznienieStartowe));
      await slot(i);
    })());
  }
  await Promise.all(p);
}

function wybierzBoty(arg) {
  if (!arg) return BOTY;
  if (arg.includes('*')) {
    const prefix = arg.replace('*', '');
    const wynik = new Map();
    for (const [n, b] of BOTY) if (n.startsWith(prefix)) wynik.set(n, b);
    return wynik;
  }
  const bot = BOTY.get(arg);
  if (!bot) return null;
  return new Map([[arg, bot]]);
}

function zatrzymajKlawisze(bot) {
  try {
    for (const k of ['forward','back','left','right','jump','sprint','sneak'])
      bot.setControlState(k, false);
  } catch (e) {}
}

function czasTrwania(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}function pokazMenu() {
  const linia = C.cyan + '='.repeat(66) + C.reset;
  const liniaCienka = C.gray + '-'.repeat(66) + C.reset;

  console.log('');
  console.log(linia);
  console.log(`${C.bold}${C.cyan}   MC BOT SPAMMER${C.reset}  ${C.gray}|${C.reset}  ${C.magenta}Autor: lukaszz11${C.reset}  ${C.gray}|${C.reset}  ${C.magenta}Discord: lukaszz11${C.reset}`);
  console.log(linia);
  console.log('');
  console.log(`  ${C.green}1.${C.reset}  Uruchom boty`);
  console.log(`  ${C.green}2.${C.reset}  Zmień host`);
  console.log(`  ${C.green}3.${C.reset}  Zmień port`);
  console.log(`  ${C.green}4.${C.reset}  Zmień liczbę slotów`);
  console.log(`  ${C.green}5.${C.reset}  Czas dołączania`);
  console.log(`  ${C.green}6.${C.reset}  Wersja protokołu`);
  console.log(`  ${C.green}7.${C.reset}  Hasło rejestracji`);
  console.log(`  ${C.green}8.${C.reset}  Tryb nicków`);
  console.log(`  ${C.green}9.${C.reset}  Chodzenie ${KONFIG.chodzenie ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
  console.log(`  ${C.green}10.${C.reset} Anti-AFK ${KONFIG.antiAfk ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
  console.log(`  ${C.green}11.${C.reset} ${C.bold}${C.magenta}PROXY${C.reset} ${KONFIG.uzywajProxy ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
  console.log(`  ${C.green}12.${C.reset} ${C.bold}${C.yellow}ANTY-BOT${C.reset} (hotbar/crouch/reply/toss/watchdog/reconnect)`);
  console.log(`  ${C.green}13.${C.reset} ${C.bold}${C.blue}EXTRA${C.reset} (autosave/log/csv/adaptive/nocny sleep/proxy test)`);
  console.log(`  ${C.green}14.${C.reset} Pokaż konfigurację`);
  console.log(`  ${C.green}15.${C.reset} Zapisz konfigurację`);
  console.log(`  ${C.green}16.${C.reset} ${C.bold}${C.magenta}VIEWER 3D${C.reset} ${KONFIG.viewer ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
  console.log(`  ${C.green}0.${C.reset}  Wyjście`);
  console.log('');
  console.log(liniaCienka);
  console.log(`${C.bold} AKTUALNE USTAWIENIA:${C.reset}`);
  console.log(`  ${C.cyan}host${C.reset}:     ${KONFIG.host}`);
  console.log(`  ${C.cyan}port${C.reset}:     ${KONFIG.port}`);
  console.log(`  ${C.cyan}sloty${C.reset}:    ${KONFIG.sloty}`);
  console.log(`  ${C.cyan}delay${C.reset}:    ${(KONFIG.opoznienieNowyBot[0]/1000).toFixed(1)}-${(KONFIG.opoznienieNowyBot[1]/1000).toFixed(1)}s`);
  console.log(`  ${C.cyan}wersja${C.reset}:   ${KONFIG.version}`);
  console.log(`  ${C.cyan}hasło${C.reset}:    ${KONFIG.hasloRejestracji}`);
  console.log(`  ${C.cyan}nicki${C.reset}:    ${KONFIG.trybNickow}`);
  console.log(`  ${C.cyan}proxy${C.reset}:    ${PROXY_LISTA.length} wczytanych`);
  console.log(`  ${C.cyan}viewer${C.reset}:   ${KONFIG.viewer ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
  console.log(liniaCienka);
  console.log('');
}

async function pytaj(q) {
  return new Promise(r => rl.question(q, r));
}

async function obsluzMenu(linia) {
  const w = linia.trim();

  if (w === '1') { startBotow().catch(e => log(`błąd: ${e.message}`)); return; }
  if (w === '2') {
    const h = (await pytaj(`Host [${KONFIG.host}]: `)).trim();
    if (h) KONFIG.host = h;
    pokazMenu(); return;
  }
  if (w === '3') {
    const p = (await pytaj(`Port [${KONFIG.port}]: `)).trim();
    if (p) KONFIG.port = parseInt(p);
    pokazMenu(); return;
  }
  if (w === '4') {
    const s = (await pytaj(`Liczba slotów [${KONFIG.sloty}]: `)).trim();
    if (s) KONFIG.sloty = parseInt(s);
    pokazMenu(); return;
  }
  if (w === '5') {
    console.log(`${C.bold}--- CZAS DOŁĄCZANIA ---${C.reset}`);
    console.log(`  1. Szybko (1-3s)`);
    console.log(`  2. Średnio (3-8s)`);
    console.log(`  3. Wolno (8-20s)`);
    console.log(`  4. Bardzo wolno (20-60s)`);
    console.log(`  5. Własne\n`);
    const t = (await pytaj('Wybierz [1-5]: ')).trim();
    if (t === '1') KONFIG.opoznienieNowyBot = [1000, 3000];
    else if (t === '2') KONFIG.opoznienieNowyBot = [3000, 8000];
    else if (t === '3') KONFIG.opoznienieNowyBot = [8000, 20000];
    else if (t === '4') KONFIG.opoznienieNowyBot = [20000, 60000];
    else if (t === '5') {
      const a = (await pytaj('Min (sekundy): ')).trim();
      const b = (await pytaj('Max (sekundy): ')).trim();
      const min = parseFloat(a) * 1000, max = parseFloat(b) * 1000;
      if (!isNaN(min) && !isNaN(max) && min >= 0 && max >= min) KONFIG.opoznienieNowyBot = [min, max];
    }
    console.log(`Ustawiono: ${(KONFIG.opoznienieNowyBot[0]/1000).toFixed(1)}-${(KONFIG.opoznienieNowyBot[1]/1000).toFixed(1)}s`);
    pokazMenu(); return;
  }
  if (w === '6') {
    const v = (await pytaj(`Wersja [${KONFIG.version}]: `)).trim();
    if (v) KONFIG.version = v;
    pokazMenu(); return;
  }
  if (w === '7') {
    const h = (await pytaj(`Hasło [${KONFIG.hasloRejestracji}]: `)).trim();
    if (h) KONFIG.hasloRejestracji = h;
    pokazMenu(); return;
  }
  if (w === '8') {
    console.log('  1. sekwencyjny  2. losowy  3. custom');
    const t = (await pytaj('Wybierz [1/2/3]: ')).trim();
    if (t === '1') KONFIG.trybNickow = 'sekwencyjny';
    else if (t === '2') KONFIG.trybNickow = 'losowy';
    else if (t === '3') {
      const nicki = (await pytaj('Nicki (przecinek/spacja): ')).trim();
      if (nicki) {
        KONFIG.customNicki = nicki.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
        KONFIG.trybNickow = 'custom';
      }
    }
    console.log(`Tryb: ${KONFIG.trybNickow}`);
    pokazMenu(); return;
  }
  if (w === '9') { KONFIG.chodzenie = !KONFIG.chodzenie; console.log(`Chodzenie: ${KONFIG.chodzenie ? 'ON' : 'OFF'}`); pokazMenu(); return; }
  if (w === '10') { KONFIG.antiAfk = !KONFIG.antiAfk; console.log(`Anti-AFK: ${KONFIG.antiAfk ? 'ON' : 'OFF'}`); pokazMenu(); return; }
  if (w === '11') {
    console.log(`${C.bold}${C.magenta}--- PROXY ---${C.reset}`);
    console.log(`  Wczytane: ${PROXY_LISTA.length} | sprawdzone: ${PROXY_DOBRE.size}`);
    console.log(`  Status: ${KONFIG.uzywajProxy ? C.green+'ON' : C.red+'OFF'}${C.reset}\n`);
    console.log(`  1. Włącz  2. Wyłącz  3. Przeładuj  4. Test\n`);
    const t = (await pytaj('Wybierz [1-4]: ')).trim();
    if (t === '1') { if (PROXY_LISTA.length === 0) console.log('brak proxy'); else { KONFIG.uzywajProxy = true; console.log('proxy ON'); } }
    else if (t === '2') { KONFIG.uzywajProxy = false; console.log('proxy OFF'); }
    else if (t === '3') zaladujProxy();
    else if (t === '4') await sprawdzWszystkieProxy();
    pokazMenu(); return;
  }
  if (w === '12') {
    console.log(`${C.bold}${C.yellow}--- ANTY-BOT ---${C.reset}`);
    console.log(`  1. Hotbar ${KONFIG.humanHotbar ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  2. Crouch ${KONFIG.humanCrouch ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  3. Reply ${KONFIG.humanReply ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  4. Toss ${KONFIG.humanToss ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  5. Watchdog ${KONFIG.watchdog ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  6. Reconnect ${KONFIG.proactiveReconnect ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  7. Włącz wszystkie  8. Wyłącz wszystkie\n`);
    const t = (await pytaj('Wybierz [1-8]: ')).trim();
    if (t === '1') KONFIG.humanHotbar = !KONFIG.humanHotbar;
    else if (t === '2') KONFIG.humanCrouch = !KONFIG.humanCrouch;
    else if (t === '3') KONFIG.humanReply = !KONFIG.humanReply;
    else if (t === '4') KONFIG.humanToss = !KONFIG.humanToss;
    else if (t === '5') KONFIG.watchdog = !KONFIG.watchdog;
    else if (t === '6') KONFIG.proactiveReconnect = !KONFIG.proactiveReconnect;
    else if (t === '7') { KONFIG.humanHotbar = true; KONFIG.humanCrouch = true; KONFIG.humanReply = true; KONFIG.humanToss = true; KONFIG.watchdog = true; KONFIG.proactiveReconnect = true; }
    else if (t === '8') { KONFIG.humanHotbar = false; KONFIG.humanCrouch = false; KONFIG.humanReply = false; KONFIG.humanToss = false; KONFIG.watchdog = false; KONFIG.proactiveReconnect = false; }
    pokazMenu(); return;
  }
  if (w === '13') {
    console.log(`${C.bold}${C.blue}--- EXTRA ---${C.reset}`);
    console.log(`  1. Autosave ${KONFIG.autosave ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  2. Log do pliku ${KONFIG.logDoPliku ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  3. Adaptive ${KONFIG.adaptiveJoinDelay ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  4. Nocny sleep ${KONFIG.nocnySleep ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  5. Sprawdź proxy przy starcie ${KONFIG.sprawdzProxyPrzyStarcie ? C.green+'ON' : C.red+'OFF'}${C.reset}`);
    console.log(`  6. Zapisz stats.csv  7. Pokaż plik logu\n`);
    const t = (await pytaj('Wybierz [1-7]: ')).trim();
    if (t === '1') KONFIG.autosave = !KONFIG.autosave;
    else if (t === '2') KONFIG.logDoPliku = !KONFIG.logDoPliku;
    else if (t === '3') KONFIG.adaptiveJoinDelay = !KONFIG.adaptiveJoinDelay;
    else if (t === '4') KONFIG.nocnySleep = !KONFIG.nocnySleep;
    else if (t === '5') KONFIG.sprawdzProxyPrzyStarcie = !KONFIG.sprawdzProxyPrzyStarcie;
    else if (t === '6') zapiszStatsDoCSV();
    else if (t === '7') console.log(`Plik logu: ${PLIK_LOG}`);
    pokazMenu(); return;
  }
  if (w === '14') {
    console.log(`${C.bold}--- KONFIG ---${C.reset}`);
    for (const [k, v] of Object.entries(KONFIG)) console.log(`  ${C.cyan}${k}${C.reset}: ${JSON.stringify(v)}`);
    console.log('');
    pokazMenu(); return;
  }
  if (w === '15') { zapiszKonfig(); pokazMenu(); return; }
  if (w === '16') {
    KONFIG.viewer = !KONFIG.viewer;
    console.log(`Viewer 3D: ${KONFIG.viewer ? 'ON' : 'OFF'}`);
    if (KONFIG.viewer) {
      console.log(`  Porty: ${KONFIG.viewerPortStart}, ${KONFIG.viewerPortStart + 1}, ...`);
      console.log(`  W przeglądarce: http://localhost:${KONFIG.viewerPortStart}`);
      console.log(`  RAM: każdy viewer ~200-400 MB`);
    }
    pokazMenu(); return;
  }
  if (w === '0' || w === 'q' || w === 'quit') {
    console.log('Zamykam.');
    rl.close();
    process.exit(0);
  }

  console.log(`Nieznana opcja: "${w}"`);
  pokazMenu();
}

function pokazHelp() {
  console.log(`
KOMENDY:
  spam start <tekst>       — wszyscy spamują
  spam <nick> <tekst>      — konkretny bot
  spam stop / spam interval <min> <max> / spam status
  all <tekst>              — wszyscy piszą raz
  <nick> <tekst>           — konkretny pisze raz
  move <kier> [sek]        — forward/back/left/right
  move <nick> <kier> [sek]
  hold <kier> / release / jump
  sprint on/off / sneak on/off
  goto <nick>              — idź do gracza (5s)
  follow <nick>            — podążaj
  unfollow
  list / count / pos <nick> / players
  stats / uptime
  kick <nick> / kickall / stop
  add / remove / delay <min> <max>
  human / human all on / human all off
  config / save / set <klucz> <wart>
  proxy check
  csv
  help / quit
`);
}function obsluzKomende(linia) {
  const czesci = linia.trim().split(/\s+/);
  if (czesci.length === 0 || !czesci[0]) return;
  const cmd = czesci[0].toLowerCase();

  if (cmd === 'help' || cmd === '?') { pokazHelp(); return; }

  if (cmd === 'stats') {
    log(`uptime: ${czasTrwania(Date.now() - START_CZAS)} | aktywne: ${AKTYWNE_BOTY} | łącznie: ${LACZNIE_WYSLANE}`);
    for (const [nick, s] of BOT_STATS) {
      const czas = czasTrwania((s.czasKoniec || Date.now()) - s.czasStart);
      log(`  ${nick}: ${czas} | wiad: ${s.wiadomosci} | ruchy: ${s.ruchy} | kicki: ${s.kicki}`);
    }
    return;
  }

  if (cmd === 'uptime') { log(`uptime: ${czasTrwania(Date.now() - START_CZAS)}`); return; }
  if (cmd === 'csv') { zapiszStatsDoCSV(); return; }
  if (cmd === 'proxy' && czesci[1] === 'check') { sprawdzWszystkieProxy(); return; }

  if (cmd === 'human') {
    if (czesci[1] === 'all') {
      const on = czesci[2] === 'on';
      KONFIG.humanHotbar = on; KONFIG.humanCrouch = on; KONFIG.humanReply = on;
      KONFIG.humanToss = on; KONFIG.watchdog = on; KONFIG.proactiveReconnect = on;
      log(`human: wszystkie ${on ? 'ON' : 'OFF'}`);
      return;
    }
    log(`human: hotbar=${KONFIG.humanHotbar} crouch=${KONFIG.humanCrouch} reply=${KONFIG.humanReply} toss=${KONFIG.humanToss} watchdog=${KONFIG.watchdog} reconnect=${KONFIG.proactiveReconnect}`);
    return;
  }

  if (cmd === 'delay') {
    if (czesci.length < 3) { log(`teraz: ${(KONFIG.opoznienieNowyBot[0]/1000).toFixed(1)}-${(KONFIG.opoznienieNowyBot[1]/1000).toFixed(1)}s`); return; }
    const a = parseFloat(czesci[1]) * 1000, b = parseFloat(czesci[2]) * 1000;
    if (isNaN(a) || isNaN(b) || a < 0 || b < a) { log('nieprawidłowe wartości'); return; }
    KONFIG.opoznienieNowyBot = [a, b];
    log(`delay: ${czesci[1]}-${czesci[2]}s`);
    return;
  }

  if (cmd === 'spam') {
    if (czesci.length < 2) { log('użycie: spam start/stop/interval/status'); return; }
    const sub = czesci[1].toLowerCase();
    if (sub === 'stop') {
      if (czesci.length >= 3) { stopSpam(czesci[2]); log(`spam stop: ${czesci[2]}`); }
      else { for (const n of BOTY.keys()) stopSpam(n); log(`spam stop: wszyscy`); }
      return;
    }
    if (sub === 'interval') {
      const a = parseInt(czesci[2]), b = parseInt(czesci[3]);
      if (!isNaN(a) && !isNaN(b) && a >= 0 && b >= a) {
        KONFIG.spamInterwal = [a, b];
        for (const s of SPAM_STAN.values()) s.interwal = [a, b];
        log(`spam interval: ${a}-${b}ms`);
      }
      return;
    }
    if (sub === 'status') {
      for (const [n, s] of SPAM_STAN) log(`  ${n}: ${s.dziala ? 'ON' : 'OFF'} | wysłane: ${s.wyslane} | "${s.tekst}"`);
      return;
    }
    if (sub === 'start') {
      const tekst = czesci.slice(2).join(' ');
      if (!tekst) { log('spam start <tekst>'); return; }
      for (const [n, b] of BOTY) startSpam(b, n, tekst, KONFIG.spamInterwal);
      log(`[SPAM] wszyscy (${BOTY.size}): "${tekst}"`);
      return;
    }
    const cel = wybierzBoty(czesci[1]);
    const tekst = czesci.slice(2).join(' ');
    if (!cel || cel.size === 0) { log(`nie ma bota ${czesci[1]}`); return; }
    if (!tekst) { log(`użycie: spam ${czesci[1]} <tekst>`); return; }
    for (const [n, b] of cel) startSpam(b, n, tekst, KONFIG.spamInterwal);
    log(`[SPAM] ${cel.size} bot(ów): "${tekst}"`);
    return;
  }

  if (cmd === 'list') {
    if (BOTY.size === 0) { log('brak botów'); return; }
    log(`Aktywne boty (${BOTY.size}):`);
    for (const [nick, bot] of BOTY) {
      let pos = '';
      try { if (bot.entity) { const p = bot.entity.position; pos = ` (${p.x.toFixed(0)} ${p.y.toFixed(0)} ${p.z.toFixed(0)})`; } } catch (e) {}
      const sp = SPAM_STAN.get(nick);
      log(`  ● ${nick}${pos}${sp && sp.dziala ? ' [SPAM]' : ''}`);
    }
    return;
  }

  if (cmd === 'count') {
    log(`Aktywne: ${AKTYWNE_BOTY} | łącznie: ${LACZNIE_WYSLANE} | sloty: ${KONFIG.sloty} | uptime: ${czasTrwania(Date.now() - START_CZAS)}`);
    return;
  }

  if (cmd === 'players') {
    if (BOTY.size === 0) return;
    const bot = BOTY.values().next().value;
    try { log(`Gracze: ${Object.values(bot.players).map(p => p.username).join(', ')}`); } catch (e) {}
    return;
  }

  if (cmd === 'pos') {
    if (czesci.length < 2) { log('pos <nick>'); return; }
    const bot = BOTY.get(czesci[1]);
    if (!bot) { log(`brak ${czesci[1]}`); return; }
    try { const p = bot.entity.position; log(`${czesci[1]}: ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`); } catch (e) {}
    return;
  }

  if (cmd === 'kick') {
    if (czesci.length < 2) { log('kick <nick>'); return; }
    const bot = BOTY.get(czesci[1]);
    if (bot) { try { bot.quit(); } catch (e) {} log(`rozłączam ${czesci[1]}`); }
    return;
  }

  if (cmd === 'kickall' || cmd === 'restart') {
    log(`rozłączam wszystkich (${BOTY.size})`);
    for (const [, bot] of BOTY) { try { bot.quit(); } catch (e) {} }
    return;
  }

  if (cmd === 'stop') {
    for (const [nick, bot] of BOTY) zatrzymajKlawisze(bot);
    log('zatrzymani');
    return;
  }

  if (cmd === 'release') {
    for (const [nick, bot] of BOTY) { TRZYMANE_KLAWISZE.get(nick)?.clear(); zatrzymajKlawisze(bot); }
    log('release');
    return;
  }

  if (cmd === 'jump') {
    for (const bot of BOTY.values()) {
      try { bot.setControlState('jump', true); setTimeout(() => { try { bot.setControlState('jump', false); } catch(e){} }, 300); } catch (e) {}
    }
    log('skaczą');
    return;
  }

  if (cmd === 'sprint' || cmd === 'sneak') {
    const on = czesci[1] === 'on' || czesci[1] === 'true';
    for (const bot of BOTY.values()) { try { bot.setControlState(cmd, on); } catch (e) {} }
    log(`${cmd}: ${on ? 'ON' : 'OFF'}`);
    return;
  }

  if (cmd === 'look') {
    if (czesci.length < 4) { log('look <nick> <yaw> <pitch>'); return; }
    const bot = BOTY.get(czesci[1]);
    if (!bot) return;
    try { bot.look(parseFloat(czesci[2]) * Math.PI / 180, parseFloat(czesci[3]) * Math.PI / 180, true); log('ok'); } catch (e) {}
    return;
  }

  if (cmd === 'hold') {
    let cel, kier;
    if (czesci.length === 2) { kier = czesci[1].toLowerCase(); cel = BOTY; }
    else if (czesci.length >= 3) {
      const b = BOTY.get(czesci[1]);
      if (!b) { log(`brak ${czesci[1]}`); return; }
      cel = new Map([[czesci[1], b]]); kier = czesci[2].toLowerCase();
    } else { log('hold <kier> | hold <nick> <kier>'); return; }
    const ok = ['forward','back','left','right','jump','sprint','sneak'];
    if (!ok.includes(kier)) { log(`kierunek: ${ok.join(', ')}`); return; }
    for (const [nick, bot] of cel) {
      try { bot.setControlState(kier, true); TRZYMANE_KLAWISZE.get(nick)?.add(kier); } catch (e) {}
    }
    log(`hold ${kier}: ${cel.size}`);
    return;
  }

  if (cmd === 'move') {
    let cel, kier, sek = 2;
    if (czesci.length === 2) { kier = czesci[1].toLowerCase(); cel = BOTY; }
    else if (czesci.length === 3) {
      const drugi = czesci[2];
      if (!isNaN(parseFloat(drugi))) { kier = czesci[1].toLowerCase(); sek = parseFloat(drugi); cel = BOTY; }
      else {
        const b = BOTY.get(czesci[1]);
        if (!b) { log(`brak ${czesci[1]}`); return; }
        cel = new Map([[czesci[1], b]]); kier = drugi.toLowerCase();
      }
    } else if (czesci.length >= 4) {
      const b = BOTY.get(czesci[1]);
      if (!b) { log(`brak ${czesci[1]}`); return; }
      cel = new Map([[czesci[1], b]]); kier = czesci[2].toLowerCase(); sek = parseFloat(czesci[3]);
    } else { log('move <kier> [sek] | move <nick> <kier> [sek]'); return; }
    const ok = ['forward','back','left','right'];
    if (!ok.includes(kier)) { log(`kierunek: ${ok.join(', ')}`); return; }
    for (const [nick, bot] of cel) {
      try {
        bot.setControlState(kier, true);
        TRZYMANE_KLAWISZE.get(nick)?.add(kier);
        setTimeout(() => {
          try { bot.setControlState(kier, false); TRZYMANE_KLAWISZE.get(nick)?.delete(kier); } catch (e) {}
        }, sek * 1000);
      } catch (e) {}
    }
    log(`move ${kier} ${sek}s: ${cel.size}`);
    return;
  }

  if (cmd === 'goto') {
    if (czesci.length < 2) { log('goto <nick>'); return; }
    const target = czesci[1];
    let count = 0;
    for (const [nick, bot] of BOTY) {
      const gracz = bot.players[target];
      if (!gracz || !gracz.entity) continue;
      try {
        bot.lookAt(gracz.entity.position.offset(0, 1.6, 0));
        bot.setControlState('forward', true);
        TRZYMANE_KLAWISZE.get(nick)?.add('forward');
        count++;
      } catch (e) {}
    }
    log(`goto ${target}: ${count}`);
    setTimeout(() => {
      for (const [nick, bot] of BOTY) {
        try { bot.setControlState('forward', false); TRZYMANE_KLAWISZE.get(nick)?.delete('forward'); } catch (e) {}
      }
    }, 5000);
    return;
  }

  if (cmd === 'follow') {
    if (czesci.length < 2) { log('follow <nick>'); return; }
    for (const nick of BOTY.keys()) FOLLOW_TARGET.set(nick, czesci[1]);
    log(`follow: ${czesci[1]}`);
    return;
  }

  if (cmd === 'unfollow') {
    FOLLOW_TARGET.clear();
    for (const [, bot] of BOTY) { try { bot.setControlState('forward', false); } catch (e) {} }
    log('follow OFF');
    return;
  }

  if (cmd === 'add') {
    KONFIG.sloty++;
    log(`dodaję slot (${KONFIG.sloty})`);
    (async () => { await sleep(randomBetween(...KONFIG.opoznienieStartowe)); await slot(KONFIG.sloty); })();
    return;
  }

  if (cmd === 'remove') {
    const nicki = [...BOTY.keys()];
    if (nicki.length === 0) { log('brak botów'); return; }
    const ostatni = nicki[nicki.length - 1];
    try { BOTY.get(ostatni).quit(); } catch (e) {}
    KONFIG.sloty = Math.max(1, KONFIG.sloty - 1);
    log(`usuwam ${ostatni}`);
    return;
  }

  if (cmd === 'config') {
    for (const [k, v] of Object.entries(KONFIG)) console.log(`  ${C.cyan}${k}${C.reset}: ${JSON.stringify(v)}`);
    return;
  }

  if (cmd === 'save') { zapiszKonfig(); return; }

  if (cmd === 'set') {
    if (czesci.length < 3) { log('set <klucz> <wartość>'); return; }
    const klucz = czesci[1], wart = czesci.slice(2).join(' ');
    if (!(klucz in KONFIG)) { log(`brak klucza: ${klucz}`); return; }
    let v = wart;
    if (wart === 'true') v = true;
    else if (wart === 'false') v = false;
    else if (!isNaN(parseFloat(wart)) && /^-?\d/.test(wart)) v = parseFloat(wart);
    else if (wart.includes(',')) v = wart.split(',').map(x => isNaN(parseFloat(x)) ? x.trim() : parseFloat(x));
    KONFIG[klucz] = v;
    log(`set ${klucz} = ${JSON.stringify(v)}`);
    return;
  }

  if (cmd === 'all') {
    const tresc = czesci.slice(1).join(' ');
    if (!tresc) { log('all <tekst>'); return; }
    for (const bot of BOTY.values()) { try { bot.chat(tresc); } catch (e) {} }
    log(`wszyscy (${BOTY.size}): ${tresc}`);
    return;
  }

  if (cmd === 'quit' || cmd === 'exit') {
    ZATRZYMANE = true;
    console.log('Zamykam...');
    rl.close();
    process.exit(0);
  }

  const cel = wybierzBoty(czesci[0]);
  if (cel && cel.size > 0) {
    const tresc = czesci.slice(1).join(' ');
    if (!tresc) { log(`użycie: ${czesci[0]} <tekst>`); return; }
    for (const bot of cel.values()) { try { bot.chat(tresc); } catch (e) {} }
    log(`${cel.size} bot(ów): ${tresc}`);
    return;
  }

  log(`nieznana komenda: "${linia}". wpisz "help"`);
}

process.on('SIGINT', () => {
  ZATRZYMANE = true;
  console.log('\n[!] Ctrl+C — zatrzymuję...');
  process.exit(0);
});
// ============================================================
// ZAPIS STANU DO stan.json — dla Discord bota
// ============================================================
setInterval(() => {
  try {
    const stan = { boty: {}, czas: Date.now() };
    for (const [nick, bot] of BOTY) {
      if (!bot.entity) continue;
      const p = bot.entity.position;
      stan.boty[nick] = {
        hp: Math.round(bot.health),
        food: Math.round(bot.food),
        xp: bot.experience.level,
        x: Math.round(p.x),
        y: Math.round(p.y),
        z: Math.round(p.z),
        dim: bot.game.dimension || '?',
        uptime: bot._startTime ? Math.floor((Date.now() - bot._startTime) / 1000) : 0,
        eq: bot.inventory.items().map(i => ({ name: i.name, count: i.count })),
        gracze: Object.keys(bot.players).filter(n => n !== nick).slice(0, 20),
      };
    }
    fs.writeFileSync('stan.json', JSON.stringify(stan, null, 2));
  } catch (e) {}
}, 5000);
pokazMenu();