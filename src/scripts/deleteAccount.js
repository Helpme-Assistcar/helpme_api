// Exclusão de conta a pedido (e-mail de suporte), usando a mesma rotina do app.
//
//   npm run account:delete -- --email=pessoa@exemplo.com            (simula)
//   npm run account:delete -- --email=pessoa@exemplo.com --confirm  (apaga)
require("dotenv").config();

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, "").split("=");
    return [key, value ?? true];
  }),
);

(async () => {
  if (!args.email || args.email === true) {
    console.error("Informe o e-mail: --email=pessoa@exemplo.com");
    process.exit(1);
  }

  const { Users } = require("../app/models");
  require("../database/index");
  const AccountDeletionService = require("../app/services/AccountDeletion.service");

  const email = String(args.email).trim().toLowerCase();
  const user = await Users.findOne({
    where: { email },
    attributes: ["id", "name", "email"],
  });

  if (!user) {
    console.error(`Nenhuma conta com o e-mail ${email}.`);
    process.exit(1);
  }

  console.log(`Conta encontrada: ${user.name} (${user.email})`);

  if (!args.confirm) {
    console.log("SIMULAÇÃO: nada foi apagado. Rode de novo com --confirm.");
    process.exit(0);
  }

  await AccountDeletionService.deleteByUserId(user.id);
  console.log("Conta excluída e dados pessoais anonimizados.");
  process.exit(0);
})().catch((error) => {
  console.error("Erro:", error.message);
  process.exit(1);
});
