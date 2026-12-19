# GLOBAL MARKET RWANDA — Gushyira kuri free hosting

## Icy'ingenzi
Iyi project ifite frontend na Node.js backend ikoresha SQLite. Free static hosting (Netlify Pages/GitHub Pages) yakira frontend gusa; ntishobora gukoresha `server.js`. SQLite kuri hosting nyinshi z'ubuntu ishobora gusibwa iyo server yongeye gutangira. Ntitugomba gushyira urubuga rw'abakoresha nyabo kuri hosting idafite database ibika amakuru burundu.

## Uburyo bw'ubuntu busabwa
- Frontend: Netlify cyangwa Cloudflare Pages.
- Backend: Render free web service (sleep/slow start bishobora kubaho).
- Database: Supabase PostgreSQL free plan; backend igomba guhindurwa ikava kuri SQLite ikajya kuri PostgreSQL.
- Email: SMTP/Gmail App Password cyangwa email provider; ntushyire password muri code rusange.

## Intambwe
1. Fungura konti kuri GitHub, Supabase, na Render/Netlify.
2. Ohereza project kuri GitHub repository private.
3. Kora Supabase project, tegura tables, ubike database connection string muri Render environment variables.
4. Hindura backend ikoreshe PostgreSQL, password hashing ikomeye (bcrypt/argon2), session/token auth, rate limiting, validation na admin authorization.
5. Deploy backend kuri Render; shyiraho `ADMIN_EMAIL=ndahemukairadukunda219@gmail.com` na SMTP variables muri Environment.
6. Deploy frontend kuri Netlify/Cloudflare Pages; hindura API base URL ijye kuri backend URL.
7. Gerageza signup, email notification, role permissions, product listing, orders, seed requests, admin dashboard na mobile layout.
8. Gura domain nyuma niba ubishaka; free hosting izaguha subdomain ya provider.

## Ibyangombwa by'umutekano
- Ntukoreshe admin email yonyine nk'uburyo bwo kwemeza admin. Hagomba kubaho admin account igenzurwa neza.
- Ntukabike passwords muri SHA-256 gusa; koresha bcrypt cyangwa Argon2.
- Ongeramo HTTPS, password reset, privacy notice/consent, backups, anti-spam/rate limiting.
- Email y'ubuyobozi ntizoherezwa kugeza SMTP yemejwe kandi igeragejwe.
