# Zet het ontwerp (landing-ontwerp.dc.html uit project-files) om naar public/index.html.
# Gebruik: python3 tools/ontwerp-naar-site.py <ontwerp.dc.html> public/index.html
# Na het omzetten: npm run check.
import re, sys
src = open(sys.argv[1], encoding='utf-8').read()
out = sys.argv[2]
helmet = re.search(r'<helmet>(.*?)</helmet>', src, re.S).group(1)
style = re.search(r'<style>(.*?)</style>', helmet, re.S).group(1).strip()
body = re.search(r'</helmet>\s*(.*?)\s*</x-dc>', src, re.S).group(1)

# form: names and values
body = body.replace('<form onSubmit="{{ submit }}"', '<form id="wachtlijst-form" action="/api/wachtlijst" method="post" novalidate')
body = body.replace('<input id="wl-naam" type="text"', '<input id="wl-naam" name="voornaam" type="text" maxlength="60"')
body = body.replace('<input id="wl-pc" type="text"', '<input id="wl-pc" name="postcode" type="text" maxlength="4" pattern="[0-9]{4}"')
body = body.replace('<input id="wl-mail" type="email"', '<input id="wl-mail" name="email" type="email" maxlength="200"')
def addval(m):
    tag, label = m.group(1), m.group(2)
    val = label.split(' · ')[0].split(',')[0].strip()
    return tag.replace('<input ', '<input value="%s" ' % val.replace('"','')) + '<span>' + label + '</span>'
body = re.sub(r'(<input type="(?:radio|checkbox)" name="(?:voorwie|kanaal|formule)"[^>]*>)<span>([^<]*)</span>', addval, body)
body = body.replace('<input type="checkbox" required', '<input type="checkbox" name="akkoord" value="ja" required')
# honeypot + turnstile slot + error before submit button
body = body.replace('<button type="submit"',
  '<div class="wl-hp" aria-hidden="true"><label for="wl-website">Laat dit veld leeg</label><input id="wl-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>\n'
  '            <div id="wl-turnstile" data-sitekey=""></div>\n'
  '            <div id="wl-fout" role="alert" hidden style="background: #FDECEC; border: 1px solid #F3B7B7; color: #7A1616; border-radius: 12px; padding: 12px 14px; font-size: 16px"></div>\n'
  '            <button type="submit"', 1)
# sc-if blocks
body = re.sub(r'<sc-if value="\{\{ notSent \}\}"[^>]*>', '<div id="wl-formblok">', body)
body = re.sub(r'<sc-if value="\{\{ sent \}\}"[^>]*>', '<div id="wl-bedankt" hidden tabindex="-1">', body)
body = body.replace('</sc-if>', '</div>')
# Contact in het menu springt naar de voettekst met het contactadres, tot er een contactpagina is.
body = body.replace('<footer id="privacy"', '<footer id="contact"')
# Menu bovenaan: link naar een eigen pagina zodra die goedgekeurd is (tools/paginas.json).
import json, os
_klaar = {x['pad'] for x in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'paginas.json'), encoding='utf-8'))['paginas']}
_menu = {'#hoe': 'hoe-het-werkt', '#formules': 'formules', '#veilig': 'veiligheid', '#vragen': 'vragen', '#contact': 'contact'}
def _nav(m):
    nav = m.group(0)
    for anker, pad in _menu.items():
        if pad in _klaar:
            nav = nav.replace('href="%s"' % anker, 'href="/%s"' % pad)
    return nav
body = re.sub(r'<nav.*?</nav>', _nav, body, count=1, flags=re.S)
# Onderaan de startpagina: hetzelfde menu als bovenaan, en een knop terug naar boven.
_onder = ('<nav aria-label="Menu onderaan" class="menu-onder">'
          + ''.join(f'<a href="{h}">{t}</a>' for h, t in [
              ('/hoe-het-werkt' if 'hoe-het-werkt' in _klaar else '#hoe', 'Hoe het werkt'),
              ('/formules' if 'formules' in _klaar else '#formules', 'Formules'),
              ('/veiligheid' if 'veiligheid' in _klaar else '#veilig', 'Veiligheid'),
              ('/vragen' if 'vragen' in _klaar else '#vragen', 'Vragen'),
              ('/contact' if 'contact' in _klaar else '#contact', 'Contact'),
              ('#wachtlijst', 'Op de wachtlijst')])
          + '<a href="#boven" class="naar-boven">↑ Naar boven</a></nav>')
# Algemene voorwaarden in de voettekst van de startpagina.
assert len(re.findall(r'<a href="[^"]*">Cookies</a>', body)) == 1
body = re.sub(r'(<a href="[^"]*">Cookies</a>)', r'\1 · <a href="/voorwaarden">Voorwaarden</a>', body)
assert body.count('Samen waakzaam tegen oplichting.</div>') == 1
body = body.replace('Samen waakzaam tegen oplichting.</div>', 'Samen waakzaam tegen oplichting.</div>' + _onder)
# (het anker 'boven' staat op <body>, want de kop blijft bovenaan plakken)
body = re.sub(r'<nav(?![^>]*aria-label)', '<nav aria-label="Hoofdmenu"', body, count=1)
assert '{{' not in body and 'sc-if' not in body, 'template left'
body = body.replace('href="#privacy">Privacyverklaring', 'href="/privacy">Privacyverklaring').replace('href="#privacy">privacyverklaring', 'href="/privacy">privacyverklaring').replace('href="#privacy">Cookies', 'href="/privacy#cookies">Cookies')
html = f'''<!doctype html>
<html lang="nl-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Waakzaam: samen waakzaam tegen oplichting</title>
<meta name="description" content="Waakzaam helpt senioren in Vlaanderen oplichting herkennen, met veilige oefenberichten per e-mail, sms, telefoon en brief, en duidelijke uitleg in gewone taal.">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css">
<link rel="stylesheet" href="/css/responsief.css">
<script src="/js/anker.js" defer></script>
<style>
{style}
.wl-hp{{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}}
</style>
<script src="/js/wachtlijst.js" defer></script>
</head>
<body id="boven">
{body}
</body>
</html>
'''
open(out, 'w', encoding='utf-8').write(html)
print(len(html))
