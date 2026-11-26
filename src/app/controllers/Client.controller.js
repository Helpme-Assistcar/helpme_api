const ClientService = require("../services/Client.service");
const Validate = require("../schemas/Common.schemas");

class ClientController {
  async findClient(req, res) {
    try {
      const userId = req.userId;
      const data = await ClientService.findClient(userId);
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async findAllProviders(req, res) {
    const { service_provided } = req.params;
    // O app envia `radius`; `distance` fica por compatibilidade.
    const { lat, lng, distance, radius: radiusParam } = req.query;

    const coords = Validate.coordinates(lat, lng);
    if (coords.error) return res.status(400).json({ message: coords.error });
    const { latitude, longitude } = coords;

    // Raio em metros, entre 100 m e 50 km (padrão 5 km).
    const requested = Validate.toNumber(radiusParam ?? distance);
    const radius = Number.isFinite(requested)
      ? Math.min(Math.max(Math.round(requested), 100), 50000)
      : 5000;

    if (typeof service_provided !== "string" || service_provided.length > 100) {
      return res.status(400).json({ message: "Serviço inválido" });
    }

    try {
      const data = await ClientService.findAllProviders(
        service_provided,
        latitude,
        longitude,
        radius,
      );
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async updateUser(req, res) {
    try {
      const { userId } = req;

      const { photo, name, email, password, phone } = req.body;

      await ClientService.updateUser(
        userId,
        photo,
        name,
        email,
        password,
        phone,
      );

      return res.status(200).json({ message: "Usuário atualizado." });
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async deleteUser(req, res) {
    try {
      const { userId } = req;

      await ClientService.deleteUser(userId);

      return res.status(200).json({ message: "Usuário deletado." });
    } catch (error) {
      console.log("========================================");
      console.log(error);
      console.log("========================================");
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }
}

module.exports = new ClientController();
