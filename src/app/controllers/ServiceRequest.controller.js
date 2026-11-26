const { ServiceRequest, ProviderProfile } = require("../models");
const ServiceRequestService = require("../services/ServiceRequest.service");
const Validate = require("../schemas/Common.schemas");

class ServiceRequestController {
  async create(req, res) {
    const {
      professionalId,
      serviceType,
      latitude,
      longitude,
      address_snapshot,
    } = req.body;
    const { userId } = req;

    const invalidId = Validate.uuid(professionalId, "Profissional");
    if (invalidId) return res.status(400).json({ error: invalidId });
    const coords = Validate.coordinates(latitude, longitude);
    if (coords.error) return res.status(400).json({ error: coords.error });

    try {
      const provider = await ProviderProfile.findByPk(professionalId);

      if (!provider) {
        return res.status(404).json({ error: "Profissional não encontrado" });
      }

      // Sem plano ativo o profissional não pode receber chamados, mesmo que
      // ainda esteja marcado como ONLINE.
      if (!provider.plan_active || provider.status !== "ONLINE") {
        return res
          .status(409)
          .json({ error: "Esse profissional não está mais disponível" });
      }

      // 1. Cria o chamado no banco MySQL via Sequelize
      const serviceRequest = await ServiceRequest.create({
        client_id: userId,
        provider_id: professionalId,
        serviceType,
        status: "PENDING",
        // request_location,
        latitude: coords.latitude,
        longitude: coords.longitude,
        address_snapshot,
      });

      // 2. Pega o socket.io do app
      const io = req.app.get("io");
      const connectedProfessionals = req.app.get("connectedProfessionals");

      // 3. Envia o evento em tempo real pro profissional
      const targetSocket = connectedProfessionals.get(professionalId);

      if (targetSocket) {
        io.to(targetSocket).emit("new_call", {
          clientId: userId,
          professionalId,
          serviceType,
          serviceRequestId: serviceRequest.id,
        });
        console.log(`📢 Chamado enviado para profissional ${professionalId}`);
      }

      return res.status(201).json(serviceRequest);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ error: error.statusCode ? error.message : "Erro ao criar chamado" });
    }
  }

  async accept(req, res) {
    try {
      const { service_id } = req.body;
      const invalid = Validate.uuid(service_id, "Chamado");
      if (invalid) return res.status(400).json({ error: invalid });
      const data = await ServiceRequestService.accept(
        req,
        service_id,
        req.userId,
      );
      return res.json(data);
    } catch (error) {
      console.error(error);
      return res
        .status(error.statusCode || 500)
        .json({ error: error.statusCode ? error.message : "Erro ao criar chamado" });
    }
  }

  async cancel(req, res) {
    try {
      const { service_id } = req.body;
      const invalid = Validate.uuid(service_id, "Chamado");
      if (invalid) return res.status(400).json({ error: invalid });
      const { userId } = req;
      const data = await ServiceRequestService.cancel(req, service_id, userId);
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ error: error.statusCode ? error.message : "Erro ao cancelar chamado" });
    }
  }

  async completed(req, res) {
    try {
      const { service_id } = req.body;
      const invalid = Validate.uuid(service_id, "Chamado");
      if (invalid) return res.status(400).json({ error: invalid });
      const { userId } = req;
      const data = await ServiceRequestService.completed(
        req,
        service_id,
        userId,
      );
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ error: error.statusCode ? error.message : "Erro ao cancelar chamado" });
    }
  }

  async clientCancel(req, res) {
    try {
      const { service_id } = req.body;
      const invalid = Validate.uuid(service_id, "Chamado");
      if (invalid) return res.status(400).json({ error: invalid });
      const { userId } = req;
      const data = await ServiceRequestService.clientCancel(
        req,
        service_id,
        userId,
      );
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ error: error.statusCode ? error.message : "Erro ao cancelar chamado" });
    }
  }

  async findReq(req, res) {
    try {
      const { id } = req.params;
      const invalid = Validate.uuid(id, "Chamado");
      if (invalid) return res.status(400).json({ error: invalid });
      const data = await ServiceRequestService.findReq(id, req.userId);
      return res.json(data);
    } catch (error) {
      return res
        .status(error.statusCode || 500)
        .json({ error: error.statusCode ? error.message : "Erro ao buscar chamado" });
    }
  }

  async findAllProviderServices(req, res) {
    try {
      const { userId } = req;
      const data = await ServiceRequestService.findAllProviderServices(userId);
      return res.json(data);
    } catch (error) {
      return res
        .status(500)
        .json({ error: "Erro ao buscar serviços do profissional" });
    }
  }
  async findAllCustomerServices(req, res) {
    try {
      const { userId } = req;

      const data = await ServiceRequestService.findAllCustomerServices(userId);
      return res.json(data);
    } catch (error) {
      return res
        .status(500)
        .json({ error: "Erro ao buscar serviços do cliente" });
    }
  }
}

module.exports = new ServiceRequestController();
