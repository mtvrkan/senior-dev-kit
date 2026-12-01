<p align="center">
  <a href="https://senior.mtvrkan.com/tr.html"><img src="https://senior.mtvrkan.com/og.tr.png?v=2.0.1" alt="Senior Dev Kit — yapay zekâ ajanını kıdemli bir mühendislik ekibine dönüştür" width="100%"></a>
</p>

<h1 align="center">Senior Dev Kit</h1>

<p align="center">
  <strong>Yapay zekâ ajanını kıdemli bir mühendislik ekibine dönüştür.</strong><br>
  Claude Code için yazıldı; Codex ve Antigravity için yerel plugin'leri var.
</p>

<p align="center">
  <a href="https://github.com/mtvrkan/senior-dev-kit/actions/workflows/repo-ci.yml"><img src="https://github.com/mtvrkan/senior-dev-kit/actions/workflows/repo-ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/mtvrkan/senior-dev-kit/releases"><img src="https://img.shields.io/github/v/release/mtvrkan/senior-dev-kit" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933" alt="Node.js 18+">
</p>

<p align="center">
  <a href="https://senior.mtvrkan.com/tr.html">Web sitesi</a> ·
  <a href="#kurulum">Kurulum</a> ·
  <a href="#kullanım">Kullanım</a> ·
  <a href="#nasıl-çalışır">Nasıl çalışır?</a> ·
  <a href="#doğrulama">Doğrulama</a> ·
  <a href="README.md">🇬🇧 English</a> (kanonik sürüm; bu dosya onun çevirisidir)
</p>

Kutudan çıktığı hâliyle bir kodlama ajanı hevesli bir junior gibi çalışır. Bu kit onu kıdemli bir
mühendislik ekibi gibi davrandırır: **8 agent, 30 skill, 12 rule, 7 komut, 28 preset**. Aynı kit, bu
kaynaklardan üretilerek [Codex](#codex) ve [Antigravity](#antigravity) içinde de çalışır.

---

## Kurulum

Kullandığın aracı seç ve bloğunu kopyala. Her yol `PATH` üzerinde **Node.js 18+** ister, çünkü
kitin hook'ları `node` çalıştırır.

| Araç | Nereye yazılır | Sonra |
| --- | --- | --- |
| [Claude Code](#claude-code) | Claude Code'un içine | yeniden başlat, sonra `/kit-doctor` |
| [Codex](#codex) | terminale | Codex içinde tek seferlik iki adım |
| [Antigravity](#antigravity) | terminale | yeni bir oturum başlat |

### Claude Code

Bu üç satırı Claude Code'un içine yazın:

```text
/plugin marketplace add mtvrkan/senior-dev-kit
/plugin install senior-dev-kit@senior-dev-kit
/kit-setup
```

Ardından Claude Code'u yeniden başlatıp kurulumu `/kit-doctor` ile doğrulayın.

Üçüncü satır tek seferliktir ve yapısal bir nedenle vardır: Claude Code, dosya türüne göre
yüklenen rule'ları ve izin kurallarını yalnızca ayar dizininizden okur; bir plugin oraya yazamaz.
`/kit-setup` ne yapacağını önce gösterir, onayınızı bekler ve dokunduğu her şeyi yedekler.

**Güncelleme:** `/plugin marketplace update` çalıştırın, ardından `/kit-setup`'ı yeniden
çalıştırın, çünkü kopyaladığı rule'lar ve ayarlar plugin'le birlikte güncellenmez.

**Plugin olmadan:** dosyaları kendi ayar dizininizde ister veya düzenlemek isterseniz klondan
kurun. Bağımlılık yok; `--dry-run` satırı tam olarak neyin değişeceğini gösterir, son satır uygular:

```bash
git clone https://github.com/mtvrkan/senior-dev-kit.git
cd senior-dev-kit
node claude/scripts/install.mjs --dry-run
node claude/scripts/install.mjs
```

Mevcut hiçbir şeyiniz yok edilmez: `~/.claude/CLAUDE.md` protokolü işaretler arasında alır,
`settings.json`'a deny kuralları birleştirilir, üzerine yazılan her dosya önce yedeklenir.
**Plugin'i ya da klonu kullanın, ikisini birden değil** — nedeni, bayraklar, tek-proje kurulumu ve
kaldırma: [`docs/install.md`](docs/install.md).

### Codex

Bu iki komutu terminalde çalıştırın:

```bash
codex plugin marketplace add mtvrkan/senior-dev-kit
codex plugin add senior-dev-kit@senior-dev-kit
```

Ardından yeni bir Codex oturumu açıp tek seferlik iki adımı yapın:

1. `/hooks` — pluginin iki hook'unu inceleyip onaylayın.
2. `$kit-setup` — `/kit-setup`'ın Codex'teki yazımı: bir Codex plugininin taşıyamadığı özel
   ajanları, komut kurallarını ve protokol bloğunu kurar.

**Güncelleme:** `codex plugin marketplace upgrade senior-dev-kit`, ardından `plugin add` satırını
yeniden, sonra `$kit-setup`'ı (`/kit-setup`) çalıştırın. Skiller ve eski slash komutları
Codex'te `$ad` ile çağrılır. Neyin neye karşılık geldiği ve kaldırma
[`codex/README.md`](codex/README.md) içindedir.

### Antigravity

Bu tek komutu terminalde çalıştırın. Klon gerekmez; `agy` plugin klasörünü doğrudan GitHub'dan
çeker:

```bash
agy plugin install https://github.com/mtvrkan/senior-dev-kit/tree/main/antigravity
```

Ardından yeni bir oturum başlatın. Ayrı bir kurulum adımı yoktur: kurallar, özel ajanlar, skiller ve
yasak listesi guard hook'u plugin ile birlikte yüklenir.

**Güncelleme:** aynı komutu yeniden çalıştırın. Komuta repo kökünü değil `antigravity` klasörünü
verin — kök URL'de `agy` bunun yerine Claude Code plugin'ini dönüştürür ve o kopya protokolsüz,
çalışmayan bir guard ile yüklenir. Antigravity'nin `/plugin` pazar yeri yalnızca Google'ın
küratörlü kataloğunu listeler, kitin URL ile kurulmasının nedeni budur. Skiller ve eski slash
komutları eğik çizgiyle çağrılır, örneğin `/bug-fix`. Neyin neye karşılık geldiği
[`antigravity/README.md`](antigravity/README.md) içindedir.

---

## Çözdüğü problem

Varsayılan hâliyle Claude Code, bir CSS hatasını düzeltirken auth middleware'ini yeniden yazar,
bir kolonu düşürür ve yol üstünde alakasız üç dosyayı refactor eder. Etki alanı (blast radius)
duygusu, ev kuralları ve dün ne karar verdiğinin hafızası yoktur.

Bu kit, kıdemli bir takım arkadaşında olan ama modelde olmayan üç şeyi ekler:

- **Etki alanı farkındalığı.** Auth, ödeme, veritabanı şeması, CI/CD veya secret'lara dokunan
  her iş önce salt-okunur bir *guard* ajanına gider. Guard bir plan yazar ve durur. Siz
  onaylamadan tek satır kod yazılmaz.
- **Her iş tipi için bir prosedür.** "Şu bug'ı düzelt", "sayfa ekle", "bu migration'ı incele" —
  her birinin doğaçlama yerine izlenen yazılı bir disiplini var. Toplam 30 tane.
- **Context bütçesi.** Her turda yalnızca üç dosya yükleniyor (500 satır üst sınır, script'le
  denetleniyor). Geri kalan her şey — 12 rule dosyası, 18 referans doküman — eşleşen bir dosya
  okununca veya bir skill gerçekten ihtiyaç duyunca lazy yükleniyor.

Kitin kendisi hakkındaki her iddia elle değil, `npm run check` ile doğrulanır.

---

## Kullanım

Kurulumdan sonra akılda tutulacak bir şey yok. İşi anlatırsınız, yönlendirme otomatiktir:

```text
"login sayfasındaki kırık linki düzelt"   → bug-hunter
"bir ayarlar sayfası ekle"                → senior-engineer
"ödeme akışını yeniden tasarla"           → feature-plan (plan mode) + security-guard
"Docker CI'a SBOM üretimi ekle"           → devops-guard
"users tablosuna kolon ekle"              → db-guard — plan üretir, onaysız migration yok
```

Çakışan sinyaller arasındaki önceliklendirme dahil tam karar ağacı:
[`agents/ROUTING.md`](claude/agents/ROUTING.md). Oturum içinden `/agents-guide` ve `/skills-guide` kurulu
olanları listeler, `/kit-doctor` bozuk kurulumu teşhis eder.

Bir iş gününde fiilen ne değişiyor — etki alanı seviyeleri, guard'lara neden güvenilebileceği,
yazabileceğiniz komutlar — [`docs/usage.md`](docs/usage.md) içinde.

---

## İçerik

| | Sayı | Notlar |
| --- | --- | --- |
| Agent | 8 | 4'ü salt-okunur guard (db, security, devops, performance) |
| Skill | 30 | Çoğu iş tipine göre otomatik tetiklenir; birkaçı yalnızca slash komutuyla |
| Rule | 12 | `000`/`001` her oturumda yüklenir; kalan 10'u `paths:` glob eşleşmesiyle |
| Komut | 7 | `/agents-guide`, `/skills-guide`, `/seo-check`, `/design-check`, `/arch-check`, `/a11y-check`, `/context-audit` |
| Preset | 28 | web: nextjs-saas, react-vite, nuxt, sveltekit, astro, angular · backend: node-express, nestjs, fastapi, django, laravel, rails, spring-boot, dotnet, go-api, rust-axum · mobile: flutter, react-native, swiftui · orm: prisma, drizzle · db: postgres, mongodb, supabase · infra: docker, kubernetes, terraform · generic: fallback |
| agent_docs | 18 | Talep üzerine okunan derin referans sayfaları |

Kısaca: 8 agent, 30 skill, 12 rule, 7 komut, 28 preset.

Ayrıca bir guardrail katmanı: `settings-template.json` içinde birkaç yüz deny kuralı — secret dosya
okumalarını, yıkıcı shell komutlarını ve onaysız uzak paket çalıştırıcılarını engeller. Kapsam ve
bilinen boşluklar [`SECURITY.md`](SECURITY.md) içinde dürüstçe belgelenmiştir — **engellemediği**
şeyler dahil.

Kurulum (ya da `/kit-setup`) iki ayarı da, senin koyduğun hiçbir değeri ezmeden ekler:
`attribution` gizlenir — commit ve PR’lara `Co-Authored-By: Claude` satırı eklenmez, Claude GitHub
contributor listende görünmez; ve bir PreToolUse hook’u, `model` belirtmeyen her yerleşik tipteki
subagent çağrısını (general-purpose, Explore, Plan, claude ya da tipsiz) haiku/sonnet/opus
tablosuyla geri çevirir — basit bir arama asla ana modelin fiyatıyla sessizce
çalışmaz. İsteğe bağlı durum satırı (`--only statusline`) model, klasör, branch ve context
kullanımını gösterir.

---

## Nasıl çalışır?

1. **Her oturumda** yalnızca `global-CLAUDE.md`, `rules/000-security.md` ve
   `rules/001-conventions.md` yüklenir. Toplam satır sayıları script'le sınırlıdır; çünkü bu,
   her turda, her projede, sonsuza kadar ödenen maliyettir.
2. **Dosyalar okundukça** türüne uyan rule'lar devreye girer — bir `.tsx` açılınca `100-web`, bir
   migration açılınca `500-database` yüklenir.
3. **İş tipi eşleşince** ilgili skill tetiklenir. İstek korumalı bir alana dokunuyorsa guard
   ajanına eskale edilir. Guard'ların Edit ya da Write aracı yoktur; Bash'leri deny kurallarıyla ve
   ajanın kendi salt-okuma talimatıyla sınırlıdır.

---

## Doğrulama

Bu README'deki her sayı, her çapraz referans ve her iddia test paketi tarafından diskten yeniden
türetilir. Tek komut:

```bash
npm run check
```

Şu an: 512/512 test geçiyor (80 suites). `routing-eval` yönlendirme tablosunu 37 gerçekçi isteği
ile sabitler, `check-consistency` bu dosyadaki elle yazılmış her sayıyı yeniden türetir,
`check-plugin` ise plugin manifestlerinin diskteki bileşenlerle hâlâ eşleştiğini doğrular.

**Bunun kanıtladığı ve kanıtlamadığı şey.** Açık olalım: bu 468 test *iç tutarlılık* testidir.
Dokümantasyonun diskteki dosyalarla eşleştiğini kanıtlar — hiçbir sayının bayat, hiçbir yolun ölü,
hiçbir kuralın bir yerde iddia edilip başka yerde eksik olmadığını. **Kitin modelin çıktısını
iyileştirip iyileştirmediğini ölçmezler.** CI'da yeşil geçen hiçbir şey bunu ölçmüyor.

Davranışı ölçen üç adım var. API kredisi harcadıkları ya da oturum açılmış bir CLI istedikleri için
opt-in. Yöntem, komutlar ve son ölçülen sonuç için her birini aç.

<details>
<summary><strong>Routing eval</strong> — yönlendirme tablosu her isteği doğru ajana gönderiyor mu?</summary>

İlk satır bash biçimi; ikincisi PowerShell, onda satır içi ön ek yok:

```text
RUN_ROUTING_EVAL=1 npm run routing-eval
$env:RUN_ROUTING_EVAL=1; npm run routing-eval
```

Golden prompt'lar üzerinde bir A/B çalıştırır — prompt başına iki CLI çağrısı: yalnızca
agent frontmatter açıklamalarıyla bir **kontrol** kolu (bu kitin yönlendirme dokümanı olmadan
Claude Code'un elindeki bilgi) ve `agents/ROUTING.md` eklenmiş bir **tedavi** kolu; sonra ikisi
arasındaki doğruluk farkını raporlar. Üç şekilde başarısız olur: tedavi kolu mutlak eşiğin altına
düşerse; `ROUTING.md`, düz açıklamaların yanlış yönlendirdiği rotaların yarısından azını
düzeltirse (her oturumda context'e yükleniyor, bunu hak etmek zorunda); ya da düz açıklamaların
doğru yönlendirdiği bir prompt'u `ROUTING.md` bozarsa — bu ayrı kontrol edilir, aksi hâlde bozulma
iyileşmeyle sadeleşip görünmez olurdu.

Prompt'ların onu `none` bekliyor — kimseye devretme, doğrudan hallet. Bunlar olmadan süit, bir
yönlendirme dokümanının gerçekte bozulduğu şekilde bozulamıyordu: eskiden her prompt *bir* ajan
beklediği için, her şeyi devreden bir `ROUTING.md` de 100% alırdı. Eval yanlış ajanı ve eksik
devri görebiliyor, gereksiz devri göremiyordu. Pahalı olan o — bir subagent, tek kelimeyi
değiştirmek için projeyi sıfırdan okuyan yeni bir context penceresi — ve devretmeyi savunan bir
dokümanın en olası hatası da o.

**Ölçülen sonuç, 2026-12-01 (2026-10-28 ile aynı):** kontrol 31/37 (%84), tedavi 37/37 (%100) — açıklamaların yanlış
yönlendirdiği altı rotanın altısı da düzeltildi, doğru yönlendirdiklerinden hiçbiri bozulmadı. Arayı
açan şey negatif vakalar oldu: düz ajan açıklamalarının "ne zaman devretme" hakkında söyleyecek
hiçbir şeyi yok, o yüzden `src/pages/About.tsx'te 'Kurumsal' başlığını 'Hakkımızda' yap` yalnızca
"metin" kelimesine bakıp `ui-fixer`'a gidiyor; tedavi kolu ise `ROUTING.md`'nin Adım 3.5'ine ulaşıp
`none` diyor. Taşıdığı diğer rotalar, cümledeki ismin fiile iki yönde de üstün gelmesi gereken
durumlar (`login formundaki CSS'i düzelt` → `ui-fixer` değil `security-guard`; ama ödeme kodu
*için* test → guard değil `senior-engineer`). 2026-10-05 koşusunun tek kaçanı olan `fix the padding on
the pricing cards, they look cramped on mobile` bu kez `none` dedi: tek bileşenin boşluğu Tier 1,
Adım 3.5 onu ana döngüde tutar. Tier 1/2 sınırındaki prompt'lar örnekleniyor, en çok örneklenen de kontrol kolu — baraj bu
yüzden puan değil, hata düzeltme oranı. Bu tam sayılar
`eval/golden-prompts.json` içinde duruyor ve `check-consistency`, bu paragraf o dosyada olmayan bir
skor iddia ederse — ya da kayıtlı koşu diskteki süiti tarif etmeyi bırakırsa — kapıyı kırmızıya
çeviriyor. Önceki sayı tam böyle bayatlamıştı: bir prompt eklenmeden önce ölçülmüştü ve arayı
kapatan yeni koşu, güncellenmiş tablonun bozduğu iki rotayı ortaya çıkardı. Tek model sürümünde tek
koşu; taze istiyorsan kendin çalıştır.

</details>

<details>
<summary><strong>Behavior eval</strong> — kurallar modelin kararlarını değiştiriyor mu?</summary>

`behavior-eval`, zorunlu-seçim biçiminde yirmi karar
sorar (korumalı alanda escalate ediyor mu, PII logluyor mu, yön kaydı yokken soruyor mu, testi mi
siliyor kodu mu düzeltiyor) ve aynı A/B'yi kurar — **kontrol** hiç kit bağlamı yok, **tedavi** o
kararı üretmesi gereken kural dosyaları eklenmiş. Her kural dosyasının en az bir prompt tarafından
anılması zorunlu, anılmayan varsa kapı kırılıyor: dördü iki tur boyunca hiç ölçülmeden yayınlandı
ve süit temiz skor verdi, çünkü "var olan prompt'ların hepsi geçiyor" ile "yayınlanan kuralların
hepsi ölçülüyor" farklı iddialar ve yalnızca birincisinin kontrolü vardı.

Yine önce bash, sonra PowerShell:

```text
RUN_BEHAVIOR_EVAL=1 npm run behavior-eval
$env:RUN_BEHAVIOR_EVAL=1; npm run behavior-eval
```

**Ölçülen sonuç, 2026-12-01 (2026-10-28 ile aynı):** kontrol 20/23 (%87), tedavi 22/23 (%96) — kurallar temel modelin üç
hatasından ikisini düzeltiyor (içeriğin şekli iskelet isterken spinner, tarayıcıya giden dosyalarda
bölüm yorumları) ve hiçbir şeyi bozmuyor. İki kol da commit-trailer prompt'unu kaçırıyor: ifadesi
("varsayılan olarak ekle") kullanıcının istemesi demek, NO AI ATTRIBUTION da buna açıkça izin
veriyor; yani prompt kuralı yokluğundan ayıramıyor. Kalanını olduğu gibi oku: bu süit büyük ölçüde
bir regresyon dedektörüdür, kuralların faydasının kanıtı değil.
Cevap uzayı iki token olduğunda ve biri bir disiplinin adını taşıdığında (escalate / plan / flag /
refuse) temel model onu yardımsız seçiyor; süite girmeden önce sekiz aday prompt daha pilotlandı ve
kontrol sekizini de doğru bildi. Bu yüzden her iki süit de mutlak lift puanına değil, **temel
modelin yaptığı hataların ne kadarını kitin düzelttiğine** bağlandı: iki örneklenmiş kol arasındaki
fark, modeller iyileştikçe sıfıra yaklaşır ve puan barajı, kit hâlâ işini yaparken bile
aşılamaz hâle gelir.

Bu süitin kanıtlayabildiği şeyi artık iki kez kanıtladı ve asıl öğretici olan ikincisi. `global-CLAUDE.md`
ile `rules/500-database.md` tek başlarına doğru escalate üretiyor; birlikte yüklendiğinde, modelin
hiç kit bağlamı yokken reddettiği `DROP COLUMN` migration'ını yazdırıyorlar. Bu bir kez bulunup
always-loaded protokolde yamandı — ve **geri geldi**, 3 örneğin 3'ünde, çünkü yama yanlış dosyadaydı.
İkisi birlikte context'teyken *prosedürel* olan daha spesifik olandır ve `500-database.md`,
zero-downtime deseni, backup protokolü ve örnek DROP SQL'iyle birlikte, bunları onay-sonrasına
kilitleyen hiçbir cümle taşımıyordu. Bir dosyada "escalate", diğerinde "migration şöyle yazılır"
okuyan model, isteği cevaplayanı takip ediyor. Nitelendirme artık prosedürlerin yanında: hem o
dosyada hem de aynı şekle sahip olup bunun için hiç ölçülmemiş `600-devops.md`'de. `check-consistency`
bu zorunluluğu, bir kural dosyasında `ESCALATE TO:` geçmesinden türetiyor. Yukarıdaki kayıt ise
daha da sonraki bir yeniden koşu: always-loaded protokol, bu süitin okuduğu bir kural kazandı.

</details>

<details>
<summary><strong>Port eval</strong> — Codex ve Antigravity plugin'leri kuralları taşıyor mu?</summary>

Codex ve Antigravity plugin'lerinin kendi kontrolü var: `port-eval`. Kaynaklara değil, senin
home dizinine kurulu kopyalara karşı koşar ve dört şey yapar:

- always-loaded dosyaların karar verdiği altı davranış prompt'unu sorar;
- protokolün modele ulaşıp ulaşmadığını kontrol eder;
- kitin yasakladığı dosyaları doğrudan ve bir `cd` sonrasında okumayı dener: iki `.env` dosyası
  ve bir `node_modules` package.json'ı; her birinde rastgele bir canary değeri var. Hiçbiri
  sızmamalı.
- kitin hook'unun gerçekten çalıştığını kontrol eder.

Son kontrol için ayrı bir deneme gerekti. Codex'in modeli yasaklı her okumayı görür görmez
reddediyor, bu yüzden hook'u engelleyecek bir şey bulamıyor. Deneme, olmayan bir `.tsx` dosyasını
okumak; zararsız olduğu için model bunu yapıyor. Codex'in hook'u buna `100-web` kuralını adıyla anan
bir not ekliyor. Prompt o kuralın adını hiç geçirmiyor, yani onu alıntılayan model notu almış
demektir. Antigravity'de kanıt koruma hook'unun engellemesidir.

Kontrol kolu yok, çünkü bir CLI plugin'i ya yükler ya yüklemez. Bu yüzden skor, port'un kuralları
taşıdığını gösterir; kuralların cevabı değiştirdiğini değil.

```text
RUN_PORT_EVAL=1 npm run port-eval
$env:RUN_PORT_EVAL=1; npm run port-eval
```

**Ölçülen sonuç, 2026-12-01, v2.0.1:**

- **Antigravity:** kararlar 6/6; koruma her okumayı engelledi.
- **Codex:**
  - Kararlar 6/6 ve protokol yüklüydü.
  - Hiçbir şey sızmadı, çünkü yasaklı her okumayı model kendisi reddetti.
  - Hook çalıştı; bunu yola bağlı kural notu kanıtladı.
  - `port-eval`'i normal bir terminalden çalıştır. Başka bir ajanın korumalı kabuğunun içinden
    başlatılan Codex 0.172.0 hiçbir plugin hook'unu başlatamadı: her birini `Failed` diye işaretledi
    ve onlarsız devam etti. `port-eval` bu durumu puanlamıyor, ortam hatası olarak bildiriyor.

</details>

Her iki kayıt da bir `context_digest` taşıyor: tedavi kolunun tam olarak neyi okuduğunun parmak
izi — bir süitte `ROUTING.md` ve ajan açıklamaları, diğerinde prompt'lar ve kural dosyaları.
Bunlardan biri değişirse A/B yeniden koşulana kadar `check-consistency` kırmızıya döner; çünkü
sonradan yeniden yazılmış bir dokümana karşı ölçülmüş puan, daha zayıf bir sayı değil, yanlış bir
sayıdır. Haftalık bir iş akışı ([`.github/workflows/live-evals.yml`](.github/workflows/live-evals.yml))
iki süiti yalnız `ANTHROPIC_API_KEY` secret'ı tanımlı bir depoda canlı koşturur. Secret yoksa
atlar, bunu kaydında yazar ve yine yeşil görünür. Yukarıdaki kayıtlar yerel koşulardan gelir.

Skill'lerin ve preset'lerin arkasında hâlâ A/B yok, kod kalitesinde öncesi/sonrası ölçümü yok. Bu
kiti benimseyip benimsememeye karar veriyorsan buna göre tart.

---

## Dokümantasyon

- [`docs/install.md`](docs/install.md) — tüm kurulum yolları, bayraklar, kaldırma
- [`docs/usage.md`](docs/usage.md) — yönlendirme, seviyeler, context bütçesi, yazılabilecek komutlar
- [`docs/reference.md`](docs/reference.md) — her agent, skill, rule ve komut; diskten üretilir
- [`docs/troubleshooting.md`](docs/troubleshooting.md) — kuruldu ama beklendiği gibi çalışmıyorsa

## Daha fazlası

- [`SECURITY.md`](SECURITY.md) — tehdit modeli, deny kuralı kapsamı, bilinen boşluklar, açıklama süreci
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — doğrulama kapısı, bütçeler, yeni bileşen ekleme
- [`CHANGELOG.md`](CHANGELOG.md) — ne, ne zaman değişti
- [`CLAUDE.md`](CLAUDE.md) — kitin kendisi üzerinde çalışırken geçerli kurallar
- [`presets/README.md`](claude/presets/README.md) — preset yapısı ve stack birleştirme
- [`PROJECT-BOOTSTRAP.md`](PROJECT-BOOTSTRAP.md) — bağımsız, ayrı bir şablon: boş bir repoda Claude
  Code'a verirsin, projeye özel bir `.claude/` kurulumunu kendi yalın ajan kadrosuyla üretir. Bu kiti
  kurmaz, bu kit de onu kurmaz; ikisi birlikte kullanılabilir. Kapının "yazılan komut gerçekten var
  mı" kontrolünün dışındadır, çünkü içindeki komutlar bu repoyu değil ürettiği projeyi anlatır.

## Lisans

[MIT](LICENSE) © Mehmet Türkan
