const ProviderService = require("../services/Provider.service");
const Validate = require("../schemas/Common.schemas");

class ProviderController {
  async findProvider(req, res) {
    try {
      const userId = req.userId;
      const data = await ProviderService.findProvider(userId);
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async changeStatus(req, res) {
    try {
      const userId = req.userId;
      const { status } = req.body;
      const invalid = Validate.oneOf(status, ["ONLINE", "OFFLINE"], "Status");
      if (invalid) return res.status(400).json({ message: invalid });

      const data = await ProviderService.changeStatus(userId, status);
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async findClientService(req, res) {
    try {
      const { id } = req.params;
      const invalid = Validate.uuid(id, "Chamado");
      if (invalid) return res.status(400).json({ message: invalid });
      const data = await ProviderService.findClientService(id, req.userId);
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async updateLocation(req, res) {
    try {
      const userId = req.userId;
      const coords = Validate.coordinates(
        req.body.latitude,
        req.body.longitude,
      );
      if (coords.error) return res.status(400).json({ message: coords.error });

      const data = await ProviderService.updateLocation(
        userId,
        coords.latitude,
        coords.longitude,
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

      await ProviderService.updateUser(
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

      await ProviderService.deleteUser(userId);

      return res.status(200).json({ message: "Usuário atualizado." });
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async updatePlanInactive(req, res) {
    try {
      const { userId } = req;

      await ProviderService.updatePlanInactive(userId);

      return res.status(200).json({ message: "Usuário atualizado." });
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }

  async updatePlanActive(req, res) {
    try {
      const { userId } = req;

      await ProviderService.updatePlanActive(userId);

      return res.status(200).json({ message: "Plano reativado." });
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ message: error.message });
    }
  }
}

module.exports = new ProviderController();
