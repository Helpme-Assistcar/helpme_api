// Roda antes de comandos que apagam ou recriam dados (npm run restart, seed) e
// também ao subir a API em desenvolvimento. Nunca imprime senha: só o host.
require("dotenv").config();

const hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return "(URL inválida)";
  }
};

const fail = (message) => {
  console.error(`\n⛔ ${message}\n`);
  process.exit(1);
};

// --server: usado no "npm start". Em produção (Render) não bloqueia, só avisa
// qual banco está em uso; os comandos destrutivos seguem bloqueados.
const serverMode = process.argv.includes("--server");

const isProduction = process.env.NODE_ENV === "production";
const devUrl = process.env.DEV_DATABASE_URL;
const prodUrl = process.env.DATABASE_URL;

if (isProduction && serverMode) {
  console.warn(
    `⚠️  MODO PRODUÇÃO — banco: ${hostOf(process.env.DATABASE_URL)}
` +
      "   Se isto é a sua máquina, comente NODE_ENV=production no .env.",
  );
  process.exit(0);
}

if (isProduction) {
  fail(
    "NODE_ENV=production: este comando apaga/recria dados e não roda em produção.\n" +
      "Se o seu .env local tem NODE_ENV=production, comente essa linha.",
  );
}

if (!devUrl) {
  fail(
    "DEV_DATABASE_URL não está definida no .env.\n" +
      "Crie um banco Postgres de desenvolvimento (veja o README) e preencha essa variável.",
  );
}

if (prodUrl && hostOf(devUrl) === hostOf(prodUrl)) {
  fail(
    "DEV_DATABASE_URL aponta para o mesmo servidor do DATABASE_URL (produção).\n" +
      "Use um banco separado para desenvolvimento.",
  );
}

console.log(`✅ Banco de desenvolvimento: ${hostOf(devUrl)}`);
