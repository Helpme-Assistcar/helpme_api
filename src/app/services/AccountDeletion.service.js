const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");

const AppError = require("../errors/AppError");
const {
  Users,
  ClientProfile,
  ProviderProfile,
  ProviderAddress,
  ProviderDocument,
  FavoriteProvider,
  DeviceToken,
  Notification,
  RefreshToken,
  RequestMessage,
  ServiceRequest,
  Review,
} = require("../models");

// Exclusão de conta (exigida pela Google Play e pela LGPD).
//
// Os dados pessoais são apagados ou anonimizados. Ficam só os registros que
// precisamos guardar (histórico de chamados sem identificação e controle de
// pagamentos/indicações), já sem ligação com uma pessoa.
class AccountDeletionService {
  async deleteByUserId(userId) {
    const sequelize = Users.sequelize;
    const transaction = await sequelize.transaction();

    try {
      const user = await Users.findByPk(userId, { transaction });
      if (!user) throw new AppError(404, "Usuário não encontrado.");

      const provider = await ProviderProfile.findOne({
        where: { user_id: userId },
        attributes: ["id"],
        transaction,
      });
      const providerId = provider?.id;

      // Sessões e dispositivos: derruba qualquer login ativo.
      await RefreshToken.destroy({ where: { user_id: userId }, transaction });
      await DeviceToken.destroy({
        where: {
          [Op.or]: [
            { user_id: userId },
            ...(providerId ? [{ provider_id: providerId }] : []),
          ],
        },
        transaction,
      });
      await Notification.destroy({ where: { user_id: userId }, transaction });
      await RequestMessage.destroy({
        where: { sender_user_id: userId },
        transaction,
      });
      await FavoriteProvider.destroy({
        where: {
          [Op.or]: [
            { client_id: userId },
            ...(providerId ? [{ provider_id: providerId }] : []),
          ],
        },
        transaction,
      });

      // Dados do profissional: endereço, documentos, localização e plano.
      if (providerId) {
        await ProviderAddress.destroy({
          where: { provider_id: providerId },
          transaction,
        });
        await ProviderDocument.destroy({
          where: { provider_id: providerId },
          transaction,
        });
        await provider.update(
          {
            status: "OFFLINE",
            plan_active: false,
            latitude: null,
            longitude: null,
            location: null,
            bio: null,
          },
          { transaction },
        );
      }

      // Local do atendimento e comentários deixam de ter dados pessoais.
      await ServiceRequest.update(
        { address_snapshot: null, latitude: null, longitude: null },
        { where: { client_id: userId }, transaction },
      );
      await Review.update(
        { comment: null },
        {
          where: {
            [Op.or]: [
              { client_id: userId },
              ...(providerId ? [{ provider_id: providerId }] : []),
            ],
          },
          transaction,
        },
      );

      // Perfil de cliente: o código de indicação deixa de funcionar.
      await ClientProfile.update(
        { affiliate_code: null },
        { where: { user_id: userId }, transaction },
      );

      // Identidade: o e-mail anonimizado libera o endereço original para um
      // novo cadastro e impede qualquer login (senha aleatória).
      await user.update(
        {
          name: "Usuário removido",
          email: `removido+${user.id}@helpme.invalid`,
          phone: null,
          photo: null,
          password_hash: bcrypt.hashSync(crypto.randomBytes(32).toString("hex"), 8),
          email_verified: false,
          phone_verified: false,
          deleted_at: new Date(),
        },
        { transaction },
      );

      await transaction.commit();
      return { message: "Conta excluída." };
    } catch (error) {
      await transaction.rollback();
      console.error("Erro ao excluir conta:", error);
      throw new AppError(
        error.statusCode || 500,
        error.statusCode ? error.message : "Erro ao excluir a conta.",
      );
    }
  }

  // Usado pelo comando de exclusão a pedido (e-mail de suporte).
  async deleteByEmail(email) {
    const user = await Users.findOne({
      where: { email: String(email).trim().toLowerCase() },
      attributes: ["id"],
    });
    if (!user) throw new AppError(404, "Nenhuma conta com este e-mail.");
    return this.deleteByUserId(user.id);
  }
}

module.exports = new AccountDeletionService();
