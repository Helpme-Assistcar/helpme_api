const AppError = require("../errors/AppError");

const {
  ServiceRequest,
  Users,
  ClientProfile,
  ProviderProfile,
} = require("../models");

// Dados de usuário que podem ir para a outra parte do chamado. Nunca incluir
// senha, segredos de 2FA etc.
const PUBLIC_USER_ATTRIBUTES = ["id", "name", "photo", "email", "phone"];

// Chamados nesses status já terminaram e não podem mais ser alterados.
const FINAL_STATUSES = [
  "REJECTED",
  "CANCELLED_CLIENT",
  "CANCELLED_PROVIDER",
  "DONE",
  "AWAITING_PAYMENT",
  "PAID",
  "CLOSED",
];
const IN_PROGRESS_STATUSES = ["ACCEPTED", "IN_ROUTE", "ARRIVED", "WORKING"];

class ServiceRequestService {
  // Busca o chamado garantindo que ele é do profissional logado.
  async #findForProvider(serviceId, userId) {
    const provider = await ProviderProfile.findOne({
      where: { user_id: userId },
      attributes: ["id"],
    });
    const serviceRequest = await ServiceRequest.findByPk(serviceId);

    // Mesmo erro para "não existe" e "não é seu": não revela ids alheios.
    if (!provider || !serviceRequest || serviceRequest.provider_id !== provider.id) {
      throw new AppError(404, "Serviço não encontrado");
    }
    return serviceRequest;
  }

  // Busca o chamado garantindo que ele é do cliente logado.
  async #findForClient(serviceId, userId) {
    const serviceRequest = await ServiceRequest.findByPk(serviceId);
    if (!serviceRequest || serviceRequest.client_id !== userId) {
      throw new AppError(404, "Serviço não encontrado");
    }
    return serviceRequest;
  }

  #assertNotFinished(serviceRequest) {
    if (FINAL_STATUSES.includes(serviceRequest.status)) {
      throw new AppError(409, "Este chamado já foi encerrado");
    }
  }

  async accept(req, id, user_id) {
    const serviceRequest = await this.#findForProvider(id, user_id);
    if (serviceRequest.status === "ACCEPTED") return serviceRequest;
    if (serviceRequest.status !== "PENDING") {
      throw new AppError(409, "Este chamado não está mais disponível");
    }

    const io = req.app.get("io");
    const connectedCustomer = req.app.get("connectedCustomers");

    // 3. Envia o evento em tempo real pro profissional
    const targetSocket = connectedCustomer.get(serviceRequest?.client_id);

    if (targetSocket) {
      io.to(targetSocket).emit("call_accepted", {
        accepted: true,
        customerId: serviceRequest?.client_id,
        serviceRequestId: serviceRequest.id,
      });
      console.log(
        `📢 Serviço do cliente: ${serviceRequest?.client_id} foi aceito.`,
      );
    }

    await serviceRequest.update({
      accepted_at: new Date(),
      started_at: new Date(),
      status: "ACCEPTED",
    });

    return serviceRequest;
  }

  async cancel(req, service_id, user_id) {
    const serviceRequest = await this.#findForProvider(service_id, user_id);
    if (["CANCELLED_PROVIDER", "REJECTED"].includes(serviceRequest.status)) {
      return serviceRequest;
    }
    this.#assertNotFinished(serviceRequest);

    // Cancelar um chamado ainda pendente é uma recusa; depois do aceite é um
    // cancelamento.
    const declined = serviceRequest.status === "PENDING";

    const io = req.app.get("io");
    const connectedCustomer = req.app.get("connectedCustomers");

    // 3. Envia o evento em tempo real pro profissional
    const targetSocket = connectedCustomer.get(serviceRequest?.client_id);

    if (targetSocket) {
      io.to(targetSocket).emit("call_cancelled", {
        accepted: false,
        declined,
        customerId: serviceRequest?.client_id,
        serviceRequestId: serviceRequest.id,
      });
      console.log(
        `📢 Serviço do cliente: ${serviceRequest?.client_id} foi recusado.`,
      );
    }

    await serviceRequest.update({
      cancelled_at: new Date(),
      cancelled_by: user_id,
      status: declined ? "REJECTED" : "CANCELLED_PROVIDER",
    });

    return serviceRequest;
  }

  async completed(req, service_id, user_id) {
    const serviceRequest = await this.#findForProvider(service_id, user_id);
    if (serviceRequest.status === "DONE") return serviceRequest;
    if (!IN_PROGRESS_STATUSES.includes(serviceRequest.status)) {
      throw new AppError(409, "Só é possível concluir um chamado aceito");
    }

    const io = req.app.get("io");
    const connectedCustomer = req.app.get("connectedCustomers");

    // 3. Envia o evento em tempo real pro profissional
    const targetSocket = connectedCustomer.get(serviceRequest?.client_id);

    if (targetSocket) {
      io.to(targetSocket).emit("call_ended", {
        accepted: false,
        completed: true,
        customerId: serviceRequest?.client_id,
        serviceRequestId: serviceRequest.id,
      });
      console.log(
        `📢 Serviço do cliente: ${serviceRequest?.client_id} foi concluido.`,
      );
    }

    await serviceRequest.update({ completed_at: new Date(), status: "DONE" });

    return serviceRequest;
  }

  async clientCancel(req, service_id, user_id) {
    const serviceRequest = await this.#findForClient(service_id, user_id);
    if (serviceRequest.status === "CANCELLED_CLIENT") return serviceRequest;
    this.#assertNotFinished(serviceRequest);

    const io = req.app.get("io");
    const connectedProfessionals = req.app.get("connectedProfessionals");

    // 3. Envia o evento em tempo real pro profissional
    const targetSocket = connectedProfessionals.get(
      serviceRequest?.provider_id,
    );

    if (targetSocket) {
      io.to(targetSocket).emit("call_cancelled", {
        accepted: false,
        professionalId: serviceRequest?.provider_id,
        serviceRequestId: serviceRequest.id,
      });
      console.log(
        `📢 Serviço do cliente: ${serviceRequest?.client_id} foi recusado.`,
      );
    }

    await serviceRequest.update({
      cancelled_at: new Date(),
      cancelled_by: user_id,
      status: "CANCELLED_CLIENT",
    });

    return serviceRequest;
  }

  // Só o cliente ou o profissional do chamado podem consultá-lo.
  async findReq(service_id, userId) {
    const serviceRequest = await ServiceRequest.findByPk(service_id, {
      include: [
        {
          model: ClientProfile,
          as: "client",
          include: [
            {
              model: Users,
              as: "user",
              attributes: PUBLIC_USER_ATTRIBUTES,
            },
          ],
        },
        {
          model: ProviderProfile,
          as: "provider",
          include: [
            {
              model: Users,
              as: "user",
              attributes: PUBLIC_USER_ATTRIBUTES,
            },
          ],
        },
      ],
    });
    const isClient = serviceRequest?.client_id === userId;
    const isProvider = serviceRequest?.provider?.user_id === userId;
    if (!serviceRequest || (!isClient && !isProvider)) {
      throw new AppError(404, "Serviço não encontrado");
    }

    return serviceRequest;
  }

  async findAllProviderServices(userId) {
    const provider = await ProviderProfile.findOne({
      where: { user_id: userId },
      attributes: ["id"],
    });

    if (!provider) throw new AppError(403, "Profissional não encontrado");

    const services = await ServiceRequest.findAll({
      where: { provider_id: provider.id },
      order: [["created_at", "DESC"]],
      include: [
        {
          model: ClientProfile,
          as: "client",
          include: [
            {
              model: Users,
              as: "user",
              attributes: PUBLIC_USER_ATTRIBUTES,
            },
          ],
        },
      ],
    });
    if (!services) throw new AppError(403, "Serviços não encontrados");

    return services;
  }

  async findAllCustomerServices(userId) {
    const client = await ClientProfile.findOne({
      where: { user_id: userId },
      attributes: ["user_id"],
    });

    if (!client) throw new AppError(403, "Cliente não encontrado");

    const services = await ServiceRequest.findAll({
      where: { client_id: client.user_id },
      order: [["created_at", "DESC"]],
      include: [
        {
          model: ProviderProfile,
          as: "provider",
          include: [
            {
              model: Users,
              as: "user",
              attributes: PUBLIC_USER_ATTRIBUTES,
            },
          ],
        },
      ],
    });
    if (!services) throw new AppError(403, "Serviços não encontrados");

    return services;
  }
}

module.exports = new ServiceRequestService();
