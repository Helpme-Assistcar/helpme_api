const { OAuth2Client } = require("google-auth-library");
const AppError = require("../errors/AppError");

// IDs de cliente OAuth aceitos como "audience" do idToken. O app Android
// pede o token com o webClientId, por isso ele é o padrão. Os IDs de
// cliente não são segredo (já vão dentro do app). O primeiro é o do projeto
// da empresa; o segundo é o antigo, aceito enquanto houver builds com ele.
const DEFAULT_CLIENT_IDS = [
  "350493772420-hb52a4pchhnlnv3fbb2c6qb8uogqbpb2.apps.googleusercontent.com",
  "159736125918-odhf7lhm0350rjqsqk3el4v8icif5j8b.apps.googleusercontent.com",
];

const clientIds = (process.env.GOOGLE_CLIENT_IDS || "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

const audience = clientIds.length ? clientIds : DEFAULT_CLIENT_IDS;
const client = new OAuth2Client();

class GoogleAuthService {
  // Confere com o Google que o idToken é legítimo, foi emitido para o nosso
  // app e não expirou. Só então o e-mail dele é confiável.
  async verifyIdToken(idToken) {
    if (typeof idToken !== "string" || !idToken) {
      throw new AppError(400, "Token do Google é obrigatório");
    }

    let payload;
    try {
      const ticket = await client.verifyIdToken({ idToken, audience });
      payload = ticket.getPayload();
    } catch (error) {
      console.warn("idToken do Google rejeitado:", error.message);
      throw new AppError(401, "Login com Google inválido. Tente novamente.");
    }

    if (!payload?.email || !payload.email_verified) {
      throw new AppError(401, "E-mail do Google não verificado.");
    }

    return { email: payload.email.toLowerCase(), name: payload.name };
  }
}

module.exports = new GoogleAuthService();
