# Huisstijl en communicatiestijl van Waakzaam

Versie 1.3, 21 december 2026. Goedgekeurd ontwerp: **logovariant V01**.

Visueel overzicht van logo, kleuren en blokken: `voorbeelden.html` (of `voorbeelden.png`). Bestanden om mee te werken: zie hoofdstuk 7.

Dit document is de enige bron voor hoe Waakzaam eruitziet en klinkt: op de website, in e-mails, sms'en, brieven, oefenrapporten, presentaties en advertenties. Alle andere logo- en kleurvoorstellen uit de ontwerpfase (richtingen A, B, D tot J en varianten V02 tot V10) zijn vervallen en worden niet meer gebruikt.

---

## 1. Het merk in één oogopslag

| | |
|---|---|
| **Naam** | Waakzaam. In het logo altijd in kleine letters: `waakzaam`. In lopende tekst met hoofdletter: Waakzaam. |
| **Wat we doen** | Senioren (en hun familie) een jaar lang veilig leren oplichting herkennen, met oefenberichten die lijken op echte phishing en rustige uitleg achteraf. |
| **Belofte** | Leer oplichting herkennen, vóór het echt gebeurt. |
| **Kernwaarden** | Vertrouwen, veiligheid, samen. |
| **Persoonlijkheid** | Een geduldige, betrouwbare kennis die toevallig veel van internetfraude weet. Nooit een strenge leraar, nooit een verkoper die bang maakt. |
| **Markt** | Vlaanderen, start in 2027. |

---

## 2. Logo (V01)

Het logo bestaat uit een **schild** en het **woordmerk** `waakzaam`.

- **Schild:** twee helften met een smalle verticale spleet ertussen. Linkerhelft Waakzaam-blauw, rechterhelft Waakzaam-groen, met een wit vinkje dat over beide helften loopt. De twee helften staan voor "samen": de klant en Waakzaam, of de senior en de familie.
- **Woordmerk:** Plus Jakarta Sans, gewicht 800 (ExtraBold), kleine letters, letterafstand −0,03em, kleur Inkt (`#121A33`) op een lichte achtergrond.
- **Opstelling:** schild links, woordmerk rechts, verticaal gecentreerd. Afstand tussen schild en woord: 6 px bij een schild van 32 px breed (ongeveer 0,19 keer de schildbreedte). Zichtbaar is dat ongeveer 10 px, omdat het schild zelf al wat witruimte aan de zijkant heeft.

### Bronbestand van het schild (SVG)

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 72">
  <path d="M31 6 L8 14 V34 C8 51 18.5 61 31 66 Z" fill="#1B3FA8"/>
  <path d="M33 6 L56 14 V34 C56 51 45.5 61 33 66 Z" fill="#2E9E78"/>
  <path d="M20 37 L29 46 L45 27" fill="none" stroke="#FFFFFF" stroke-width="6"
        stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

Dit is ook `public/favicon.svg` in de repository `waakzaam-website`.

### Toegelaten varianten

| Variant | Gebruik |
|---|---|
| Schild + woord, woord in Inkt | Standaard, op wit of Mist (`#F5F7FB`). |
| Schild + woord, woord in wit | Op een donkere achtergrond (Inkt of Waakzaam-blauw). Het schild blijft in kleur. |
| Alleen het schild | Favicon, app-icoon, profielfoto op sociale media, stempel op een oefenbrief. |
| Volledig wit of volledig Inkt | Alleen waar kleur technisch niet kan (bv. zwart-witprint, gravure). |

### Regels

- **Vrije ruimte:** rond het logo minstens de breedte van één schildhelft vrij laten.
- **Minimale grootte:** woordmerk minstens 20 px hoog op scherm (8 mm in print). Kleiner? Gebruik alleen het schild (minstens 16 px).
- **Niet doen:** de kleuren van de helften omwisselen, de spleet weglaten, het vinkje inkleuren, het woord in hoofdletters zetten, een ander lettertype gebruiken, schaduw of verloop toevoegen, het logo uitrekken of schuin zetten, het logo op een drukke foto plaatsen.

---

## 3. Kleuren

### Merkkleuren

| Naam | Hex | Gebruik |
|---|---|---|
| **Waakzaam-blauw** | `#1B3FA8` | Hoofdkleur. Knoppen, links, accenten in titels, linkerhelft schild. |
| Blauw donker | `#122C78` | Hover- en ingedrukte toestand van knoppen en links. |
| **Waakzaam-groen** | `#2E9E78` | Tweede kleur. Rechterhelft schild, vinkjes, bolletjes, focusrand. **Niet voor tekst op wit** (te weinig contrast). |
| Groen tekst | `#1F7A5C` | Groene tekst op licht: bovenkoppen ("eyebrows"), labels, positieve meldingen. |
| Groen licht | `#7FD6B5` | Accent op donkere achtergrond, badge "Aanbevolen" (met tekst in `#0E4A37`). |

### Neutrale kleuren

| Naam | Hex | Gebruik |
|---|---|---|
| **Inkt** | `#121A33` | Hoofdtekst, titels, woordmerk, donkere vlakken. |
| Leisteen | `#3A4462` | Gewone lopende tekst die iets zachter mag (beschrijvingen). |
| Grijsblauw | `#4A5472` | Kleine bijtekst, bronvermeldingen, hints. Kleinste grijs dat we gebruiken. |
| Rand | `#E3E7F0` | Randen van kaarten en tabellen. |
| Rand invoer | `#B9C1D6` | Randen van invoervelden (moet zichtbaar zijn). |
| Mist | `#F5F7FB` | Paginaachtergrond. |
| Wit | `#FFFFFF` | Kaarten, invoervelden, tekst op blauw. |

### Tintvlakken

| Naam | Hex | Gebruik |
|---|---|---|
| Blauw tint | `#EAF0FD` | Achtergrond van icoontegels. |
| Groen tint | `#E4F4EE` | Achtergrond van groene labels en "goed gezien"-meldingen. |
| Let-op geel | `#FFF6E5` met rand `#F3DDAE`, tekst `#4A3B12` | Waarschuwingen en "Slachtoffer van echte fraude?"-blokken. Spaarzaam gebruiken. |

### Contrast (gecontroleerd volgens WCAG)

| Combinatie | Verhouding | Oordeel |
|---|---|---|
| Inkt op wit | 17,2 : 1 | Uitstekend |
| Leisteen op wit | 9,6 : 1 | Uitstekend |
| Grijsblauw op wit | 7,5 : 1 | Goed (AAA) |
| Wit op Waakzaam-blauw | 9,0 : 1 | Uitstekend |
| Groen tekst op wit | 5,3 : 1 | Goed (AA) |
| Waakzaam-groen op wit | 3,3 : 1 | **Alleen voor iconen en vlakken, niet voor tekst** |

Regel: tekst haalt altijd minstens 4,5 : 1, liefst 7 : 1. Ons publiek ziet vaak minder scherp.

Rood gebruiken we bewust niet als merkkleur. Rood en alarmkleuren horen bij oplichters die paniek zaaien; Waakzaam blijft kalm.

---

## 4. Lettertypen

| Rol | Lettertype | Gewichten |
|---|---|---|
| Titels, woordmerk, cijfers in de kijker, knoppen in kaarten | **Plus Jakarta Sans** | 600, 700, 800 |
| Lopende tekst, formulieren, navigatie | **Inter** | 400, 500, 600, 700 |
| Reserve (als de lettertypen niet laden) | `system-ui, sans-serif` | |

- Beide lettertypen zijn gratis (SIL Open Font License) en staan **zelf gehost** in `public/fonts/` van de website. Nooit via Google Fonts of een ander CDN laden.
- In Word, Google Docs of Canva: installeer Plus Jakarta Sans en Inter. Lukt dat niet, gebruik dan Arial voor lopende tekst en nooit een sierletter.

### Groottes op de website

| Element | Grootte | Overig |
|---|---|---|
| Lopende tekst | **18 px** | Regelhoogte 1,6 |
| Kleinste tekst (bronnen, hints) | 14 tot 16 px | Nooit kleiner dan 14 px |
| H1 startpagina | 36 tot 52 px (`clamp(36px, 4.4vw, 52px)`) | Gewicht 800, letterafstand −0,035em, regelhoogte 1,05 |
| H1 andere pagina's | 32 tot 44 px (`clamp(32px, 3.8vw, 44px)`) | Idem |
| H2 | 27 tot 34 px (`clamp(27px, 2.8vw, 34px)`) | Gewicht 800, letterafstand −0,025em |
| Prijzen | 38 px (gsm 34 px) | Plus Jakarta 800 |
| H3 / kaarttitel | 20 tot 24 px | Gewicht 800 |
| Bovenkop (eyebrow) | 14 px | Gewicht 700, HOOFDLETTERS, letterafstand 0,08em, Groen tekst |
| Knoppen | 17 px (menuknop en menu 16 px) | Gewicht 600 |

Schermbreedtes: vanaf 1024 px breed (laptop) de volle opmaak; onder 1024 px (tablet) worden 4 kolommen 2; onder 860 px wordt alles één kolom; onder 640 px (gsm) is H1 34 px, H2 27 px en zijn secties 48 × 18 px opgevuld en lopen knoppen over de volle breedte. Lopende tekst blijft overal 18 px.

In print (brieven, folders): lopende tekst minstens **12 pt**, titels 18 pt of meer.

---

## 5. Vormen, iconen en beeld

- **Afgeronde hoeken:** kaarten 24 px, kleinere kaarten en FAQ-blokken 18 px, knoppen en invoervelden 12 tot 14 px, labels en badges volledig rond (pil).
- **Kaarten:** wit, dunne rand `#E3E7F0`, geen of heel zachte schaduw.
- **Knoppen:** hoofdknop Waakzaam-blauw met witte tekst; tweede knop wit met rand `#DCE1EC` en tekst in Inkt. Hoofdknop: padding 13 × 22 px; tweede knop: 11 × 20 px, rand 1,5 px; menuknop 10 × 18 px. Alle knoppen minstens 48 px hoog en hebben een duidelijke tekst ("Zet me op de wachtlijst", niet "Verzenden").
- **Focus:** altijd een zichtbare rand van 3 px in Waakzaam-groen.
- **Iconen:** lijniconen, lijndikte ongeveer 1,9 op 24 px, afgeronde uiteinden, in Waakzaam-blauw of -groen, vaak op een tegel in Blauw tint.
- **Vinkjes in lijsten:** groen bolletje met wit vinkje.
- **Beeld:** echte, herkenbare situaties (een gsm, een brief, een keukentafel) en echte oudere mensen die zelfzeker overkomen. Geen hackers met kap, geen hangsloten met binaire code, geen angstige gezichten, geen stockfoto's van "hulpeloze" senioren.
- **Ruimte:** veel witruimte, één boodschap per blok.

---

## 6. Communicatiestijl

### Wie we zijn als we praten

Waakzaam praat zoals een geduldige, goed geïnformeerde buur of kleinkind die graag helpt: **rustig, warm, duidelijk en respectvol**. We nemen mensen serieus. We maken niemand bang en we laten niemand zich dom voelen.

### Vier principes

1. **Rustig, nooit bang maken.** Oplichters werken met paniek en haast; wij doen het omgekeerde. Geen uitroeptekens in reeks, geen "DRINGEND", geen rampscenario's. Cijfers over fraude mogen, maar altijd met bron en zonder dramatiek.
2. **Nooit beschuldigen.** Wie op een oefening klikt, heeft niets fout gedaan: daarvoor oefenen we. We schrijven "Dit was een oefening. Hier kon je het aan herkennen", nooit "Je bent erin getrapt".
3. **Eenvoudige taal.** Taalniveau B1. Korte zinnen (gemiddeld 15 woorden, maximum ongeveer 20). Eén idee per zin. Actieve zinnen. Moeilijke woorden vermijden of meteen uitleggen.
4. **Eerlijk en concreet.** We zeggen precies wat we doen, wat het kost, wat we met gegevens doen en hoe je stopt. Geen kleine lettertjes, geen vage beloftes ("100% veilig" zeggen we nooit).

### Aanspreekvorm en taal

- We spreken mensen aan met **je** (en jij/jouw waar nadruk nodig is). Dat is warm maar niet familiaal. Uitzondering: in de nagemaakte phishingberichten van de oefeningen zelf gebruiken we wat echte oplichters gebruiken (vaak "u").
- **Vlaams Nederlands**, maar standaardtaal: "gsm", "aan huis", "brief in de bus", "e-mailadres". Geen dialect, geen tussentaal ("ge", "da's"), geen typisch Nederlandse woorden zoals "mobieltje" of "pinnen".
- Over familie: "je vader of moeder", "je ouders". Niet "de oudere", "de senior" of "de doelgroep" in klantteksten.
- Over onszelf: "we" en "Waakzaam". Niet "het platform" of "de dienst".

### Woordenlijst

| Gebruik | Vermijd |
|---|---|
| oefening, oefenbericht | test, aanval, simulatie, gesimuleerde aanval |
| oplichting, oplichter, valse berichten | cyberaanval, threat, social engineering |
| phishing (één keer uitleggen: "valse berichten die je geld of gegevens willen ontfutselen") | spoofing, smishing, vishing zonder uitleg |
| herkennen, letten op, twijfelen mag | falen, slagen, score, zakken |
| goed gezien | proficiat, je hebt gewonnen |
| leertraject | programma, opleiding, cursus |
| rapport | dashboard, statistieken |
| link, webadres | URL, hyperlink |
| toestemming | opt-in, consent |
| gsm | smartphone (mag als het echt over de smartphone gaat), mobieltje |

### Zo herken je een echt bericht van Waakzaam

Omdat we leren om valse berichten te herkennen, moeten onze **echte** berichten het goede voorbeeld geven. Elke echte communicatie van Waakzaam:

- vraagt **nooit** naar een wachtwoord, pincode, bankkaartcode of itsme-bevestiging;
- vraagt **nooit** om via een link of QR-code te betalen;
- zet **nooit** tijdsdruk ("binnen 24 uur", "laatste kans");
- komt van een vast, herkenbaar afzenderadres of nummer, ondertekend met een naam;
- verwijst bij twijfel altijd naar een manier om ons zelf te contacteren via een nummer of adres dat de klant al kent.

Deze regels staan ook op de website, zodat klanten ze kennen. Breek ze nooit, ook niet voor marketing.

### Per kanaal

| Kanaal | Afspraken |
|---|---|
| **Website** | Korte alinea's (2 tot 4 zinnen), tussenkoppen die de vraag beantwoorden, één duidelijke knop per blok. Bronnen bij elk cijfer. |
| **E-mail** | Onderwerpregel zegt waar het over gaat, zonder clickbait. Begin met "Dag [voornaam],", eindig met "Vriendelijke groet," en een echte naam. Eén hoofdboodschap per mail. Geen tracking-pixels. |
| **Sms** | Kort en zonder link, tenzij de klant die verwacht. Altijd "Waakzaam" als afzendernaam. |
| **Brief** | Logo bovenaan, lopende tekst minstens 12 pt, contactgegevens onderaan. Bij oefenbrieven: de uitleg achteraf (via QR naar de eigen uitlegpagina) volgt deze huisstijl; de oefenbrief zelf niet. |
| **Telefoon / huisbezoek** | Stel je voor met naam, zeg dat je van Waakzaam bent, praat traag en duidelijk, vraag nooit naar codes. Laat de klant gerust terugbellen naar het gekende nummer. |
| **Uitleg na een oefening** | Begin positief ("Goed gezien!" of "Dit was een oefening van Waakzaam."), noem 2 tot 3 concrete kenmerken (bv. vreemd webadres, haast, klein bedrag), sluit af met één tip. Maximum ongeveer 80 woorden. |
| **Rapport aan familie** | Alleen wat de deelnemer zelf toestond. Spreek over vooruitgang, niet over fouten. |

### Voorbeelden

| In plaats van | Schrijf |
|---|---|
| "Je bent in onze phishingtest getrapt!" | "Dit was een oefening van Waakzaam. Geen zorgen, er is niets gebeurd. Hier kon je het aan herkennen:" |
| "Cybercriminelen liggen overal op de loer. Bescherm je NU!" | "Valse berichten worden steeds echter. Met wat oefening herken je ze sneller." |
| "Klik hier om je gegevens te verifiëren." | "Je gegevens aanpassen kan altijd in de Waakzaam-app, onder Mijn gegevens." |
| "Onze innovatieve oplossing traint je awareness." | "We sturen je af en toe een oefenbericht en leggen daarna uit waar je op kan letten." |

### Opmaakdetails in tekst

- Bedragen: "€1,99", "€1.500 per jaar". Datums: "21 december 2026". Uren: "10.42 uur" of "10:42".
- Geen lange gedachtestreepjes in klantteksten; gebruik een punt of een dubbelpunt.
- Hoofdletters alleen aan het begin van een zin en bij namen. Nooit hele woorden in hoofdletters in lopende tekst.
- Placeholders zoals `[PRIJS START]`, `[NAAM]` en `[E-MAILADRES]` vult alleen Dries in.

---

## 7. Visuele bestanden

Alle bestanden staan in de projectmap `huisstijl/` en in de repository onder `docs/huisstijl/` (zonder PNG-bestanden; die staan alleen in de projectmap).

| Bestand | Waarvoor |
|---|---|
| `logo/waakzaam-logo.svg` (+ `.png`) | Standaardlogo op wit of mist. Woordmerk omgezet naar lijnen, dus werkt zonder lettertype. |
| `logo/waakzaam-logo-op-donker.svg` | Logo op inkt of blauw. |
| `logo/waakzaam-logo-wit.svg`, `logo/waakzaam-logo-inkt.svg` | Eén kleur, alleen als kleur niet kan. |
| `logo/waakzaam-schild.svg` (+ `.png`, 1024 px) | Favicon, app-icoon, profielfoto, stempel. |
| `tokens.css` | Alle kleuren, lettertypen, hoeken en schaduwen als CSS-variabelen (`--wz-...`). Voor website en app. |
| `tokens.json` | Dezelfde waarden voor de app of een ontwerpprogramma. |
| `componenten.css` | De blokken van de website als klassen (`.wz-knop`, `.wz-kaart`, `.wz-label`, `.wz-letop`, ...). Gebruikt `tokens.css`. |
| `voorbeelden.html` / `voorbeelden.png` | Visueel overzicht: logo, kleurstalen, letters en alle blokken. Om te bekijken of door te sturen naar een drukker of ontwerper. |

Voor brochures: gebruik de SVG-logo's (scherp op elke grootte) en de hexcodes uit hoofdstuk 3. Voor drukwerk vraagt de drukker soms CMYK-waarden; laat die door de drukker omzetten vanuit de hexcodes en vraag een proefdruk.

**Werkafspraak voor Claude:** lees voor kleuren en blokken `tokens.css` en `componenten.css` (klein). Open `voorbeelden.html` niet als tekst: de lettertypen zitten erin en maken het bestand groot. Bekijk hem als beeld (`voorbeelden.png`) als dat echt nodig is.

## 8. Snelle controlelijst

Voor je iets publiceert of verstuurt:

- [ ] Logo V01, juiste kleuren, genoeg vrije ruimte.
- [ ] Alleen kleuren uit dit document; tekst haalt minstens 4,5 : 1 contrast.
- [ ] Plus Jakarta Sans voor titels, Inter voor tekst, minstens 18 px (12 pt in print).
- [ ] Je-vorm, korte zinnen, geen vakjargon.
- [ ] Niemand wordt bang gemaakt of beschuldigd.
- [ ] Geen vraag naar codes, geen betaallink, geen tijdsdruk.
- [ ] Elk cijfer heeft een bron.
