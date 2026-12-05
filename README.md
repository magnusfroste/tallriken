# Tallriken

Mat, hälsa och kökshygien för åk 7–9 (hem- och konsumentkunskap), byggd för åk 8:s prov om **hälsa och
levnadsvanor**. Ren HTML, CSS och JavaScript utan byggsteg, byggd på Skolappars startmall "stationer"
(`core.js` är motorn; `data.js` fakta, `models.js` modellerna att utforska och `app.js` en uppgiftsmotor med
nivåer, ledtrådar i steg och repetition).

## Upplägg
Varje station börjar med en **modell att utforska** och en fråga där eleven gissar först. Sedan kommer sex
uppgifter som klättrar från **Nivå 1 (åk 7)** via Nivå 2 (åk 8) och Nivå 3 (åk 9) till **Kluring**. Rätt på
första försöket ger en nivå upp, två missar visar lösningen och ger en nivå ned. Ledtrådar finns i tre steg,
en omgång utan ledtrådar ger en extra stjärna, missade uppgifter kommer tillbaka som repetition, och fyra rätt
i rad gör stationen "klar". Efter varje svar visas *varför*, och fel svar får en förklaring av just det
misstaget. Uppgifterna slumpas, så en omgång blir aldrig den andra lik. Varje station slutar med
"Det här kan du nu".

## Stationer
1. **Tallriksmodellen** – lägg upp mat på en tallrik som sorterar den i sina tre delar och visar vad som
   saknas; byt mellan "Rör dig lite", "Rör dig regelbundet" och "Tränar mycket". Vilken del maten hör till, vad
   som saknas, Livsmedelsverkets kostråd (april 2025) och en lunch att bygga själv – som Kluring en vegetarisk
   lunch en träningsdag.
2. **Sex näringsämnen** – en tavla där näringsämnen och livsmedel lyser upp varandra. Vad kolhydrater,
   protein, fett, vitaminer, mineralämnen och vatten gör, vilka som ger energi och var de finns.
3. **Kolhydrater och blodsocker** – välj frukost och se blodsockerkurvan fram till lunch, jämför två kurvor.
   Socker, stärkelse och fibrer, mest fibrer, vilken kurva hör till vilken frukost, glykogen och GI.
4. **Måltidsordning** – en dag med måltider att slå på och dra längs tidslinjen, med uppehållen och en linje
   för "energi att gå på". Längsta uppehållet, vad som händer utan frukost, när mellanmålet passar och en dag att
   planera själv (Kluring: inget uppehåll över 3,5 h och middag senast kl. 19).
5. **Vitaminer, mineraler och vatten** – D-vitamin, C-vitamin, vitamin B12, folat, järn, kalcium, jod och
   vatten: vad de gör, vilken mat de finns i och par att para ihop.
6. **Hygien och matsvinn** – en termometer och en klocka styr en skål med bakterier (frys, kyl, farozonen,
   varmhållning). Hur länge kylvaror får stå framme, rå kyckling och skärbrädan, avsvalning, bäst före och
   sista förbrukningsdag, och matsvinn.
7. **Provträning** – åtta blandade uppgifter från alla stationer, från Nivå 2.

Appen pratar aldrig om kroppsvikt eller kalorier och ger inga medicinska råd. Modellernas kurvor, energilinje
och bakterier är förenklade bilder, inga mätvärden.

## Lgr22 (hem- och konsumentkunskap 7–9)
- **HKK.7-9.3.1** Sammansättning av varierade och balanserade måltider och anpassning till individuella behov.
- **HKK.7-9.1.8** Hygien och livsmedelssäkerhet i samband med hantering, tillagning och förvaring av livsmedel.
- **HKK.7-9.3.4** Resurshushållning. Ställningstaganden vid val och användning av livsmedel och andra varor. Hur
  produktion, transport och återvinning av livsmedel och andra varor påverkar människors hälsa, ekonomi och miljö.

Samma id:n står i `curriculum.json` och i appens vy "För dig som är vuxen".

## Källor
Faktan följer Livsmedelsverket (livsmedelsverket.se): Tallriksmodellen, Kostråd för vuxna (uppdaterade april
2025), Barn och ungdomar 2–17 år, sidorna om näringsämnen, Hygien när du lagar mat, Avsvalning av mat,
Förvaring av kylvaror, Fakta om matsvinn och Vanliga frågor om datummärkning. Farozonens gränser 8 och 60 °C är
de som Livsmedelsverkets Kontrollwiki använder för kylförvaring och varmhållning.

## Integritet
Inget konto, ingen reklam. Stjärnor, nivåer och ljudval sparas bara i `localStorage` (nycklar som börjar med
`tallriken:`). Den enda externa filen är Skolappars `kotten.js` (anonyma räkningar av omgångar). Ingen talsyntes;
ljuden görs i webbläsaren.
