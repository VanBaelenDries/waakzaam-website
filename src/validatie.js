// Controle van een wachtlijst-inschrijving. Los van de worker, zodat het makkelijk te testen is.

export const VOOR_WIE = ['Voor mezelf', 'Als cadeau voor iemand anders', 'Voor mezelf en iemand anders'];
export const KANALEN = ['E-mail', 'Sms of WhatsApp', 'Telefoon', 'Brief in de bus'];
export const FORMULES = ['Digitaal', 'Compleet', 'Thuis', 'Weet ik nog niet'];

const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,180}\.[a-z]{2,24}$/i;

function tekst(waarde, max) {
  if (typeof waarde !== 'string') return '';
  // Geen stuurtekens of HTML-tekens bewaren.
  return waarde.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);
}

/**
 * Geeft { ok: true, inschrijving } of { ok: false, fout } terug.
 * `spam: true` betekent: het verborgen veld is ingevuld; doe alsof het gelukt is maar bewaar niets.
 */
export function controleer(invoer) {
  if (!invoer || typeof invoer !== 'object') {
    return { ok: false, fout: 'Ongeldige inschrijving.' };
  }
  if (typeof invoer.website === 'string' && invoer.website.trim() !== '') {
    return { ok: true, spam: true };
  }

  const email = tekst(invoer.email, 254).toLowerCase();
  if (!EMAIL.test(email)) {
    return { ok: false, fout: 'Vul een geldig e-mailadres in.' };
  }
  if (invoer.akkoord !== true) {
    return { ok: false, fout: 'Je moet akkoord gaan met de privacyverklaring.' };
  }

  const postcode = tekst(invoer.postcode, 4);
  if (postcode && !/^[1-9][0-9]{3}$/.test(postcode)) {
    return { ok: false, fout: 'Een Belgische postcode heeft 4 cijfers, bijvoorbeeld 9000.' };
  }

  const voorwie = VOOR_WIE.includes(invoer.voorwie) ? invoer.voorwie : '';
  const formule = FORMULES.includes(invoer.formule) ? invoer.formule : '';
  const kanalen = Array.isArray(invoer.kanalen)
    ? [...new Set(invoer.kanalen.filter((k) => KANALEN.includes(k)))]
    : [];

  return {
    ok: true,
    inschrijving: {
      email,
      voornaam: tekst(invoer.voornaam, 60),
      postcode,
      voorwie,
      kanalen,
      formule,
    },
  };
}
