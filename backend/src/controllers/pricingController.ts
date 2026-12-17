import type { Request, Response } from "express";
import { PricingService, pricingService } from "../services/pricingService.ts";

export function createPricingController(
  service: PricingService = pricingService
) {
  return async function getPricing(_req: Request, res: Response): Promise<void> {
    try {
      const pricing = await service.getPricing();
      res.json(pricing);
    } catch {
      res.status(500).json({
        ok: false,
        code: "PRICING_UNAVAILABLE",
        error: "Unable to retrieve model pricing data right now.",
      });
    }
  };
}
