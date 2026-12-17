import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
} from "lucide-react";
import { PlainEnglishIntakeCard } from "@/components/PlainEnglishIntakeCard";
import { WorkloadCard } from "@/components/WorkloadCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FALLBACK_PROVIDERS,
  createEmptyWorkload,
  getModelById,
} from "@/data/models";
import { usePricingCatalog } from "@/lib/usePricingCatalog";
import {
  clearWorkloadsFromStorage,
  loadWorkloadsFromStorage,
  saveWorkloadsToStorage,
} from "@/lib/workloadStorage";
import { validateAllWorkloads } from "@/lib/workloadValidation";
import type {
  WorkloadErrorField,
  WorkloadErrors,
  WorkloadInput,
} from "@/types/workload";

interface WorkloadFormSectionProps {
  onCalculateResults?: () => void;
}

function formatUpdatedDate(isoString?: string): string {
  if (!isoString) return "verified baseline";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toISOString().slice(0, 10);
}

export function WorkloadFormSection({
  onCalculateResults,
}: WorkloadFormSectionProps) {
  const [workloads, setWorkloads] = useState<WorkloadInput[]>(() =>
    loadWorkloadsFromStorage()
  );
  const [errorsById, setErrorsById] = useState<Record<string, WorkloadErrors>>(
    {}
  );
  const [statusMessage, setStatusMessage] = useState<
    "idle" | "error" | "ai-loaded"
  >("idle");

  const {
    pricingData,
    providers,
    isLoading: isPricingLoading,
    error: pricingError,
    isStale,
    staleReason,
    reload: reloadPricing,
  } = usePricingCatalog();

  const activeProviders =
    providers.length > 0 ? providers : FALLBACK_PROVIDERS;

  const sanitizedWorkloads = workloads.map((item) => {
    if (!item.provider) return item;
    const providerValid = activeProviders.some((p) => p.id === item.provider);
    if (!providerValid) {
      return { ...item, provider: "" as const, modelId: "" };
    }
    if (
      item.modelId &&
      !isPricingLoading &&
      !getModelById(item.provider, item.modelId, activeProviders)
    ) {
      return { ...item, modelId: "" };
    }
    return item;
  });

  useEffect(() => {
    saveWorkloadsToStorage(sanitizedWorkloads);
  }, [sanitizedWorkloads]);

  const handleUpdateWorkload = (updated: WorkloadInput) => {
    setWorkloads((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    if (statusMessage === "ai-loaded") {
      setStatusMessage("idle");
    }
  };

  const handleClearFieldError = (id: string, field: WorkloadErrorField) => {
    setErrorsById((prev) => {
      const existing = prev[id];
      if (!existing || !existing[field]) {
        return prev;
      }
      const nextWorkloadErrors = { ...existing };
      delete nextWorkloadErrors[field];
      const next = { ...prev };
      if (Object.keys(nextWorkloadErrors).length === 0) {
        delete next[id];
      } else {
        next[id] = nextWorkloadErrors;
      }
      return next;
    });
  };

  const handleAddWorkload = () => {
    setWorkloads((prev) => [...prev, createEmptyWorkload()]);
    setStatusMessage("idle");
  };

  const handleRemoveWorkload = (id: string) => {
    setWorkloads((prev) => {
      if (prev.length <= 1) {
        return prev;
      }
      return prev.filter((item) => item.id !== id);
    });
    setErrorsById((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setStatusMessage("idle");
  };

  const handleResetForm = () => {
    clearWorkloadsFromStorage();
    setWorkloads([createEmptyWorkload()]);
    setErrorsById({});
    setStatusMessage("idle");
  };

  const handleConfirmExtractedWorkloads = (extracted: WorkloadInput[]) => {
    if (extracted.length === 0) return;
    setWorkloads(extracted);
    setErrorsById(validateAllWorkloads(extracted, activeProviders));
    setStatusMessage("ai-loaded");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateAllWorkloads(
      sanitizedWorkloads,
      activeProviders
    );
    setErrorsById(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      setStatusMessage("error");
      return;
    }

    saveWorkloadsToStorage(sanitizedWorkloads);
    onCalculateResults?.();
  };

  const invalidWorkloadCount = Object.keys(errorsById).length;

  return (
    <section id="calculator" className="py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge variant="outline" className="mb-3 gap-1.5 bg-background">
              <Save className="size-3 text-emerald-700" aria-hidden="true" />
              <span>Auto-saved in browser LocalStorage</span>
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Enter Your AI Workloads
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Describe your setup in plain English or enter each AI feature and
              background job manually below.
            </p>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleResetForm}
            className="self-start text-muted-foreground hover:text-foreground sm:self-auto"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Reset Form</span>
          </Button>
        </div>

        {/* Dynamic Pricing Status Banner */}
        {isPricingLoading ? (
          <div
            role="status"
            className="mb-6 flex items-center gap-2.5 rounded-xl border bg-background px-4 py-3 text-xs text-muted-foreground"
          >
            <Loader2
              className="size-4 shrink-0 animate-spin text-primary"
              aria-hidden="true"
            />
            <span>
              Loading latest provider and model pricing from backend...
            </span>
          </div>
        ) : pricingError || isStale ? (
          <div
            role="alert"
            className="mb-6 flex flex-col justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-amber-700"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  {pricingError
                    ? "Pricing API Unavailable — Using Last Verified Pricing Data"
                    : "Stale Pricing Notice — Using Last Verified Pricing Data"}
                </p>
                <p className="mt-0.5 leading-relaxed">
                  {staleReason ??
                    "Live pricing refresh could not complete. Calculations remain available using verified baseline prices."}{" "}
                  (Last verified: {formatUpdatedDate(pricingData?.lastUpdated)})
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={reloadPricing}
              className="shrink-0 bg-background"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        ) : (
          pricingData && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background px-4 py-2.5 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <CheckCircle2
                  className="size-3.5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>
                  Dynamic pricing synced via OpenRouter (
                  {pricingData.metadata.openRouterMatchedCount}/
                  {pricingData.metadata.totalModels} models live)
                </span>
              </span>
              <span className="font-mono text-[11px]">
                Updated: {formatUpdatedDate(pricingData.lastUpdated)}
              </span>
            </div>
          )
        )}

        <PlainEnglishIntakeCard
          providers={activeProviders}
          isPricingLoading={isPricingLoading}
          onConfirmExtractedWorkloads={handleConfirmExtractedWorkloads}
        />

        {statusMessage === "ai-loaded" && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-950">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Extracted workloads loaded into the form
              </p>
              <p className="mt-0.5 text-xs">
                Review or edit any fields below, then click{" "}
                <span className="font-semibold">Calculate &amp; View Results</span>{" "}
                to run the deterministic cost engine.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {sanitizedWorkloads.map((workload, index) => (
            <WorkloadCard
              key={workload.id}
              workload={workload}
              index={index}
              canRemove={sanitizedWorkloads.length > 1}
              errors={errorsById[workload.id] ?? {}}
              providers={activeProviders}
              isPricingLoading={isPricingLoading}
              onChange={handleUpdateWorkload}
              onRemove={handleRemoveWorkload}
              onClearFieldError={handleClearFieldError}
            />
          ))}

          {statusMessage === "error" && invalidWorkloadCount > 0 && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Please fix the highlighted fields in{" "}
                  {invalidWorkloadCount === 1
                    ? "1 workload"
                    : `${invalidWorkloadCount} workloads`}{" "}
                  before continuing.
                </p>
                <p className="mt-0.5 text-xs">
                  Make sure every workload has a provider, model, task type,
                  quality requirement, requests above 0, non-negative tokens,
                  and percentages from 0 to 100.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleAddWorkload}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Add Workload</span>
            </Button>

            <Button type="submit" size="lg" className="font-semibold">
              <span>Calculate &amp; View Results</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
