# GLOBAL MARKET RWANDA

Urubuga ruhuza abahinzi, abacuruzi n'inganda.

## Ibyo rukora
- Umuntu yiyandikisha nka umuhinzi, umucuruzi cyangwa uruganda.
- Umuhinzi ashyiraho umusaruro we.
- Umucuruzi cyangwa uruganda rubona umusaruro kandi rugashyiraho itumiza.
- Umuhinzi asaba imbuto.
- Dashboard ibara abanyamuryango, abahinzi, abacuruzi, inganda, umusaruro, ibyatumijwe n'ubusabe bw'imbuto.
- Email y'ubuyobozi imenyeshwa iyo umuntu mushya yiyandikishije (SMTP imaze gushyirwamo).

## Gukoresha kuri mudasobwa
1. Shyiramo Node.js 18 cyangwa iyisumbuyeho.
2. Fungura terminal muri iyi folder.
3. Koresha `npm install`.
4. Kora kopi ya `.env.example` uyite `.env`.
5. Shyiramo amakuru ya SMTP muri `.env`. Kuri Gmail koresha App Password; ntukoreshe ijambo ry'ibanga risanzwe rya Gmail.
6. Koresha `npm start`.
7. Fungura `http://localhost:3000`.

## Icyitonderwa cy'ingenzi
Iyi ni MVP/prototype ikora ifite database ya SQLite. Email ntizoherezwa kugeza SMTP ishyizwemo. Konti y'ubuyobozi ikoresha email iri muri `ADMIN_EMAIL`; kuri iyi verisiyo dashboard y'imibare igaragarira konti ifite iyo email. Mbere yo kuyishyira ku mugaragaro, hakenewe HTTPS, session/token authentication ikomeye, password hashing ikomeye (bcrypt/argon2), kurinda spam/abantu biyitirira abandi, password reset, backups, privacy policy, n'ibizamini by'umutekano. Ntukoreshe amakuru nyayo y'abakoresha kuri prototype itarashyirwa mu mutekano.
