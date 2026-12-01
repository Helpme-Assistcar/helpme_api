const { rateLimit } = require("express-rate-limit");

const message = (text) => ({ message: text });

// Limite geral por IP, para todas as rotas. Folgado o bastante para o uso
// normal do app (o profissional online manda localização a cada 5 min).
const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: message("Muitas requisições. Aguarde um instante e tente novamente."),
  // O RevenueCat pode mandar vários eventos seguidos de um mesmo IP.
  skip: (req) => req.path.startsWith("/webhooks"),
});

// Login, cadastro e refresh: limite bem mais baixo contra tentativa de senha
// em massa e criação de contas em lote.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: message(
    "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  ),
});

// Login por senha: conta só as tentativas que falham (resposta 4xx/5xx), então
// quem acerta a senha não é afetado. Após 10 erros seguidos, espera a janela.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: message(
    "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.",
  ),
});

module.exports = { globalLimiter, authLimiter, loginLimiter };
