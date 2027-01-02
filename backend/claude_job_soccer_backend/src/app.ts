import cors from "cors";
import express, { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import router from "./routes";
import cookieParser from "cookie-parser";
import compression from "compression";
import globalErrorHandler from "./shared/middlewares/globalErrorHandler";
import rateLimiter from "./shared/util/ratelimiter";
import { requestIdMiddleware } from "./shared/middlewares/requestIdAdder";
import { helmetConfig } from "./shared/middlewares/security";
import winstonLogger from "./shared/logger/winstonExpressLogger";
// import { logger } from "./shared/logger/logger";
import { stripeWebhook } from "./modules/subscription/subscription.webhook";
import { serveFromStorage } from "./shared/middlewares/storedFileServer";
import { contentTypeFor } from "./shared/storage/fileStorage";
import { languageMiddleware } from "./shared/i18n/languageMiddleware";
import { resolveLang, translateMessage } from "./shared/i18n";

const app: express.Application = express();

app.set("trust proxy", 1); // Trust first proxy (nginx)
//middlewares
app.use(helmetConfig);

// CORS configuration - Allow all origins in development, specific origins in production
export const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    // Allow requests with no origin (like mobile apps, Postman, or same-origin)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      "http://localhost:3000",
      "http://10.10.12.125:3000",
      "http://10.10.12.125:3001",
      "http://localhost:3001",
      "https://jobsoccer.com",
      "https://www.jobsoccer.com",
      "http://jobsoccer.com",
      "http://www.jobsoccer.com",
      "https://api.jobsoccer.com",
      process.env.FRONTEND_URL,
    ].filter(Boolean);
    
    // In development, allow all origins
    if (process.env.NODE_ENV !== "production") {
      return callback(null, true);
    }
    
    // In production, check against whitelist or any jobsoccer.com subdomain
    const isJobsoccerDomain = /^https?:\/\/([a-zA-Z0-9-]+\.)*jobsoccer\.com$/.test(origin);
    if (allowedOrigins.includes(origin) || isJobsoccerDomain) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID", "Accept-Language"],
  exposedHeaders: ["X-Request-ID"],
};

app.use(cors(corsOptions));

app.use(
  compression({
    threshold: 1024,
    level: 6,
  })
);
// Request ID middleware - For tracking requests
app.use(requestIdMiddleware);
app.use(rateLimiter);

app.post(
  "/api/v1/subscription/stripe",
  express.raw({ type: "application/json", limit: "10mb" }),
  stripeWebhook
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());
// Sets req.lang (saved user language -> Accept-Language -> en) for messages, emails and notifications
app.use(languageMiddleware);

//express-winston - only error logging in production
app.use(winstonLogger.errorLogger);
// Info logger only in development
if (process.env.NODE_ENV !== "production") {
  app.use(winstonLogger.infoLogger);
}

//file retrieval - Static files with CORS headers
// Local disk first; files that only exist in MinIO/S3 get a signed redirect
app.use("/images", cors(corsOptions), express.static("uploads/images"), serveFromStorage("images"));
// The file server's own guess for .mp4 is "application/mp4", which Safari may refuse to play
const videoHeaders = {
  setHeaders: (res: Response, filePath: string) => res.setHeader("Content-Type", contentTypeFor(filePath)),
};
app.use("/videos", cors(corsOptions), express.static("uploads/videos", videoHeaders), serveFromStorage("videos"));
app.use("/docs", cors(corsOptions), express.static("uploads/docs"), serveFromStorage("docs"));
// English captions (WebVTT) of uploaded videos
app.use("/captions", cors(corsOptions), express.static("uploads/captions"), serveFromStorage("captions"));
app.use(express.static("uploads"));
app.get("/health", (req: Request, res: Response) => {
  res.status(StatusCodes.OK).json({
    success: true,
    message: "Server is running",
    timestamp: new Date().toISOString(),
  });
});

//router
app.use("/api/v1", router);

//live response
app.get("/", (_req: Request, res: Response) => {
  res.send(
    ` <div style="display: flex; align-items: center; justify-content: center; height: 100vh; background: #f5f3ff; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
    <div style="text-align: center; padding: 2rem 3rem; background-color: #ffffff; border-radius: 16px; box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);">
      <h1 style="font-size: 2.5rem; color: #7C3AED; margin-bottom: 1rem;">Welcome👋</h1>
      <p style="font-size: 1.2rem; color: #555;">I'm here to help you. How can I assist today?</p>
      <div style="margin-top: 2rem;">
        <p style="color: #777;">Want to see more projects or contact me?</p>
        <a href="https://github.com/abdullahalkafi-dev" target="_blank" style="text-decoration: none; color: #fff; background-color: #6D28D9; padding: 0.75rem 1.5rem; border-radius: 8px; font-weight: bold; display: inline-block; transition: background 0.3s;">
          Visit My GitHub 🚀
        </a>
      </div>
    </div>
  </div>`
  );
});

//global error handle
app.use(globalErrorHandler);

//handle not found route;
app.use((req, res) => {
  res.status(StatusCodes.NOT_FOUND).json({
    success: false,
    message: translateMessage("Route not found", req.lang ?? resolveLang(req)),
    errorSources: [
      {
        path: req.originalUrl,
        message: translateMessage("API DOESN'T EXIST", req.lang ?? resolveLang(req)),
      },
    ],
  });
});

export default app;
