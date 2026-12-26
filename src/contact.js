// Controle van een bericht via het contactformulier. Los van de worker, zodat het makkelijk te testen is.

export const ONDERWERPEN = ['De formules en prijzen', 'Een simulatie die ik kreeg', 'Cadeau geven', 'Iets anders'];

const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,180}\.[a-z]{2,24}$/i;

function tekst(waarde, max, metRegels = false) {
  if (typeof waarde !== 'string') return '';
  // Geen stuurtekens of HTML-tekens bewaren (een bericht mag wel regels hebben).
  const weg = metRegels ? /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f<>]/g : /[\u0000-\u001f\u007f<>]/g;
  return waarde.replace(weg, '').trim().slice(0, max);
}

/**
 * Geeft { ok: true, bericht } of { ok: false, fout } terug.
 * `spam: true` betekent: het verborgen veld is ingevuld; doe alsof het gelukt is maar verstuur niets.
 */
export function controleerContact(invoer) {
  if (!invoer || typeof invoer !== 'object') return { ok: false, fout: 'Ongeldig bericht.' };
  if (typeof invoer.website === 'string' && invoer.website.trim() !== '') return { ok: true, spam: true };

  const naam = tekst(invoer.naam, 80);
  if (!naam) return { ok: false, fout: 'Vul je naam in.' };
  const email = tekst(invoer.email, 254).toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, fout: 'Vul een geldig e-mailadres in.' };
  const telefoon = tekst(invoer.telefoon, 30);
  if (telefoon && !/^[+0-9 ()./-]{6,30}$/.test(telefoon)) {
    return { ok: false, fout: 'Dit telefoonnummer klopt niet. Je mag het ook leeg laten.' };
  }
  const bericht = tekst(invoer.bericht, 4000, true);
  if (bericht.length < 2) return { ok: false, fout: 'Schrijf je vraag in het berichtvak.' };
  if (invoer.akkoord !== true) return { ok: false, fout: 'Je moet akkoord gaan met de privacyverklaring.' };
  const onderwerp = ONDERWERPEN.includes(invoer.onderwerp) ? invoer.onderwerp : 'Iets anders';

  return { ok: true, bericht: { naam, email, telefoon, onderwerp, bericht } };
}
