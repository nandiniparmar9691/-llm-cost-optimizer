import { Router, type RequestHandler } from "express";
import { createLeadController } from "../controllers/leadController.ts";
import { createConfiguredLeadsRateLimiter } from "../middleware/rateLimit.ts";
import { LeadService, leadService } from "../services/leadService.ts";

export interface CreateLeadRouterOptions {
  leadService?: LeadService;
  rateLimiter?: RequestHandler;
}

export function createLeadRouter(options: CreateLeadRouterOptions = {}): Router {
  const router = Router();
  const limiter = options.rateLimiter ?? createConfiguredLeadsRateLimiter();
  const controller = createLeadController(options.leadService ?? leadService);

  router.post("/", limiter, controller);
  return router;
}
