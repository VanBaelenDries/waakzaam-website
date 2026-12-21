"""Bouwt huisstijl/voorbeelden.html: logo, kleuren, letters en blokken van Waakzaam.
Gebruik: python3 voorbeelden.py <huisstijlmap> <fontsmap> [--fonts-inline]"""
import sys, os, base64, json, html
H, FONTS = sys.argv[1], sys.argv[2]
INLINE = "--fonts-inline" in sys.argv
tok = json.load(open(os.path.join(H, "tokens.json")))
css_tokens = open(os.path.join(H, "tokens.css")).read()
logo = lambda n: open(os.path.join(H, "logo", n)).read().split("?>")[-1]

def fontface(fam, w, f):
    p = os.path.join(FONTS, f)
    src = "data:font/woff2;base64," + base64.b64encode(open(p, "rb").read()).decode() if INLINE else p
    return f"@font-face{{font-family:'{fam}';font-weight:{w};font-style:normal;font-display:swap;src:url({src}) format('woff2')}}"
faces = "".join([fontface("Inter", w, f"inter-latin-{w}-normal.woff2") for w in (400, 500, 600, 700)] +
                [fontface("Plus Jakarta Sans", w, f"plus-jakarta-sans-latin-{w}-normal.woff2") for w in (600, 700, 800)])

ICO = {
 "mail": '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7 L12 13 L20 7"/>',
 "sms": '<path d="M4 6 a3 3 0 0 1 3 -3 h10 a3 3 0 0 1 3 3 v8 a3 3 0 0 1 -3 3 h-7 l-4 4 v-4 h0 a3 3 0 0 1 -2 -3 z"/><path d="M8 9 h8 M8 12 h5"/>',
 "tel": '<path d="M6 3 h3 l2 5 -2.5 1.5 a11 11 0 0 0 6 6 L16 13 l5 2 v3 a2 2 0 0 1 -2 2 A16 16 0 0 1 4 5 a2 2 0 0 1 2 -2 z"/>',
 "brief": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9 h6 M7 12 h4"/><rect x="14" y="12" width="4" height="4"/>',
 "lock": '<rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10 V7 a4 4 0 0 1 8 0 v3"/>',
 "eu": '<circle cx="12" cy="12" r="9"/><path d="M3 12 h18 M12 3 a14 14 0 0 1 0 18 M12 3 a14 14 0 0 0 0 18"/>',
 "heart": '<path d="M12 20 C5 15 3 11.5 3 8.5 A4.5 4.5 0 0 1 12 6 A4.5 4.5 0 0 1 21 8.5 C21 11.5 19 15 12 20 Z"/>',
 "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21 a8 8 0 0 1 16 0"/>',
 "users": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20 a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="3"/><path d="M16 14 a5.5 5.5 0 0 1 6 6"/>',
}
def ico(k, c="var(--wz-blauw)", s=28):
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="{c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{ICO[k]}</svg>'
def tick(c="var(--wz-groen)", s=22):
    return f'<svg class="wz-vink" width="{s}" height="{s}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="{c}"/><path d="M7 12.5 L10.5 16 L17 9" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'

def swatch(naam, var, rol, donker=False):
    v = tok[var]
    return (f'<div class="staal"><div class="staal-kleur" style="background:{v}"></div>'
            f'<div class="staal-tekst"><strong>{naam}</strong><code>{v}</code><code>--wz-{var}</code><span>{rol}</span></div></div>')
merk = [("Waakzaam-blauw","blauw","Hoofdkleur, knoppen, links"),("Blauw donker","blauw-donker","Hover, ingedrukt"),
        ("Waakzaam-groen","groen","Schild, vinkjes, focus. Niet voor tekst."),("Groen tekst","groen-tekst","Groene tekst op licht"),
        ("Groen licht","groen-licht","Accent op donker"),("Groen diep","groen-diep","Tekst op groen licht")]
neutraal = [("Inkt","inkt","Titels, hoofdtekst"),("Leisteen","leisteen","Zachtere tekst"),("Grijsblauw","grijsblauw","Bijtekst, bronnen"),
            ("Rand","rand","Kaarten, tabellen"),("Rand invoer","rand-invoer","Invoervelden"),("Mist","mist","Paginaachtergrond"),
            ("Blauw tint","blauw-tint","Icoontegels"),("Groen tint","groen-tint","Labels, goed gezien"),("Let op","letop","Waarschuwingen")]

kanalen = [("mail","E-mail"),("sms","Sms"),("tel","Telefoon"),("brief","Brief in de bus")]
iconen = "".join(f'<div class="ico-tegel" title="{k}">{ico(k)}</div>' for k in ICO)

body = f"""
<header class="kop">
  <div>{logo("waakzaam-logo.svg").replace("<svg ", '<svg height="44" ', 1)}</div>
  <div class="wz-bovenkop">Huisstijl v1.1 · logo V01</div>
</header>

<section><div class="wz-bovenkop">1 · Logo</div><h2>Het logo</h2>
<div class="raster-2">
  <figure class="logo-vak">{logo("waakzaam-logo.svg").replace("<svg ", '<svg height="52" ', 1)}<figcaption>Standaard, op wit of mist<br><code>logo/waakzaam-logo.svg</code></figcaption></figure>
  <figure class="logo-vak donker">{logo("waakzaam-logo-op-donker.svg").replace("<svg ", '<svg height="52" ', 1)}<figcaption>Op donker (inkt of blauw)<br><code>logo/waakzaam-logo-op-donker.svg</code></figcaption></figure>
  <figure class="logo-vak">{logo("waakzaam-schild.svg").replace("<svg ", '<svg height="80" ', 1)}<figcaption>Alleen het schild: app-icoon, favicon, stempel<br><code>logo/waakzaam-schild.svg</code></figcaption></figure>
  <figure class="logo-vak duo"><span class="blauwvlak">{logo("waakzaam-logo-wit.svg").replace("<svg ", '<svg height="40" ', 1)}</span><span>{logo("waakzaam-logo-inkt.svg").replace("<svg ", '<svg height="40" ', 1)}</span><figcaption>Eén kleur, alleen als kleur niet kan<br><code>logo/waakzaam-logo-wit.svg</code> · <code>logo/waakzaam-logo-inkt.svg</code></figcaption></figure>
</div></section>

<section><div class="wz-bovenkop">2 · Kleuren</div><h2>Kleuren</h2>
<h3>Merk</h3><div class="stalen">{"".join(swatch(*m) for m in merk)}</div>
<h3>Neutraal en tinten</h3><div class="stalen">{"".join(swatch(*m) for m in neutraal)}</div>
<p class="klein">Verhouding op de pagina: veel wit en mist, inkt voor tekst, blauw voor wat je kan aanklikken, groen als bevestiging. Geen rood.</p>
</section>

<section><div class="wz-bovenkop">3 · Letters</div><h2>Lettertypen</h2>
<div class="raster-2">
  <div class="wz-kaart"><div class="letter-groot" style="font-family:var(--wz-font-titel);font-weight:800">Aa</div><strong>Plus Jakarta Sans</strong><span class="klein">600 · 700 · 800, voor titels, cijfers en het woordmerk</span></div>
  <div class="wz-kaart"><div class="letter-groot" style="font-family:var(--wz-font-tekst);font-weight:400">Aa</div><strong>Inter</strong><span class="klein">400 · 500 · 600 · 700, voor lopende tekst en formulieren</span></div>
</div>
<div class="wz-kaart typo">
  <div class="wz-bovenkop">Bovenkop · 14 px</div>
  <h1 class="wz-h1">Leer oplichting herkennen, <span>vóór het echt gebeurt.</span></h1>
  <h2 class="wz-h2">Titel van een blok · H2</h2>
  <p>Lopende tekst in Inter, 18 px, regelhoogte 1,6. Korte zinnen, één idee per zin.</p>
  <p class="klein">Bijtekst en bronnen, 14 tot 16 px, in grijsblauw.</p>
</div></section>

<section><div class="wz-bovenkop">4 · Blokken</div><h2>Blokken van de website</h2>
<h3>Knoppen, labels en invoer</h3>
<div class="wz-kaart rij">
  <a class="wz-knop" href="#">Zet me op de wachtlijst</a>
  <a class="wz-knop-2" href="#">Hoe werkt het?</a>
  <span class="wz-label">vreemd webadres</span><span class="wz-label">haast</span>
  <span class="wz-badge">Aanbevolen</span>
  <span class="wz-pil"><i></i>Start in Vlaanderen in 2027</span>
</div>
<div class="wz-kaart veld-demo"><label for="v1">E-mailadres</label><input id="v1" class="wz-veld" placeholder="naam@voorbeeld.be"><span class="klein">We sturen je alleen nieuws over de start.</span></div>

<h3>Kaarten</h3>
<div class="raster-3">
  <div class="wz-kaart"><div class="wz-stap">1</div><div class="wz-kaarttitel">Kennismaken</div><p class="zacht">Een gesprek aan huis of aan de telefoon. Je kiest zelf welke kanalen we gebruiken.</p></div>
  <div class="wz-kaart"><div class="wz-ico-tegel">{ico("brief")}</div><div class="wz-kaarttitel">Brief in de bus</div><p class="zacht">Een valse factuur met QR-code, die naar onze uitleg leidt.</p></div>
  <div class="wz-kaart"><div class="wz-cijfer">6 op 10</div><p class="zacht">Belgen kreeg in drie maanden minstens één phishingpoging</p><span class="klein">Bron: Test Aankoop (2025)</span></div>
</div>

<h3>Formules en uitleg na een oefening</h3>
<div class="raster-3">
  <div class="wz-kaart"><div style="height:26px"></div><div class="wz-kaarttitel">Start</div><span class="zacht">6 maanden</span><div class="wz-prijs">[PRIJS]</div><ul class="wz-vinklijst"><li>{tick()}<span>Twee oefeningen per maand</span></li><li>{tick()}<span>Eindrapport</span></li></ul></div>
  <div class="wz-kaart wz-donker"><span class="wz-badge">Aanbevolen</span><div class="wz-kaarttitel">Compleet</div><span class="zacht">12 maanden</span><div class="wz-prijs">[PRIJS]</div><ul class="wz-vinklijst"><li>{tick("var(--wz-groen-licht)")}<span>Ook oefenbrieven in de bus</span></li><li>{tick("var(--wz-groen-licht)")}<span>Rapport elk kwartaal</span></li></ul></div>
  <div class="wz-kaart wz-uitleg"><div class="uitleg-kop">{logo("waakzaam-schild.svg").replace("<svg ", '<svg height="26" ', 1)}<strong>Goed gezien!</strong></div><p class="zacht">Dit was een oefening van Waakzaam. Je herkende het vreemde webadres en het kleine bedrag dat haast moest maken.</p><div><span class="wz-label">vreemd webadres</span> <span class="wz-label">haast</span></div></div>
</div>

<h3>Lijsten, vragen en waarschuwing</h3>
<div class="raster-2">
  <ul class="wz-vinklijst los"><li class="wz-blok">{tick()}<div><strong>Echt geld?</strong> Nooit. Een oefening kost je niets.</div></li><li class="wz-blok">{tick()}<div><strong>Stoppen?</strong> Altijd, met één telefoontje.</div></li></ul>
  <div><details class="wz-blok" open><summary>Is een oefening gevaarlijk?</summary><p class="zacht">Nee. Klik je op een oefening, dan kom je altijd bij ons terecht met uitleg.</p></details>
  <div class="wz-letop"><strong>Slachtoffer van echte fraude?</strong><br>Bel meteen Card Stop op 078 170 170 en doe aangifte bij de politie.</div></div>
</div>

<h3>Iconen</h3>
<div class="rij">{iconen}</div>
<p class="klein">Lijniconen, 24 px raster, lijndikte 1,9, afgeronde uiteinden. Op een tegel in blauw tint.</p>
</section>
<footer class="klein">Bouwstenen: <code>tokens.css</code> (website, app) en <code>tokens.json</code> (app, ontwerpprogramma's). Uitleg en regels: <code>huisstijl.md</code>.</footer>
"""

page_css = """
*{box-sizing:border-box}
body{margin:0;background:var(--wz-mist);color:var(--wz-inkt);font-family:var(--wz-font-tekst);font-size:var(--wz-tekst);line-height:1.6}
main{max-width:1080px;margin:0 auto;padding:40px 28px 64px}
h2{font-family:var(--wz-font-titel);font-weight:800;font-size:34px;letter-spacing:-.025em;line-height:1.15;margin:6px 0 20px}
h3{font-family:var(--wz-font-titel);font-weight:700;font-size:20px;margin:28px 0 12px}
section{margin-top:56px}
code{font-size:14px;background:var(--wz-blauw-tint);padding:1px 6px;border-radius:6px}
.klein{font-size:var(--wz-tekst-min);color:var(--wz-grijsblauw)} .zacht{color:var(--wz-leisteen);margin:0;font-size:17px}
.kop{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
.raster-2{display:grid;grid-template-columns:repeat(2,1fr);gap:18px}
@media (max-width:720px){.raster-2{grid-template-columns:1fr}}
.raster-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}
.rij .wz-badge{align-self:center}
.rij,.wz-kaart.rij{flex-direction:row;display:flex;flex-wrap:wrap;gap:14px;align-items:center}
.logo-vak{margin:0;background:var(--wz-wit);border:1px solid var(--wz-rand);border-radius:var(--wz-hoek-kaart);padding:36px 28px 20px;display:flex;flex-direction:column;align-items:center;gap:18px;text-align:center}
.logo-vak figcaption{font-size:15px;color:var(--wz-grijsblauw)} .logo-vak.donker{background:var(--wz-inkt)} .logo-vak.donker figcaption{color:var(--wz-tekst-op-donker)} .logo-vak.donker code{background:#2A3350;color:var(--wz-wit)}
.logo-vak.duo{flex-direction:row;flex-wrap:wrap;justify-content:center}
.blauwvlak{background:var(--wz-blauw);padding:14px 18px;border-radius:14px;display:inline-flex}
.stalen{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px}
.staal{background:var(--wz-wit);border:1px solid var(--wz-rand);border-radius:var(--wz-hoek-blok);overflow:hidden}
.staal-kleur{height:80px;border-bottom:1px solid var(--wz-rand)} .staal-tekst{padding:10px 12px;display:flex;flex-direction:column;gap:2px;font-size:14px;line-height:1.4}
.staal-tekst code{background:none;padding:0;font-size:13px;color:var(--wz-grijsblauw)}
.letter-groot{font-size:84px;line-height:1;letter-spacing:-.03em;color:var(--wz-blauw)}
.typo{margin-top:18px;display:flex;flex-direction:column;gap:10px}
.veld-demo{margin-top:14px;display:flex;flex-direction:column;gap:6px;max-width:460px}
.veld-demo label{font-weight:600;font-size:16px}
.ico-tegel{width:52px;height:52px;border-radius:16px;background:var(--wz-blauw-tint);display:flex;align-items:center;justify-content:center}
.uitleg-kop{display:flex;align-items:center;gap:10px}
.klein-cijfer{font-size:30px!important;color:var(--wz-inkt)!important} .wz-donker .klein-cijfer{color:var(--wz-wit)!important}
.los{gap:12px}
footer{margin-top:56px;border-top:1px solid var(--wz-rand);padding-top:18px}
"""

# Componenten: deze klassen mogen zo overgenomen worden in website en app.
comp_css = """
/* Waakzaam componenten (horen bij tokens.css) */
.wz-bovenkop{font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--wz-groen-tekst)}
.wz-h1{margin:0;font-family:var(--wz-font-titel);font-weight:800;font-size:clamp(36px,4.4vw,52px);line-height:1.05;letter-spacing:-.035em}
.wz-h1 span{color:var(--wz-blauw)}
.wz-h2{margin:0;font-family:var(--wz-font-titel);font-weight:800;font-size:clamp(27px,2.8vw,34px);line-height:1.15;letter-spacing:-.025em}
.wz-kaart{background:var(--wz-wit);border:1px solid var(--wz-rand);border-radius:var(--wz-hoek-kaart);padding:28px;display:flex;flex-direction:column;gap:12px}
.wz-kaart.wz-donker{background:var(--wz-inkt);border-color:var(--wz-inkt);color:var(--wz-wit)} .wz-donker .zacht{color:var(--wz-tekst-op-donker)}
.wz-kaarttitel{font-family:var(--wz-font-titel);font-weight:800;font-size:21px;letter-spacing:-.01em}
.wz-blok{background:var(--wz-wit);border:1px solid var(--wz-rand);border-radius:var(--wz-hoek-blok);padding:18px 22px}
details.wz-blok summary{font-weight:700;cursor:pointer} details.wz-blok p{margin:10px 0 0}
.wz-knop{display:inline-block;background:var(--wz-blauw);color:var(--wz-wit);text-decoration:none;font-weight:600;font-size:17px;padding:13px 22px;border-radius:var(--wz-hoek-knop);box-shadow:var(--wz-schaduw-knop);min-height:48px}
@media (max-width:640px){.wz-prijs{font-size:34px}.wz-knop,.wz-knop-2{display:block;text-align:center}}
.wz-knop:hover{background:var(--wz-blauw-donker);color:var(--wz-wit)}
.wz-knop-2{display:inline-block;background:var(--wz-wit);color:var(--wz-inkt);text-decoration:none;font-weight:600;font-size:17px;padding:11px 20px;border-radius:var(--wz-hoek-knop);border:1.5px solid var(--wz-rand-knop);min-height:48px}
.wz-knop:focus-visible,.wz-knop-2:focus-visible,.wz-veld:focus-visible{outline:none;box-shadow:var(--wz-focus)}
.wz-veld{font:inherit;font-size:18px;padding:13px 14px;border:1.5px solid var(--wz-rand-invoer);border-radius:var(--wz-hoek-veld);background:var(--wz-wit);color:var(--wz-inkt)}
.wz-label{display:inline-block;font-size:13px;font-weight:600;color:var(--wz-groen-tekst);background:var(--wz-groen-tint);padding:3px 10px;border-radius:var(--wz-hoek-pil)}
.wz-badge{align-self:flex-start;display:inline-block;font-size:13px;font-weight:700;color:var(--wz-groen-diep);background:var(--wz-groen-licht);padding:4px 12px;border-radius:var(--wz-hoek-pil)}
.wz-pil{display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:var(--wz-groen-tekst);background:var(--wz-wit);border:1px solid #CDEBDF;padding:6px 14px 6px 8px;border-radius:var(--wz-hoek-pil)}
.wz-pil i{width:10px;height:10px;border-radius:5px;background:var(--wz-groen);box-shadow:0 0 0 4px var(--wz-groen-tint)}
.wz-stap{width:44px;height:44px;border-radius:14px;background:var(--wz-blauw);color:var(--wz-wit);font-family:var(--wz-font-titel);font-weight:700;display:flex;align-items:center;justify-content:center}
.wz-ico-tegel{width:52px;height:52px;border-radius:16px;background:var(--wz-blauw-tint);display:flex;align-items:center;justify-content:center}
.wz-prijs{font-family:var(--wz-font-titel);font-weight:800;font-size:38px;letter-spacing:-.02em;line-height:1.1}
.wz-cijfer{font-family:var(--wz-font-titel);font-weight:800;font-size:46px;letter-spacing:-.03em;line-height:1.1;color:var(--wz-blauw)}
.wz-vinklijst{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}
.wz-vinklijst li{display:flex;gap:12px;align-items:flex-start} .wz-vink{flex:none;margin-top:3px}
.wz-letop{margin-top:14px;background:var(--wz-letop);border:1px solid var(--wz-letop-rand);border-radius:var(--wz-hoek-blok);padding:16px 20px;font-size:16px;color:var(--wz-letop-tekst)}
.wz-letop strong{color:#2B2108}
"""
open(os.path.join(H, "componenten.css"), "w").write(comp_css.strip() + "\n")
out = f"""<!DOCTYPE html>
<html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Waakzaam huisstijl: logo, kleuren en blokken</title>
<style>{faces}
{css_tokens}
{comp_css}
{page_css}</style></head>
<body><main>{body}</main></body></html>
"""
name = "voorbeelden.html"
open(os.path.join(H, name), "w").write(out)
print(len(out))
