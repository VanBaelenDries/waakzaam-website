// Bewaart alleen aantallen: per dag, per bron en per pagina. Geen gegevens over personen.
// Cloudflare maakt deze opslag zelf aan (Durable Object met SQLite). Elke testversie heeft een eigen, lege teller.

const MAX_BRONNEN_PER_DAG = 200;

export class Teller {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS telling (
      dag TEXT NOT NULL, soort TEXT NOT NULL, bron TEXT NOT NULL, pagina TEXT NOT NULL, aantal INTEGER NOT NULL,
      PRIMARY KEY (dag, soort, bron, pagina)) WITHOUT ROWID`);
    // Dagcijfers uit Google Ads, voor de widget. Apart, zodat ze nooit als bezoeken meetellen.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS advertentie (
      dag TEXT NOT NULL PRIMARY KEY, impressies INTEGER NOT NULL, kliks INTEGER NOT NULL, kosten REAL NOT NULL) WITHOUT ROWID`);
    // De weg van bezoek tot klik of wachtlijst. Apart, zodat een stap nooit als bezoek meetelt.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS stap (
      dag TEXT NOT NULL, stap TEXT NOT NULL, bron TEXT NOT NULL, pagina TEXT NOT NULL, aantal INTEGER NOT NULL,
      PRIMARY KEY (dag, stap, bron, pagina)) WITHOUT ROWID`);
  }

  telStap({ dag, stap, bron, pagina }) {
    const [rij] = this.sql.exec('SELECT COUNT(DISTINCT bron) AS n, COALESCE(MAX(bron = ?), 0) AS bekend FROM stap WHERE dag = ?', bron, dag).toArray();
    this.sql.exec(
      `INSERT INTO stap (dag, stap, bron, pagina, aantal) VALUES (?, ?, ?, ?, 1)
       ON CONFLICT (dag, stap, bron, pagina) DO UPDATE SET aantal = aantal + 1`,
      dag, stap, rij.bekend || rij.n < MAX_BRONNEN_PER_DAG ? bron : '~overige', pagina,
    );
  }

  leesStappen(vanaf) {
    return this.sql.exec('SELECT stap, bron, pagina, SUM(aantal) AS aantal FROM stap WHERE dag >= ? GROUP BY stap, bron, pagina', vanaf).toArray();
  }

  tel({ dag, soort, bron, pagina }) {
    // Bezoeken en inschrijvingen zijn ook de eerste en de laatste stap van de weg.
    this.telStap({ dag, stap: soort, bron, pagina });
    // Rem op verzonnen labels: na 200 verschillende bronnen op een dag komt de rest samen.
    const [rij] = this.sql.exec(
      'SELECT COUNT(DISTINCT bron) AS n, COALESCE(MAX(bron = ?), 0) AS bekend FROM telling WHERE dag = ?', bron, dag,
    ).toArray();
    const naam = rij.bekend || rij.n < MAX_BRONNEN_PER_DAG ? bron : '~overige';
    this.sql.exec(
      `INSERT INTO telling (dag, soort, bron, pagina, aantal) VALUES (?, ?, ?, ?, 1)
       ON CONFLICT (dag, soort, bron, pagina) DO UPDATE SET aantal = aantal + 1`,
      dag, soort, naam, pagina,
    );
  }

  lees(vanaf) {
    return this.sql.exec('SELECT dag, soort, bron, pagina, aantal FROM telling WHERE dag >= ? ORDER BY dag', vanaf).toArray();
  }

  bewaarAdvertenties({ dag, impressies, kliks, kosten }) {
    this.sql.exec(
      `INSERT INTO advertentie (dag, impressies, kliks, kosten) VALUES (?, ?, ?, ?)
       ON CONFLICT (dag) DO UPDATE SET impressies = excluded.impressies, kliks = excluded.kliks, kosten = excluded.kosten`,
      dag, impressies, kliks, kosten,
    );
  }

  leesAdvertenties(dag) {
    return this.sql.exec('SELECT impressies, kliks, kosten FROM advertentie WHERE dag = ?', dag).toArray()[0] || null;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/advertenties') {
      if (request.method !== 'POST') return Response.json(this.leesAdvertenties(url.searchParams.get('dag') || ''));
      this.bewaarAdvertenties(await request.json());
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/stap') {
      if (request.method !== 'POST') return Response.json(this.leesStappen(url.searchParams.get('vanaf') || ''));
      this.telStap(await request.json());
      return new Response(null, { status: 204 });
    }
    if (request.method === 'POST') {
      this.tel(await request.json());
      return new Response(null, { status: 204 });
    }
    return Response.json(this.lees(url.searchParams.get('vanaf') || ''));
  }
}

function teller(env) {
  return env.TELLER.get(env.TELLER.idFromName('site'));
}

/** Telt op de achtergrond. Lukt het niet, dan merkt de bezoeker daar niets van. */
export function telOp(env, ctx, telling, pad = '/') {
  if (!env.TELLER) return;
  const werk = (async () => {
    try {
      await teller(env).fetch(`https://teller${pad}`, { method: 'POST', body: JSON.stringify(telling) });
    } catch {
      console.error('Teller werkt niet');
    }
  })();
  ctx?.waitUntil?.(werk);
}

export async function leesTelling(env, vanaf) {
  const res = await teller(env).fetch(`https://teller/?vanaf=${vanaf}`);
  if (!res.ok) throw new Error('Teller werkt niet');
  return res.json();
}

export async function leesStappen(env, vanaf) {
  const res = await teller(env).fetch(`https://teller/stap?vanaf=${vanaf}`);
  if (!res.ok) throw new Error('Teller werkt niet');
  return res.json();
}

export async function bewaarAdvertenties(env, cijfers) {
  const res = await teller(env).fetch('https://teller/advertenties', { method: 'POST', body: JSON.stringify(cijfers) });
  if (!res.ok) throw new Error('Teller werkt niet');
}

export async function leesAdvertenties(env, dag) {
  const res = await teller(env).fetch(`https://teller/advertenties?dag=${dag}`);
  if (!res.ok) throw new Error('Teller werkt niet');
  return res.json();
}
