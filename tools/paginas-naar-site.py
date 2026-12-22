# Zet de goedgekeurde pagina-ontwerpen (zie tools/paginas.json) om naar public/<pad>.html.
# Gebruik: python3 tools/paginas-naar-site.py /mnt/project-files/website/paginas
# Links worden op hun tekst herkend. Een pagina die nog niet goedgekeurd is, valt terug
# op het juiste stuk van de startpagina, zodat er nooit een dode link is.
import json, os, re, sys

BRONMAP = sys.argv[1]
HIER = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HIER, '..', 'public')
lijst = json.load(open(os.path.join(HIER, 'paginas.json'), encoding='utf-8'))['paginas']
klaar = {p['pad'] for p in lijst}

def pagina(pad, terugval):
    return '/' + pad if pad in klaar else terugval

LINKS = {
    '': '/', 'Start': '/', 'waakzaam': '/', 'waakzaamjouw training tegen oplichting': '/',
    'Hoe het werkt': pagina('hoe-het-werkt', '/#hoe'),
    'Formules': pagina('formules', '/#formules'),
    'Cadeau geven': pagina('formules', '/#formules') + ('#cadeau' if 'formules' in klaar else ''),
    'Meer over cadeau geven →': pagina('formules', '/#formules'),
    'Veiligheid': pagina('veiligheid', '/#veilig'),
    'Vragen': pagina('vragen', '/#vragen'),
    'Veelgestelde vragen': pagina('vragen', '/#vragen'),
    'Contact': pagina('contact', '/#contact'),
    'Neem contact op': pagina('contact', '/#contact'),
    'Op de wachtlijst': '/#wachtlijst',
    'Zet me op de wachtlijst': '/#wachtlijst',
    'Privacyverklaring': '/privacy', 'privacyverklaring': '/privacy',
    'Lees onze volledige privacyverklaring →': '/privacy',
    'Cookies': '/privacy#cookies',
    'Voorwaarden': '/voorwaarden', 'Algemene voorwaarden': '/voorwaarden',
}
# Onderwerpen op de pagina Vragen: link naar de kop op dezelfde pagina.
ONDERWERPEN = {'Algemeen': 'algemeen', 'Oefeningen': 'oefeningen',
               'Prijs en betalen': 'prijs', 'Privacy en gegevens': 'privacy'}
LINKS.update({tekst: '#' + anker for tekst, anker in ONDERWERPEN.items()})
ZONDER_LINK = set()  # teksten die (nog) geen link krijgen

def links(body, bron):
    def vervang(m):
        attrs, binnen = m.group(1), m.group(2)
        tekst = re.sub(r'<[^>]+>', '', binnen).strip()
        if tekst in ZONDER_LINK:
            return '<span' + attrs + '>' + binnen + '</span>'
        if tekst in LINKS:
            return '<a href="' + LINKS[tekst] + '"' + attrs + '>' + binnen + '</a>'
        raise SystemExit(f'{bron}: onbekende link "{tekst}". Voeg ze toe aan LINKS.')
    return re.sub(r'<a href="#"([^>]*)>(.*?)</a>', vervang, body, flags=re.S)

FOUTVAK = ('<div id="ct-fout" role="alert" hidden style="background: #FDECEC; border: 1px solid #F3B7B7; '
           'color: #7A1616; border-radius: 12px; padding: 12px 14px; font-size: 16px"></div>')
HONINGPOT = ('<div class="wl-hp" aria-hidden="true"><label for="ct-website">Laat dit veld leeg</label>'
             '<input id="ct-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>')

def contactformulier(body, bron):
    """Maakt van het ontwerp-formulier een echt formulier dat naar /api/contact verstuurt."""
    def vervang(oud, nieuw, aantal=1):
        nonlocal body
        if body.count(oud) != aantal:
            raise SystemExit(f'{bron}: verwacht {aantal}x "{oud[:50]}", gevonden {body.count(oud)}x')
        body = body.replace(oud, nieuw)
    vervang('<sc-if value="{{ notSent }}" hint-placeholder-val="{{ true }}">', '<div id="ct-formblok">')
    vervang('<form onSubmit="{{ submit }}"', '<form id="contact-form" action="/api/contact" method="post" novalidate')
    vervang('<sc-if value="{{ sent }}" hint-placeholder-val="{{ false }}"><div',
            '<div id="ct-bedankt" hidden tabindex="-1" role="status"><div')
    # Het eerste </sc-if> sluit het formulierblok, het tweede het bedankblok (dat al een eigen div heeft).
    body = body.replace('</sc-if>', '</div>', 1)
    vervang('</div></sc-if>', '</div></div>')
    for veld, naam in (('c-naam', 'naam'), ('c-tel', 'telefoon'), ('c-mail', 'email'), ('c-msg', 'bericht')):
        vervang(f'id="{veld}"', f'id="{veld}" name="{naam}"')
    # Keuzerondjes: de waarde is de tekst ernaast.
    body, n = re.subn(r'<input type="radio" name="onderwerp"([^>]*)><span>([^<]+)</span>',
                      lambda m: f'<input type="radio" name="onderwerp" value="{m.group(2)}"{m.group(1)}><span>{m.group(2)}</span>', body)
    assert n == 4, (bron, 'onderwerpen', n)
    vervang('<input type="checkbox" required', '<input type="checkbox" name="akkoord" required')
    vervang('<button type="submit"', HONINGPOT + FOUTVAK + '<button type="submit"')
    return body

for p in lijst:
    src = open(os.path.join(BRONMAP, p['bron']), encoding='utf-8').read()
    helmet = re.search(r'<helmet>(.*?)</helmet>', src, re.S).group(1)
    style = re.search(r'<style>(.*?)</style>', helmet, re.S).group(1).strip()
    body = re.search(r'</helmet>\s*(.*?)\s*</x-dc>', src, re.S).group(1)
    body = links(body, p['bron'])
    # Een telefoonnummer mag niet over twee regels breken.
    body = re.sub(r'(<a href="tel:[^"]*"[^>]*>)([^<]+)', lambda m: m.group(1) + m.group(2).replace(' ', '&nbsp;'), body)
    # Een brede tabel mag op gsm opzij schuiven, in plaats van de hele pagina breder te maken.
    body = re.sub(r'(<table\b.*?</table>)', r'<p class="tabel-tip">Schuif de tabel opzij om alle formules te zien →</p>'
                  r'<div class="tabel-schuif" role="region" aria-label="Vergelijkingstabel, schuif opzij om alles te zien" tabindex="0">\1</div>', body, flags=re.S)
    extra_css, extra_js = '', ''
    if p['pad'] == 'contact':
        body = contactformulier(body, p['bron'])
        extra_css = '\n.wl-hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}'
        extra_js = '\n<script src="/js/contact.js" defer></script>'
    # Geef de koppen van de onderwerpen een anker, zodat de links hierboven werken.
    body = re.sub(r'<h2([^>]*)>(' + '|'.join(map(re.escape, ONDERWERPEN)) + r')</h2>',
                  lambda m: f'<h2 id="{ONDERWERPEN[m.group(2)]}"{m.group(1)}>{m.group(2)}</h2>', body)
    # Een menu zonder naam heet "Hoofdmenu", zodat een schermlezer de menu's uit elkaar houdt.
    body = re.sub(r'<nav(?![^>]*aria-label)', '<nav aria-label="Hoofdmenu"', body)
    # Een aria-label op een gewone <span> leest een schermlezer niet voor: maak er een beeld van.
    body = re.sub(r'<span((?:(?!role=)[^>])*?) aria-label="', r'<span\1 role="img" aria-label="', body)
    assert '{{' not in body and 'sc-if' not in body and 'href="#"' not in body, p['bron']
    html = f'''<!doctype html>
<html lang="nl-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{p['titel']} · Waakzaam</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css">
<link rel="stylesheet" href="/css/responsief.css">
<script src="/js/anker.js" defer></script>
<style>
{style}{extra_css}
</style>{extra_js}
</head>
<body>
{body}
</body>
</html>
'''
    uit = os.path.join(PUBLIC, p['pad'] + '.html')
    open(uit, 'w', encoding='utf-8').write(html)
    print('geschreven:', os.path.relpath(uit))
