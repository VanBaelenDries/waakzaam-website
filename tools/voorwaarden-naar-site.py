# Zet de algemene voorwaarden (Markdown uit de juridische map) om naar public/voorwaarden.html.
# Gebruik: python3 tools/voorwaarden-naar-site.py /mnt/project-files/juridisch/algemene-voorwaarden.md
# Plaatshouders tussen [ ] die nog niet gekend zijn, verschijnen zichtbaar als "nog in te vullen".
import html, os, re, sys

BEKEND = {'e-mailadres': '<a href="mailto:info@waakzaam.com">info@waakzaam.com</a>',
          'telefoonnummer': '<a href="tel:+32470524062">+32&nbsp;470&nbsp;52&nbsp;40&nbsp;62</a>'}

def inline(t):
    t = html.escape(t.replace('\\[', '[').replace('\\]', ']'), quote=False)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    def plaats(m):
        k = m.group(1)
        return BEKEND.get(k, f'<mark class="in-te-vullen">[{k}: nog in te vullen]</mark>')
    t = re.sub(r'\[([^\]]+)\]', plaats, t)
    t = re.sub(r'(www\.consumentenombudsdienst\.be)', r'<a href="https://\1">\1</a>', t)
    return t

regels = open(sys.argv[1], encoding='utf-8').read().split('\n')
uit, lijst, citaat, alinea = [], None, [], []
def sluit():
    global lijst
    if alinea: uit.append('<p>' + inline(' '.join(alinea)) + '</p>'); alinea.clear()
    if lijst: uit.append(f'</{lijst}>'); lijst = None
    if citaat: uit.append('<blockquote>' + ''.join(f'<p>{inline(c)}</p>' for c in citaat if c) + '</blockquote>'); citaat.clear()
titel = ''
for r in regels:
    s = r.strip()
    if s.startswith('# '): titel = s[2:]; continue
    if not s: sluit(); continue
    if s.startswith('>'):
        if alinea or lijst: pass
        citaat.append(s.lstrip('>').strip()); continue
    m = re.match(r'^(#{2,3}) (.*)', s)
    if m:
        sluit(); n = len(m.group(1)); tekst = m.group(2)
        anker = re.sub(r'[^a-z0-9]+', '-', tekst.lower()).strip('-')[:40]
        uit.append(f'<h{n} id="{anker}">{inline(tekst)}</h{n}>'); continue
    m = re.match(r'^(\d+)\. (.*)', s) or None
    b = re.match(r'^[-*] (.*)', s)
    if m or b:
        soort = 'ol' if m else 'ul'
        if alinea: sluit()
        if lijst != soort:
            if lijst: uit.append(f'</{lijst}>')
            uit.append(f'<{soort}>'); lijst = soort
        uit.append('<li>' + inline((m or b).group(2 if m else 1)) + '</li>'); continue
    if lijst: sluit()
    alinea.append(s)
sluit()

open_plekken = len(re.findall(r'class="in-te-vullen"', '\n'.join(uit)))
let_op = ('<p class="let-op"><strong>Ontwerp, nog na te lezen.</strong> Deze voorwaarden gelden pas zodra je bij ons iets kan kopen. '
          'Gemarkeerde stukken vullen we nog in.</p>') if open_plekken else ''
kort = ('<div class="kort"><p><strong>Kort gezegd</strong></p><ul>'
        '<li>We leren je oplichting herkennen, maar niemand kan garanderen dat je nooit slachtoffer wordt.</li>'
        '<li>We zijn geen verzekering: geld dat echte oplichters buitmaken, kunnen we niet terugbetalen.</li>'
        '<li>We zijn geen bank en geen politie. Opgelicht? Bel meteen je bank en Card Stop op <strong>078 170 170</strong>.</li>'
        '</ul></div>')
pagina = f'''<!doctype html>
<html lang="nl-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Algemene voorwaarden · Waakzaam</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts/fonts.css">
<link rel="stylesheet" href="/css/pagina.css">
<link rel="stylesheet" href="/css/responsief.css">
</head>
<body>
<header><a href="/" class="logo" aria-label="Waakzaam, naar de startpagina"><img src="/favicon.svg" width="30" height="34" alt=""><span>waakzaam</span><span class="streep" aria-hidden="true"></span><span class="slogan">jouw training<br>tegen oplichting</span></a></header>
<main>
<h1>{inline(titel or 'Algemene voorwaarden')}</h1>
{let_op}
{kort}
{chr(10).join(uit)}
<p><a href="/">← Terug naar de startpagina</a> · <a href="/privacy">Privacyverklaring</a> · <a href="/contact">Contact</a></p>
</main>
</body>
</html>
'''
doel = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'voorwaarden.html')
open(doel, 'w', encoding='utf-8').write(pagina)
print('geschreven: public/voorwaarden.html, nog in te vullen:', open_plekken)
