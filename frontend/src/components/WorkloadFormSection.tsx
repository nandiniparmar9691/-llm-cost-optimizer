import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Plus,
  RotateCcw,
  Save,
} from "lucide-react";
import { WorkloadCard } from "@/components/WorkloadCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  TASK_TYPES,
  createEmptyWorkload,
  getModelById,
  getProviderById,
} from "@/data/models";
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

export function WorkloadFormSection() {
  const [workloads, setWorkloads] = useState<WorkloadInput[]>(() =>
    loadWorkloadsFromStorage()
  );
  const [errorsById, setErrorsById] = useState<Record<string, WorkloadErrors>>(
    {}
  );
  const [statusMessage, setStatusMessage] = useState<
    "idle" | "error" | "ready"
  >("idle");

  useEffect(() => {
    saveWorkloadsToStorage(workloads);
  }, [workloads]);

  const handleUpdateWorkload = (updated: WorkloadInput) => {
    setWorkloads((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    if (statusMessage === "ready") {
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

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateAllWorkloads(workloads);
    setErrorsById(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      setStatusMessage("error");
      return;
    }

    saveWorkloadsToStorage(workloads);
    setStatusMessage("ready");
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
              Add each AI feature or background job separately—for example, a
              support chatbot on OpenAI, summarisation on Gemini, and code
              generation on Claude.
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

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {workloads.map((workload, index) => (
            <WorkloadCard
              key={workload.id}
              workload={workload}
              index={index}
              canRemove={workloads.length > 1}
              errors={errorsById[workload.id] ?? {}}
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
              <span>Continue</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>

        {statusMessage === "ready" && (
          <Card className="mt-6 border-emerald-200 bg-emerald-50/70">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2 text-emerald-900">
                <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
                <CardTitle className="text-base font-semibold">
                  Workloads Saved Locally ({workloads.length}{" "}
                  {workloads.length === 1 ? "workload" : "workloads"} ready)
                </CardTitle>
              </div>
              <CardDescription className="text-emerald-900/90">
                Your inputs are validated and stored safely in browser
                LocalStorage. Deterministic cost calculation and optimization
                recommendations will be available in the next development stage
                (Day 3).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {workloads.map((workload, index) => {
                const provider = getProviderById(workload.provider);
                const model = getModelById(workload.provider, workload.modelId);
                const task = TASK_TYPES.find(
                  (item) => item.value === workload.taskType
                );
                return (
                  <div
                    key={workload.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-background px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-foreground">
                      {workload.name.trim() || `Workload ${index + 1}`}
                    </span>
                    <span className="text-muted-foreground">
                      {provider?.name} · {model?.name} ·{" "}
                      {Number(workload.monthlyRequests).toLocaleString()}{" "}
                      req/mo · {task?.label}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </section>
  );
}
