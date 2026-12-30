import swaggerJsdoc from "swagger-jsdoc";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Portfolio API",
      version: "1.0.0",
      description: "API documentation for the portfolio backend"
    },
    servers: [{ url: "/api" }],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "auth_token"
        }
      }
    }
  },
  // Absolute glob so docs work regardless of the current working directory
  apis: [path.join(__dirname, "../modules/**/*.js").replace(/\\/g, "/")]
};

export const swaggerSpec = swaggerJsdoc(options);
