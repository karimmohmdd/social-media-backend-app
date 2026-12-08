import express from "express";
import cors from "cors";
import authController from "./Module/Authentication/auth.controller.ts";
import postRouter from "./Module/post/post.controller.ts";
import userRouter from "./Module/User/user.controller.ts";
import uploadRouter from "./Module/Upload/upload.controller.ts";
import globalErrMiddleware from "./Middleware/error.middleware.ts";
import notFoundMiddleware from "./Middleware/notFound.middleware.ts";
import dbConnection, { databaseServicesReady } from "./DB/connection.db.ts";
import { DB_URI, FRONTEND_ORIGIN, PORT, REDIS_URI } from "./config/config.ts";
import helmet from "helmet";
import getLimiter from "./common/rate-limit.ts";

async function bootstrap() {
  const app = express();

  const servicesConfigured = Boolean(DB_URI && REDIS_URI);
  if (servicesConfigured) {
    await dbConnection();
  }

  app.use(helmet());
  if (FRONTEND_ORIGIN) app.use(cors({ origin: FRONTEND_ORIGIN }));

  const limiter = getLimiter({ ttl: 15 * 60 });

  app.use(limiter);

  app.use(express.json());

  app.use("/assets", express.static("./assets"));

  app.use(["/auth", "/user", "/posts", "/uploads"], (req, res, next) => {
    if (servicesConfigured && databaseServicesReady()) return next();
    const msg = servicesConfigured
      ? "MongoDB or Redis is unavailable"
      : "MongoDB and Redis are not configured";
    res.status(503).json({ msg });
  });

  app.use("/auth", authController);
  app.use("/user", userRouter);
  app.use("/posts", postRouter);
  app.use("/uploads", uploadRouter);

  app.all("{/*dummy}", notFoundMiddleware);
  app.use(globalErrMiddleware);

  app.listen(PORT, () => console.log(`Server is running at port ${PORT}`));
}

bootstrap();
