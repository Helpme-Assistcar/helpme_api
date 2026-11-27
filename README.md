# helpme_api

API do Helpme Assistcar (Node.js, Express 5, Sequelize, PostgreSQL + PostGIS, socket.io).

## Banco de desenvolvimento (separado da produção)

Produção usa `DATABASE_URL` (Render). Qualquer outro ambiente usa
`DEV_DATABASE_URL`, um banco **separado**. As duas variáveis nunca se misturam.

O app precisa de **PostgreSQL com PostGIS** (localização dos profissionais), então
o banco de dev também deve ser Postgres.

### 1. Crie o banco de dev (escolha uma opção)

- **Neon (grátis, não expira)**: crie um projeto em neon.tech e copie a connection
  string. Use `DEV_DATABASE_SSL=true`.
- **Postgres local**: instale o PostgreSQL e o PostGIS (pelo Stack Builder do
  instalador), crie o banco `helpme_dev`. Use `DEV_DATABASE_SSL=false`.

No banco criado, habilite o PostGIS uma vez:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

### 2. Configure o `.env`

Use o `.env.example` como base:

```
DEV_DATABASE_URL=postgresql://usuario:senha@host:5432/helpme_dev
DEV_DATABASE_SSL=true
```

No `.env` local, **não** deixe `NODE_ENV=production` ativo (comente a linha).
Só o servidor de produção usa essa variável.

### 3. Crie as tabelas e os dados de teste

```bash
npm run migrate
npm run seed
```

### 4. Rode a API

```bash
npm start
```

## Proteções

`npm start`, `npm run seed` e `npm run restart` passam por `src/scripts/guardDatabase.js`:

- `restart` (desfaz todas as migrations) e `seed` **nunca rodam** com `NODE_ENV=production`;
- exigem `DEV_DATABASE_URL`;
- recusam se `DEV_DATABASE_URL` apontar para o mesmo servidor do `DATABASE_URL`.

Em produção o `npm start` só imprime um aviso com o host do banco e segue.

## Produção (Render)

- Comando de início: `npm run start:prod`.
- Variáveis: `NODE_ENV=production`, `DATABASE_URL`, SMTP, RevenueCat,
  `ENABLE_REFERRAL_JOB=true` e `CORS_ORIGINS` (se houver site web).
- Para aplicar migrations em produção: `npm run migrate` com `NODE_ENV=production`.
