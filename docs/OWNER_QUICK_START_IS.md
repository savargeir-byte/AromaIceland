# Aroma Iceland – fljótleg byrjun fyrir eiganda

Þessar leiðbeiningar sýna hvernig þú breytir vefnum sjálf/ur: vörum, myndum,
forsíðu, valmynd og textum. Þú þarft enga tækniþekkingu.

- Hvert verk er í stuttum, númeruðum skrefum.
- Sömu leiðbeiningar, styttri, eru í **Hjálp** efst í vefstjórninni.
- Ítarlegri handbók á ensku: [CMS_OWNER_MANUAL.md](CMS_OWNER_MANUAL.md).

> **Myndirnar hér að neðan** voru teknar áður en efnið var flutt inn, svo listarnir
> eru tómir. Sprettiglugginn „You got a free upgrade!“ efst til hægri er auglýsing
> frá Sanity. Smelltu á **Got it** til að loka honum.

---

## Orðalisti: ensku hnapparnir

Valmyndir og reitir vefstjórnarinnar eru á íslensku. Nokkrir hnappar koma þó frá
Sanity og eru alltaf á ensku:

| Á skjánum | Þýðir |
| --- | --- |
| **Publish** | Birta. Breytingin fer á vefinn. |
| **Draft** / **Published** | Drög (óbirt) / Birt útgáfa |
| **Discard changes** | Henda óbirtum breytingum |
| **History** (klukkutákn) | Fyrri útgáfur skjalsins |
| **Restore** | Endurheimta fyrri útgáfu |
| **Add item** | Bæta við atriði í lista |
| **Generate** | Búa til vefslóð út frá heiti |
| **Upload** / **Select** | Sækja mynd úr tölvunni / Velja mynd sem er þegar í Myndasafninu |
| **Replace** / **Crop** | Skipta um mynd / Skera mynd og velja brennipunkt |
| **Drafts** (efst til hægri) | Sýnir drögin þín. Láttu það vera eins og það er. |

---

## 1. Innskráning

1. Opnaðu vefinn og bættu **/studio** aftan við slóðina, t.d. `https://<lénið þitt>/studio`.
2. Skráðu þig inn með aðganginum sem þér var boðið með (Google, GitHub eða netfang).
3. Þú lendir alltaf á **Yfirliti**.

> Skráðu þig alltaf inn á **aðalslóð vefsins** (lénið, eða `aroma-iceland.vercel.app`
> fram að opnun), ekki á prufuslóð sem forritari sendir þér. Samþykki sem gert er
> á prufuslóð gildir ekki á vefnum (sjá kafla 4).

Valmyndin efst: **Yfirlit · Vörur · Efni · Myndasafn · Þýðingar · SEO · Forskoðun · Hjálp**.

## 2. Yfirlit

![Yfirlit í vefstjórninni](../reports/screenshots/v2-after/studio/studio-dashboard-desktop.jpg)

1. **Flýtileiðir** opna algengustu verkin beint: Ný vara, Breyta efni, Hlaða upp
   myndum, Breyta forsíðu, Flokkar, Valmynd, Forskoða vefinn, Þýðingar og
   Tengiliðaupplýsingar.
2. Spjöldin sýna stöðuna: **Vörur á vefnum**, **Bíða yfirferðar**, **Drög**,
   **Í geymslu**, **Vantar myndir**, **Vantar þýðingar** o.fl.
   - Talan við „Bíða yfirferðar“ er áætlun. Vefþjónninn hefur síðasta orðið um
     hvaða vörur birtast.
3. **Þarfnast athygli** sýnir það sem þarf að laga. Smelltu á línu til að opna skjalið.
4. **Opna vefinn** (efst til hægri) opnar vefinn sjálfan í nýjum flipa.

## 3. Vörur

![Vörulistinn](../reports/screenshots/v2-after/studio/studio-catalog-desktop.jpg)

### Finna og breyta vöru

1. Smelltu á **Vörur** efst.
2. Skrifaðu hluta af heiti í leitina, eða veldu flokk í **Allir flokkar**.
3. Þrengdu listann ef þú vilt: veldu stöðu (t.d. **Bíða yfirferðar**) eða hakaðu
   við **Vantar þýðingu** / **Vantar mynd**. **Hreinsa síur** sýnir allt aftur.
4. **Tafla** / **Myndir** skiptir á milli lista og myndayfirlits.
5. Smelltu á **Breyta**. Varan opnast með flipunum **Almennt, Myndir, Flokkar,
   Verð og framboð, Þýðingar, SEO** og **Yfirferð og birting**.
6. Breyttu því sem þarf. Breytingin vistast sjálfkrafa sem **drög**.
7. Smelltu á **Publish** neðst til hægri.

### Ný vara

1. Smelltu á **Ný vara** (á Yfirliti eða í Vörum).
2. **Almennt:** skrifaðu **Heiti vöru** og **Stutta lýsingu** á íslensku. Enska
   er æskileg.
3. Opnaðu **Ítarlegt** og smelltu á **Generate** við **Vefslóð**.
   - Ekki breyta vefslóðinni eftir að varan er komin á vefinn. Gamlir tenglar
     myndu þá hætta að virka.
4. **Myndir:** bættu við að minnsta kosti einni mynd. Fyrsta myndin er aðalmyndin.
   Hver mynd þarf **Lýsingu myndar (fyrir skjálesara)**.
5. **Flokkar:** veldu að minnsta kosti einn flokk.
6. **Verð og framboð:** settu **Verð (kr.)** í heilum krónum með VSK, t.d. `4990`.
   **Tilboðsverð** er valfrjálst og verður að vera lægra en verðið.
   Veldu **Framboð**: Til á lager, Fá eintök eftir, Uppselt eða Forpöntun.
7. Smelltu á **Publish**.

Ný vara **birtist ekki strax**. Hún bíður samþykkis stjórnanda (kafli 4).

### Afrita vöru

1. Opnaðu vöruna og veldu örina við **Publish** → **Afrita (án samþykkis)**.
2. Afritið er drög án vefslóðar og án samþykkis. Breyttu heitinu, smelltu á
   **Generate** við Vefslóð, birtu og láttu samþykkja.

### Taka vöru af vefnum (geymsla)

1. Í **Vörum**: smelltu á geymslutáknið við vöruna (**Setja í geymslu**) og staðfestu.
2. Varan hverfur af vefnum. **Engu er eytt.**
3. Til að fá hana aftur: veldu stöðuna **Í geymslu**, finndu vöruna og smelltu á
   **Taka úr geymslu**. Hún birtist aftur ef samþykki hennar er enn í gildi.

Ef vara á að sjást en ekki seljast, veldu frekar **Framboð → Uppselt**.

## 4. Samþykki (aðeins stjórnandi)

Vörur og lagalegar síður (skilmálar, persónuvernd, vafrakökur) birtast aðeins
eftir að **stjórnandi** samþykkir þær. Vefþjónninn staðfestir sjálfur að þú sért
stjórnandi og skráir hver samþykkti og hvenær.

### Samþykkja eina vöru

1. Opnaðu vöruna og farðu yfir texta, verð og myndir á báðum tungumálum.
2. Smelltu á **Publish** ef þú breyttir einhverju. Samþykki gildir alltaf um
   **birtu** útgáfuna. Hnappurinn er óvirkur á meðan óbirt drög eru til.
3. Smelltu á örina við **Publish** → **Samþykkja (staðfest á vefþjóni)**.
4. Skilaboðin „Samþykkt. Vefurinn uppfærist innan skamms.“ staðfesta að þetta tókst.

### Samþykkja margar vörur í einu

1. Í **Vörum**: veldu stöðuna **Bíða yfirferðar**.
2. Hakaðu við vörurnar, eða smelltu á **Velja allar gjaldgengar á síðunni**.
   - Aðeins birtar vörur án óbirtra breytinga eru gjaldgengar. Vörur í geymslu
     og hafnaðar vörur eru það ekki.
3. Smelltu á **Samþykkja valdar (n)** og svo á **Samþykkja n** í glugganum.
4. Glugginn sýnir hverja vöru með grænu (tókst) eða rauðu (mistókst). Smelltu á **Loka**.

### Hafna vöru

1. Opnaðu vöruna → flipinn **Yfirferð og birting**.
2. Veldu **Hafnað** í **Staða samþykkis** og skrifaðu ástæðuna í
   **Athugasemd við yfirferð**.
3. Smelltu á **Publish**.

### Mikilvægt

- **Ef samþykktri vöru er breytt** (texta, verði, myndum, flokkum eða SEO) og
  breytingin birt, **hverfur varan af vefnum** þar til hún er samþykkt aftur
  (**Endursamþykkja**). Þetta er öryggisatriði, ekki villa.
  - Breyting á framboði eða merkjunum „Valin vara“ og „Ný vara“ krefst ekki nýs samþykkis.
- **Afturkalla samþykki** (í sömu valmynd) tekur vöruna strax af vefnum.
- Samþykktu alltaf á **aðalslóð vefsins**. Samþykki sem gert er á prufuslóð eða á
  tölvu forritara gildir ekki á vefnum og varan hverfur.
- Aðrir notendur (ritstjórar) sjá ekki samþykkishnappana. Þeir geta undirbúið
  vörur, en aðeins stjórnandi birtir þær.
- Samþykki ræður aðeins **hvað vefurinn sýnir**. Það gerir birta vöru ekki
  leynilega (sjá kafla 11: birt efni er opinbert).

## 5. Myndir (Myndasafn)

![Myndasafnið](../reports/screenshots/v2-after/studio/studio-media-desktop.jpg)

### Hlaða upp

1. Smelltu á **Myndasafn** efst.
2. Dragðu myndirnar inn í gluggann, eða smelltu á **Hlaða upp myndum**. Margar í einu er í lagi.
3. Sama mynd vistast aðeins einu sinni, þótt henni sé hlaðið upp tvisvar.

### Skrá upplýsingar um mynd

1. Smelltu á myndina.
2. Fylltu út **Titil** og **Höfund / uppruna og réttindi**, og smelltu á **Vista upplýsingar**.
3. **Hvar er myndin notuð?** sýnir öll skjöl sem nota hana.

> **Athugaðu:** „Lýsing myndar (alt-texti)“ í Myndasafninu er aðeins minnismiði í
> safninu. Vefurinn notar reitinn **Lýsing myndar (fyrir skjálesara)** sem fylgir
> myndinni í hverri vöru, flokki eða síðu, á íslensku og ensku. Fylltu hann út þar.

### Skipta um mynd, skera og raða

1. Opnaðu vöruna (eða síðuna), smelltu á myndina og veldu **Replace** til að skipta um hana.
   Dragðu nýja mynd úr tölvunni inn í myndareitinn, smelltu á **Upload**, eða smelltu á
   **Select** til að velja mynd úr Myndasafninu.
2. Veldu **Crop** til að skera myndina. Dragðu hringinn að mikilvægasta hluta
   myndarinnar. Vefurinn heldur þeim hluta sýnilegum í símum og á vöruspjöldum.
3. Dragðu myndirnar til í reitnum **Myndir** til að breyta röðinni. Fyrsta myndin
   er aðalmyndin.
4. Smelltu á **Publish**. Samþykkt vara þarf þá nýtt samþykki.

### Eyða mynd

- Aðeins er hægt að eyða mynd sem er **ekki í notkun**. Myndir í notkun eru merktar
  „Í notkun – ekki hægt að eyða“.
- **Eyðing er varanleg.** Taktu frekar myndina úr skjalinu ef þú ert í vafa.

## 6. Forsíðan

![Forsíðuritillinn](../reports/screenshots/v2-after/studio/studio-homepage-editor-desktop.jpg)

1. Smelltu á **Efni → Forsíða** (eða **Breyta forsíðu** á Yfirliti).
2. Flipinn **Aðalmynd** stýrir efsta hluta forsíðunnar:
   - **Senur:** ein til fjórar senur sem skiptast mjúklega. Hver sena hefur
     Smáfyrirsögn, Fyrirsögn, Lýsingu, hnappa, bakgrunnsmynd fyrir tölvu og síma og
     **Fljótandi myndlög**.
   - Dragðu senurnar til að breyta röðinni. Fyrsta senan er sýnd fyrst.
   - **Hreyfing:** slökktu á **Hreyfing virk** til að sýna aðeins fyrstu senuna, kyrra.
3. Flipinn **Hlutar forsíðu** stýrir öllu fyrir neðan:
   - Dragðu hluta upp eða niður til að breyta röðinni.
   - Slökktu á **Sýnilegt á forsíðu** til að fela hluta án þess að eyða honum.
   - **Add item** bætir nýjum hluta við. Veldu **Tegund hluta**.
   - Undir **Útlit** velurðu uppsetningu úr fyrirfram skilgreindum valkostum.
4. Skoðaðu niðurstöðuna í **Forskoðun** (kafli 10).
5. Smelltu á **Publish**.

### Myndreitir á forsíðunni

Myndirnar í reitunum og efst á forsíðunni eru frumsamin myndverk, gerð fyrir
Aroma Iceland (sjá [IMAGE_INVENTORY.md](IMAGE_INVENTORY.md)). Þú mátt skipta um
hverja þeirra sem er.

Hver reitur hefur titil, texta, tengil og stærð. Auk þess: mynd (og, ef þú vilt,
sérstaka mynd fyrir síma og forgrunnsmynd), hversu dökk skyggingin yfir myndinni
er, hvar textinn situr, lögun reitsins og rofa sem sýnir eða felur reitinn.
Textinn er alltaf venjulegur texti á vefnum, aldrei hluti af myndinni.

**Skipta um mynd í reit**

1. **Efni → Forsíða** → flipinn **Hlutar forsíðu** → opnaðu hlutann með **Myndreitum**.
2. Smelltu á reitinn og svo á myndina hans.
3. Veldu **Replace**. Dragðu svo mynd úr tölvunni inn í myndareitinn, smelltu á
   **Upload**, eða smelltu á **Select** til að velja mynd úr Myndasafninu.
4. Smelltu á **Crop** ef þú vilt skera myndina, og dragðu hringinn að mikilvægasta
   hluta hennar.
5. Fylltu út **Lýsingu myndar (fyrir skjálesara)** á íslensku og ensku.
6. Smelltu á **Publish**.

**Fela reit**

1. Opnaðu reitinn og slökktu á rofanum sem sýnir reitinn.
2. Smelltu á **Publish**. Engu er eytt: kveiktu aftur á rofanum til að fá reitinn til baka.

**Breyta röð reita**

1. Dragðu reitinn upp eða niður í listanum **Myndreitir**. Röðin í listanum er röðin á forsíðunni.
2. Smelltu á **Publish**.

Breytingin sést á vefnum eftir **Publish**: innan nokkurra sekúndna þegar sjálfvirka
uppfærslan (webhook) hefur verið sett upp (kafli 16).

## 7. Flokkar, valmynd, síðufótur og tilkynningar

Allt er undir **Efni**.

1. **Flokkar:** bættu við eða breyttu flokki (Heiti, Lýsing, Mynd). Lægri **Röð** birtist fyrst.
2. **Valmynd:** dragðu atriðin til að breyta röðinni efst á vefnum.
   Tenglar á vörur sem eru ekki samþykktar birtast ekki.
3. **Síðufótur:** tenglar og texti neðst á öllum síðum.
4. **Tilkynningar:** stutt skilaboð, t.d. opnunartími um hátíðir. Notaðu
   **Sýna frá** / **Sýna til** til að tímasetja þau.
5. Smelltu á **Publish** í hverju skjali.

## 8. Þýðingar

![Þýðingar](../reports/screenshots/v2-after/studio/studio-translations-desktop.jpg)

1. Allir textareitir eru með **íslensku** og **ensku** hlið við hlið. Íslenska er nauðsynleg.
2. Gula merkið **Vantar enska þýðingu** sýnir hvar ensku vantar. Þar til hún kemur
   birtist íslenski textinn á enska vefnum.
3. Smelltu á **Þýðingar** efst til að sjá lista yfir allt sem vantar.
4. Smelltu á **Opna og þýða**, skrifaðu enska textann og smelltu á **Publish**.

Samþykkt vara þarf nýtt samþykki eftir að þýðingu er bætt við.

## 9. SEO (leitarvélar)

![SEO](../reports/screenshots/v2-after/studio/studio-seo-desktop.jpg)

1. Smelltu á **SEO** efst. Listinn sýnir hvar titil eða lýsingu fyrir leitarvélar vantar.
2. Smelltu á **Opna** og veldu flipann **SEO** í skjalinu.
3. **Titill í leitarvél** er mest um 60 stafir og **Lýsing í leitarvél** mest um
   155 stafir. Tómur titill notar heiti síðunnar og tóm lýsing notar stuttu lýsinguna.
4. Smelltu á **Publish**.

## 10. Forskoðun

1. Smelltu á **Forskoðun** efst. Vefurinn opnast með óbirtu drögunum þínum.
2. Skiptu á milli tölvu- og símaútlits efst í forskoðuninni.
3. Smelltu á texta í forskoðuninni til að opna hann í ritlinum við hliðina.
4. Gestir sjá **aldrei** drög. Forskoðunin sést aðeins hjá þeim sem eru innskráðir.

Í forskoðun sjást líka vörur sem bíða samþykkis. Á vefnum sjálfum sjást þær ekki.

Forskoðun þarf gildan forskoðunarlykil. Ef hún sýnir villu þarf nýjan lykil (kafli 16).

## 11. Drög og birting

1. Allt sem þú skrifar vistast sjálfkrafa sem **drög** (merkið **Draft**).
2. Ekkert breytist á vefnum fyrr en þú smellir á **Publish**.
3. Þegar sjálfvirka uppfærslan (webhook, kafli 16) hefur verið sett upp uppfærist
   vefurinn innan nokkurra sekúndna. Endurhlaðið síðuna til að sjá breytinguna.
   Þangað til sést breytingin ekki fyrr en við næstu útgáfu vefsins hjá forritara.
4. Rauð skilaboð þýða að eitthvað nauðsynlegt vanti, t.d. íslenskan texta eða
   lýsingu myndar. Lagaðu það og smelltu aftur á **Publish**.
5. **Birt efni er opinbert.** Allt sem þú birtir er hægt að lesa í gegnum
   Sanity, líka það sem vefurinn felur (t.d. vara sem bíður samþykkis). Drög eru
   lokuð. Settu því aldrei trúnaðarupplýsingar í neitt skjal.

## 12. Mistök? Svona lagarðu þau

1. **Óbirtar breytingar:** örin við **Publish** → **Discard changes**.
2. **Eldri útgáfa:** smelltu á klukkutáknið (**History**) efst í skjalinu, veldu
   útgáfu, smelltu á **Restore** og svo á **Publish**. Samþykkt vara þarf þá
   endursamþykki, nema hún sé nákvæmlega eins og samþykkta útgáfan.
3. **Vara sem á ekki að sjást:** settu hana í geymslu (kafli 3). Engu er eytt.
4. **Eitthvað lítur rangt út á vefnum:** bíddu í nokkrar sekúndur og endurhlaðið.
   Ef það lagast ekki, hafðu samband við forritara.

## 13. Tengiliðaupplýsingar

1. **Efni → Tengiliðaupplýsingar:** netfang, sími, heimilisfang, opnunartími,
   kennitala og samfélagsmiðlar.
2. Ekkert af þessu birtist á vefnum fyrr en þú kveikir á **Staðfest af eiganda**.
   Kveiktu aðeins á því eftir að þú hefur farið yfir hvert atriði.
3. Smelltu á **Publish**.

## 14. Hver á hvað og hvað kostar það?

- **Þú átt og greiðir beint** fyrir aðgangana: GitHub (kóðinn), Vercel Pro
  (hýsing), Sanity (efni og myndir) og lénið.
- **Engin mánaðargjöld fara til forritara.**
- **Kostnaður:** hér eru engin verð gefin upp, því verðskrár breytast. Skoðaðu
  núgildandi verð á <https://vercel.com/pricing> og <https://www.sanity.io/pricing>,
  og endurnýjunargjald lénsins hjá skráningaraðila.
  - Í Vercel skaltu stilla mánaðarlegt hámark með tölvupóstviðvörun (**Spend Management**).
  - Sanity er áfram í **ókeypis áskriftinni (Free)**, samkvæmt ákvörðun þinni
    8. desember 2026. Engin greidd áskrift er nauðsynleg.
- Breytingar á léni, hýsingu eða greiðsluleiðum eru alltaf þín ákvörðun.
- **Öryggisafrit:** Sanity Free geymir útgáfusögu hvers skjals en tekur engin
  önnur sjálfvirk afrit. Taktu afrit af efninu mánaðarlega og alltaf fyrir stórar
  breytingar. Sjá [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md).

## 15. Gott að vita

- **Bjóddu fólki inn** á sanity.io/manage → **Members**. Ekki deila þínum
  aðgangi. Gefðu öðrum hlutverkið **Editor**. Aðeins **Administrator** getur samþykkt.
- **Kveiktu á tveggja þrepa auðkenningu** á öllum aðgöngum.
- **Forsíða, Valmynd, Síðufótur, Stillingar, Afhending og Tengiliðaupplýsingar**
  eru aðeins til einu sinni. Ekki er hægt að eyða þeim eða afrita þau.
- **Vefurinn tekur ekki við pöntunum eða greiðslum.** „Innkaupapokinn“ er aðeins
  minnislisti í vafra gestsins.

## 16. Einu sinni: stillingar sem aðeins stjórnandi getur gert

Þetta gerirðu einu sinni á <https://www.sanity.io/manage> → **AromaIceland**,
helst með forritara. Nákvæm gildi eru í [SANITY_GUIDE.md](SANITY_GUIDE.md).

1. **Lykill fyrir forskoðun.** Lykillinn sem er í Vercel virkar (staðfest 8.12.2026),
   svo það þarf **ekki** nýjan. Búðu aðeins til nýjan ef hann hættir að virka.
   Vefurinn sjálfur þarf engan lykil.
   - **API → Tokens → Add API token**. Nafn: `Vefur forskoðun`. Heimild: **Viewer**.
   - Afritaðu lykilinn strax (hann sést aðeins einu sinni) og láttu forritarann
     setja hann í `.env.local` og í Vercel (Production og Preview). Sendu hann
     aldrei í tölvupósti eða spjalli.
2. **CORS (svo vefstjórnin opnist á vefslóðinni).** **API → CORS origins → Add
   CORS origin**: `https://aroma-iceland.vercel.app`, hakaðu við **Allow
   credentials**. Bættu raunverulega léninu við á sama hátt við opnun. Aldrei `*`.
3. **Sjálfvirk uppfærsla (webhook).** **API → Webhooks → Create webhook**:

   | Reitur | Gildi |
   | --- | --- |
   | Name | `Vercel revalidate` |
   | URL | `https://aroma-iceland.vercel.app/api/revalidate` (raunverulega lénið við opnun) |
   | Dataset | `production` |
   | Trigger on | Create, Update, Delete |
   | Filter | `!(_id in path("drafts.**"))` |
   | Projection | `{_type, _id}` |
   | HTTP method | POST |
   | API version | `v2025-02-19` |
   | Drafts | slökkt |
   | Secret | gildið á `SANITY_REVALIDATE_SECRET` í Vercel (forritarinn setur það inn) |

   Smelltu á **Save**. Eftir það sést hver breyting á vefnum innan nokkurra
   sekúndna frá **Publish**.

Gagnasafnið `production` er áfram **opið** (ákvörðun 8. desember 2026). Það á
ekki að gera það lokað (private) og ekki að búa til annað gagnasafn.
