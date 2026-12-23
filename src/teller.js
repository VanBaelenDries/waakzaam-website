// Bewaart alleen aantallen: per dag, per bron en per pagina. Geen gegevens over personen.
// Cloudflare maakt deze opslag zelf aan (Durable Object met SQLite). Elke testversie heeft een eigen, lege teller.

const MAX_BRONNEN_PER_DAG = 200;

export class Teller {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS telling (
      dag TEXT NOT NULL, soort TEXT NOT NULL, bron TEXT NOT NULL, pagina TEXT NOT NULL, aantal INTEGER NOT NULL,
      PRIMARY KEY (dag, soort, bron, pagina)) WITHOUT ROWID`);
  }

  tel({ dag, soort, bron, pagina }) {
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

  async fetch(request) {
    if (request.method === 'POST') {
      this.tel(await request.json());
      return new Response(null, { status: 204 });
    }
    return Response.json(this.lees(new URL(request.url).searchParams.get('vanaf') || ''));
  }
}

function teller(env) {
  return env.TELLER.get(env.TELLER.idFromName('site'));
}

/** Telt op de achtergrond. Lukt het niet, dan merkt de bezoeker daar niets van. */
export function telOp(env, ctx, telling) {
  if (!env.TELLER) return;
  const werk = (async () => {
    try {
      await teller(env).fetch('https://teller/', { method: 'POST', body: JSON.stringify(telling) });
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
