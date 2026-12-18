import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const SERVER_TIME_SECRET = process.env.SERVER_TIME_SECRET || crypto.randomBytes(32).toString('hex');

const DAY_NAMES_ID: Record<string, string> = {
  Sun: 'Minggu',
  Mon: 'Senin',
  Tue: 'Selasa',
  Wed: 'Rabu',
  Thu: 'Kamis',
  Fri: 'Jumat',
  Sat: 'Sabtu',
};

interface WibClock {
  wibDate: string;
  wibTime: string;
  hourWib: number;
  minuteWib: number;
  dayNameWib: string;
  isAfterCutoff18: boolean;
  isReminder16: boolean;
  timestampMs: number;
}

function getWibClock(now = new Date()): WibClock {
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayShort = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
  }).format(now);

  const getPart = (parts: Intl.DateTimeFormatPart[], type: string) =>
    parts.find((p) => p.type === type)?.value || '00';

  const wibDate = `${getPart(dateParts, 'year')}-${getPart(dateParts, 'month')}-${getPart(dateParts, 'day')}`;
  const hourStr = getPart(timeParts, 'hour');
  const minStr = getPart(timeParts, 'minute');
  const secStr = getPart(timeParts, 'second');
  const hourWib = Number(hourStr);
  const minuteWib = Number(minStr);

  return {
    wibDate,
    wibTime: `${hourStr}:${minStr}:${secStr}`,
    hourWib,
    minuteWib,
    dayNameWib: DAY_NAMES_ID[weekdayShort] || 'Senin',
    isAfterCutoff18: hourWib >= 18,
    isReminder16: hourWib >= 16 && hourWib < 18,
    timestampMs: now.getTime(),
  };
}

function signClock(clock: WibClock): string {
  return crypto
    .createHmac('sha256', SERVER_TIME_SECRET)
    .update(`${clock.wibDate}|${clock.wibTime}|${clock.isAfterCutoff18}`)
    .digest('hex')
    .slice(0, 24);
}

// Track daily server-side 18:00 WIB Auto-Alpa cutoff schedule
let lastCronDate = '';
let lastCronRunAt = '';

function runDailyCutoffTick() {
  const clock = getWibClock();
  if (clock.isAfterCutoff18 && lastCronDate !== clock.wibDate) {
    lastCronDate = clock.wibDate;
    lastCronRunAt = `${clock.wibDate} ${clock.wibTime} WIB`;
  }
}

setInterval(runDailyCutoffTick, 60_000);
runDailyCutoffTick();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Authoritative Server WIB Time
  app.get('/api/server-time', (_req, res) => {
    const clock = getWibClock();
    res.json({
      ...clock,
      timezone: 'Asia/Jakarta',
      signature: signClock(clock),
      cronLastDate: lastCronDate,
      cronLastRunAt: lastCronRunAt,
    });
  });

  // 2. Server-Side 18:00 WIB Cutoff Validator
  app.post('/api/jurnal/verify-cutoff', (req, res) => {
    const tanggal = typeof req.body?.tanggal === 'string' ? req.body.tanggal.trim() : '';
    const isDraft = Boolean(req.body?.isDraft);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      res.status(400).json({ allowed: false, reason: 'Format tanggal tidak valid.' });
      return;
    }

    const clock = getWibClock();
    if (tanggal > clock.wibDate) {
      res.json({
        allowed: false,
        reason: `Tanggal jurnal (${tanggal}) tidak boleh melebihi tanggal hari ini (${clock.wibDate} WIB).`,
        clock,
      });
      return;
    }

    if (!isDraft && tanggal === clock.wibDate && clock.isAfterCutoff18) {
      res.json({
        allowed: false,
        reason: `Batas waktu pengiriman jurnal harian pukul 18.00 WIB telah terlewati (waktu server: ${clock.wibTime} WIB).`,
        clock,
      });
      return;
    }

    res.json({
      allowed: true,
      clock,
      signature: signClock(clock),
    });
  });

  // 3. Server-Side Auto-Alpa Evaluator (Cron-backed)
  app.get('/api/cron/alpa-status', (_req, res) => {
    const clock = getWibClock();
    res.json({
      timezone: 'Asia/Jakarta',
      wibDate: clock.wibDate,
      wibTime: clock.wibTime,
      isAfterCutoff18: clock.isAfterCutoff18,
      cronLastDate: lastCronDate,
      cronLastRunAt: lastCronRunAt,
    });
  });

  app.post('/api/cron/evaluate-alpa', (req, res) => {
    const hariPkl: string[] = Array.isArray(req.body?.hariPkl)
      ? req.body.hariPkl.filter((d: unknown) => typeof d === 'string').slice(0, 7)
      : ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const existingDates = new Set<string>(
      Array.isArray(req.body?.existingDates)
        ? req.body.existingDates.filter((d: unknown) => typeof d === 'string').slice(0, 120)
        : []
    );

    const clock = getWibClock();
    const missingDates: string[] = [];

    // Evaluate last 7 days strictly against WIB server clock
    for (let offset = 0; offset < 7; offset++) {
      const target = new Date(clock.timestampMs - offset * 86_400_000);
      const c = getWibClock(target);
      if (offset === 0 && !clock.isAfterCutoff18) continue;
      if (!hariPkl.includes(c.dayNameWib)) continue;
      if (!existingDates.has(c.wibDate)) {
        missingDates.push(c.wibDate);
      }
    }

    res.json({
      evaluatedAtWib: `${clock.wibDate} ${clock.wibTime} WIB`,
      isAfterCutoff18: clock.isAfterCutoff18,
      missingAlpaDates: missingDates,
    });
  });

  // 4. Safe Nominatim Address Autocomplete Proxy (SSRF-safe allowlist)
  app.get('/api/geocode', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2 || q.length > 120) {
      res.status(400).json({ results: [], error: 'Kata kunci alamat minimal 2 karakter.' });
      return;
    }
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', '5');
      url.searchParams.set('countrycodes', 'id');
      url.searchParams.set('q', q);

      const response = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'ePKL-SMK-AlFatah-Banjarnegara/3.1',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        res.json({ results: [] });
        return;
      }
      const raw = (await response.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
      }>;
      const results = (Array.isArray(raw) ? raw : []).slice(0, 5).map((item) => ({
        label: String(item.display_name || '').slice(0, 220),
        lat: Number(item.lat),
        lng: Number(item.lon),
      }));
      res.json({ results });
    } catch {
      res.json({ results: [] });
    }
  });

  // Mount Vite in dev or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`e-PKL server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
