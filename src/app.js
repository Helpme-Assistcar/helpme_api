const express = require("express");
const http = require("http");
const path = require("path");
const cors = require("cors");
const compression = require("compression");
const helmet = require("helmet");
const { Server } = require("socket.io");

const routes = require("../src/app/routes/routes");
const { globalLimiter } = require("./app/middlewares/MiddlewareRateLimit");

// Origens web liberadas no CORS (lista separada por vírgula em CORS_ORIGINS).
// O app mobile não envia Origin, então não depende desta lista.
const corsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
require("./database/index");

class App {
  constructor() {
    this.app = express(); // muda nome para "app" pra evitar confusão
    this.server = http.createServer(this.app);

    this.io = new Server(this.server, {
      cors: { origin: corsOrigins },
    });

    // Mapa para guardar os profissionais conectados
    this.connectedProfessionals = new Map();
    this.connectedCustomers = new Map();

    this.middlewares();
    this.sockets(); // inicializa Socket.io
    this.routes();

    // Torna acessível nos controllers
    this.app.set("io", this.io);
    this.app.set("connectedProfessionals", this.connectedProfessionals);
    this.app.set("connectedCustomers", this.connectedCustomers);
  }

  middlewares() {
    // O Render fica na frente da API como proxy: sem isso o rate limit veria
    // todo mundo com o mesmo IP.
    this.app.set("trust proxy", 1);
    this.app.disable("x-powered-by");

    this.app.use(helmet());
    this.app.use(
      cors({
        origin: corsOrigins,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
      }),
    );
    this.app.use(globalLimiter);

    this.app.use(compression());
    this.app.use(express.json({ limit: "10mb" }));
    // No Express 5 o body fica undefined sem JSON; os controllers esperam {}.
    this.app.use((req, res, next) => {
      req.body = req.body ?? {};
      next();
    });
  }

  sockets() {
    this.io.on("connection", (socket) => {
      console.log("🔌 Nova conexão via Socket:", socket.id);

      socket.on("register_professional", ({ professionalId }) => {
        console.log(`👨‍🔧 Profissional ${professionalId} conectado`);
        this.connectedProfessionals.set(professionalId, socket.id);
      });

      socket.on("register_customer", ({ customerId }) => {
        console.log(`🙋 Cliente ${customerId} conectado`);
        this.connectedCustomers.set(customerId, socket.id);
      });

      socket.on("disconnect", () => {
        for (let [id, sId] of this.connectedProfessionals.entries()) {
          if (sId === socket.id) {
            console.log(`❌ Profissional ${id} desconectado`);
            this.connectedProfessionals.delete(id);
            break;
          }
        }
        for (let [id, sId] of this.connectedCustomers.entries()) {
          if (sId === socket.id) {
            console.log(`🚫 Cliente ${id} desconectado`);
            this.connectedCustomers.delete(id);
            return;
          }
        }
      });
    });
  }

  routes() {
    // Páginas públicas exigidas pela Google Play: /privacidade e /excluir-conta.
    this.app.use(
      express.static(path.join(__dirname, "..", "public"), {
        extensions: ["html"],
        maxAge: "1h",
      }),
    );

    this.app.use(routes);

    this.app.use((req, res) => {
      res.status(404).json({ message: "Rota não encontrada" });
    });

    // JSON malformado ou corpo grande demais viram 400/413 em vez de 500.
    // eslint-disable-next-line no-unused-vars
    this.app.use((err, req, res, next) => {
      if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "JSON inválido" });
      }
      if (err.type === "entity.too.large") {
        return res.status(413).json({ message: "Conteúdo grande demais" });
      }
      console.error("Erro não tratado:", err);
      return res.status(500).json({ message: "Erro interno no servidor" });
    });
  }
}

// Exporta o servidor http (com socket.io embutido)
module.exports = new App();
