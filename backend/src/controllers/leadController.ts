import type { Request, Response } from "express";
import {
  LeadService,
  LeadStorageError,
  LeadValidationError,
  leadService,
} from "../services/leadService.ts";

export function createLeadController(service: LeadService = leadService) {
  return async function postLead(req: Request, res: Response): Promise<void> {
    try {
      const result = await service.submitLead(req.body);
      res.status(result.duplicate ? 200 : 201).json(result);
    } catch (error) {
      if (error instanceof LeadValidationError) {
        res.status(error.statusCode).json({
          ok: false,
          code: error.code,
          error: error.message,
        });
        return;
      }

      if (error instanceof LeadStorageError) {
        res.status(error.statusCode).json({
          ok: false,
          code: error.code,
          error: error.message,
        });
        return;
      }

      res.status(500).json({
        ok: false,
        code: "INTERNAL_ERROR",
        error: "Unexpected error while saving your request. Please try again.",
      });
    }
  };
}
