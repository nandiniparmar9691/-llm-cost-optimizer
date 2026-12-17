import { Router } from "express";
import { createPricingController } from "../controllers/pricingController.ts";
import { PricingService, pricingService } from "../services/pricingService.ts";

export function createPricingRouter(
  service: PricingService = pricingService
): Router {
  const router = Router();
  router.get("/", createPricingController(service));
  return router;
}
