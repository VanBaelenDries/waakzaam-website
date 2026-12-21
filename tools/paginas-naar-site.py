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
    '': '/', 'Start': '/', 'waakzaam': '/',
    'Hoe het werkt': pagina('hoe-het-werkt', '/#hoe'),
    'Formules': pagina('formules', '/#formules'),
    'Cadeau geven': pagina('formules', '/#formules'),
    'Meer over cadeau geven →': pagina('formules', '/#formules'),
    'Veiligheid': pagina('veiligheid', '/#veilig'),
    'Vragen': pagina('vragen', '/#vragen'),
    'Veelgestelde vragen': pagina('vragen', '/#vragen'),
    'Contact': pagina('contact', '/#contact'),
    'Op de wachtlijst': '/#wachtlijst',
    'Zet me op de wachtlijst': '/#wachtlijst',
    'Privacyverklaring': '/privacy', 'privacyverklaring': '/privacy',
    'Lees onze volledige privacyverklaring →': '/privacy',
    'Cookies': '/privacy#cookies',
}
# Onderwerpen op de pagina Vragen: link naar de kop op dezelfde pagina.
ONDERWERPEN = {'Algemeen': 'algemeen', 'Oefeningen': 'oefeningen',
               'Prijs en betalen': 'prijs', 'Privacy en gegevens': 'privacy'}
LINKS.update({tekst: '#' + anker for tekst, anker in ONDERWERPEN.items()})
ZONDER_LINK = {'Voorwaarden'}  # pagina bestaat nog niet: tekst zonder link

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

for p in lijst:
    src = open(os.path.join(BRONMAP, p['bron']), encoding='utf-8').read()
    helmet = re.search(r'<helmet>(.*?)</helmet>', src, re.S).group(1)
    style = re.search(r'<style>(.*?)</style>', helmet, re.S).group(1).strip()
    body = re.search(r'</helmet>\s*(.*?)\s*</x-dc>', src, re.S).group(1)
    body = links(body, p['bron'])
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
<style>
{style}
</style>
</head>
<body>
{body}
</body>
</html>
'''
    uit = os.path.join(PUBLIC, p['pad'] + '.html')
    open(uit, 'w', encoding='utf-8').write(html)
    print('geschreven:', os.path.relpath(uit))
