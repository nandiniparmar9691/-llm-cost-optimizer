import { Info, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  getModelsForProvider,
} from "@/data/models";
import type { ProviderCatalogEntry, ProviderModelOption } from "@/types/pricing";
import type {
  ProviderConfig,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadErrorField,
  WorkloadErrors,
  WorkloadInput,
} from "@/types/workload";

interface WorkloadCardProps {
  workload: WorkloadInput;
  index: number;
  canRemove: boolean;
  errors: WorkloadErrors;
  providers: readonly (ProviderCatalogEntry | ProviderConfig)[];
  isPricingLoading?: boolean;
  onChange: (updated: WorkloadInput) => void;
  onRemove: (id: string) => void;
  onClearFieldError: (id: string, field: WorkloadErrorField) => void;
}

function isPricedModelOption(
  model: unknown
): model is ProviderModelOption {
  return (
    typeof model === "object" &&
    model !== null &&
    "inputPer1M" in model &&
    "outputPer1M" in model
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

export function WorkloadCard({
  workload,
  index,
  canRemove,
  errors,
  providers,
  isPricingLoading = false,
  onChange,
  onRemove,
  onClearFieldError,
}: WorkloadCardProps) {
  const availableModels = getModelsForProvider(workload.provider, providers);
  const selectedModel = getModelById(
    workload.provider,
    workload.modelId,
    providers
  );
  const selectedQuality = QUALITY_REQUIREMENTS.find(
    (option) => option.value === workload.qualityRequirement
  );

  const handleProviderChange = (value: string) => {
    const nextProvider = value as ProviderId;
    const nextModels = getModelsForProvider(nextProvider, providers);
    const keepModelId = nextModels.some((m) => m.id === workload.modelId)
      ? workload.modelId
      : "";
    onChange({
      ...workload,
      provider: nextProvider,
      modelId: keepModelId,
    });
    onClearFieldError(workload.id, "provider");
    onClearFieldError(workload.id, "modelId");
  };

  const handleModelChange = (value: string) => {
    onChange({
      ...workload,
      modelId: value,
    });
    onClearFieldError(workload.id, "modelId");
  };

  const handleFieldChange = (
    field: keyof Omit<WorkloadInput, "id" | "provider" | "modelId">,
    value: string
  ) => {
    onChange({
      ...workload,
      [field]: value,
    });
    if (field !== "name") {
      onClearFieldError(workload.id, field);
    }
  };

  const workloadLabel = workload.name.trim()
    ? `Workload ${index + 1}: ${workload.name.trim()}`
    : `Workload ${index + 1}`;

  const providersDisabled = isPricingLoading && providers.length === 0;
  const effectiveModelValue = selectedModel ? workload.modelId : "";

  return (
    <Card className="shadow-xs">
      <CardHeader className="border-b pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg font-semibold">
                {workloadLabel}
              </CardTitle>
              {selectedModel && (
                <Badge variant="secondary">{selectedModel.tierLabel}</Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Enter your current provider, model, monthly request volume, and
              token averages.
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canRemove}
            onClick={() => onRemove(workload.id)}
            aria-label={`Remove Workload ${index + 1}`}
            className="text-muted-foreground hover:text-destructive disabled:opacity-40"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            <span>Remove</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {/* Optional workload label */}
        <div className="space-y-1.5">
          <Label htmlFor={`workload-name-${workload.id}`}>
            Workload Name{" "}
            <span className="text-xs font-normal text-muted-foreground">
              (optional)
            </span>
          </Label>
          <Input
            id={`workload-name-${workload.id}`}
            type="text"
            placeholder="e.g., Customer Support Chatbot or Nightly Ticket Tagger"
            value={workload.name}
            onChange={(event) => handleFieldChange("name", event.target.value)}
          />
        </div>

        {/* Provider and Model */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`provider-${workload.id}`}>
              Provider <span className="text-destructive">*</span>
            </Label>
            <Select
              value={workload.provider}
              onValueChange={handleProviderChange}
              disabled={providersDisabled}
            >
              <SelectTrigger
                id={`provider-${workload.id}`}
                aria-invalid={Boolean(errors.provider)}
              >
                <SelectValue
                  placeholder={
                    providersDisabled
                      ? "Loading providers..."
                      : "Select an AI provider"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {providers.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id}>
                    {provider.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={errors.provider} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`model-${workload.id}`}>
              Model <span className="text-destructive">*</span>
            </Label>
            <Select
              value={effectiveModelValue}
              onValueChange={handleModelChange}
              disabled={!workload.provider || availableModels.length === 0}
            >
              <SelectTrigger
                id={`model-${workload.id}`}
                aria-invalid={Boolean(errors.modelId)}
              >
                <SelectValue
                  placeholder={
                    providersDisabled
                      ? "Loading models..."
                      : workload.provider
                        ? "Select a model"
                        : "Select a provider first"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {availableModels.map((model) => (
                  <SelectItem key={model.id} value={model.id}>
                    {model.name} ({model.tierLabel})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedModel && (
              <div className="space-y-0.5 text-xs text-muted-foreground">
                <p>{selectedModel.summary}</p>
                {isPricedModelOption(selectedModel) && (
                  <p className="font-mono text-[11px]">
                    ${selectedModel.inputPer1M}/1M in · $
                    {selectedModel.outputPer1M}/1M out
                    {selectedModel.cachingAvailable &&
                    selectedModel.cachedInputPer1M !== null
                      ? ` · Cache $${selectedModel.cachedInputPer1M}/1M`
                      : " · Cache unavailable"}
                    {selectedModel.batchAvailable &&
                    selectedModel.batchInputPer1M !== null
                      ? ` · Batch $${selectedModel.batchInputPer1M}/1M`
                      : " · Batch unavailable"}
                  </p>
                )}
              </div>
            )}
            <FieldError message={errors.modelId} />
          </div>
        </div>

        {/* Monthly Usage */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor={`monthly-requests-${workload.id}`}>
              Monthly Requests <span className="text-destructive">*</span>
            </Label>
            <Input
              id={`monthly-requests-${workload.id}`}
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              placeholder="e.g., 40000"
              aria-invalid={Boolean(errors.monthlyRequests)}
              value={workload.monthlyRequests}
              onChange={(event) =>
                handleFieldChange("monthlyRequests", event.target.value)
              }
            />
            <FieldError message={errors.monthlyRequests} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`input-tokens-${workload.id}`}>
              Avg Input Tokens / Request{" "}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id={`input-tokens-${workload.id}`}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              placeholder="e.g., 1500"
              aria-invalid={Boolean(errors.avgInputTokens)}
              value={workload.avgInputTokens}
              onChange={(event) =>
                handleFieldChange("avgInputTokens", event.target.value)
              }
            />
            <FieldError message={errors.avgInputTokens} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`output-tokens-${workload.id}`}>
              Avg Output Tokens / Request{" "}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id={`output-tokens-${workload.id}`}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              placeholder="e.g., 350"
              aria-invalid={Boolean(errors.avgOutputTokens)}
              value={workload.avgOutputTokens}
              onChange={(event) =>
                handleFieldChange("avgOutputTokens", event.target.value)
              }
            />
            <FieldError message={errors.avgOutputTokens} />
          </div>
        </div>

        {/* Task Type & Quality Requirement */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`task-type-${workload.id}`}>
              Task Type <span className="text-destructive">*</span>
            </Label>
            <Select
              value={workload.taskType}
              onValueChange={(value) =>
                handleFieldChange("taskType", value as TaskType)
              }
            >
              <SelectTrigger
                id={`task-type-${workload.id}`}
                aria-invalid={Boolean(errors.taskType)}
              >
                <SelectValue placeholder="Select task type" />
              </SelectTrigger>
              <SelectContent>
                {TASK_TYPES.map((task) => (
                  <SelectItem key={task.value} value={task.value}>
                    {task.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError message={errors.taskType} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`quality-${workload.id}`}>
              Quality Requirement <span className="text-destructive">*</span>
            </Label>
            <Select
              value={workload.qualityRequirement}
              onValueChange={(value) =>
                handleFieldChange(
                  "qualityRequirement",
                  value as QualityRequirement
                )
              }
            >
              <SelectTrigger
                id={`quality-${workload.id}`}
                aria-invalid={Boolean(errors.qualityRequirement)}
              >
                <SelectValue placeholder="Select quality requirement" />
              </SelectTrigger>
              <SelectContent>
                {QUALITY_REQUIREMENTS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>
                {selectedQuality
                  ? selectedQuality.helperText
                  : "Choose whether this task must stay on frontier models, accept mid-tier models, or use the cheapest option that works."}
              </span>
            </p>
            <FieldError message={errors.qualityRequirement} />
          </div>
        </div>

        {/* Repeated Prefix & 24h Batch Percentages */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`prefix-percent-${workload.id}`}>
              Repeated Input Prefix Share (%)
            </Label>
            <Input
              id={`prefix-percent-${workload.id}`}
              type="number"
              min={0}
              max={100}
              step={1}
              inputMode="numeric"
              placeholder="e.g., 40"
              aria-invalid={Boolean(errors.repeatedPrefixPercent)}
              value={workload.repeatedPrefixPercent}
              onChange={(event) =>
                handleFieldChange("repeatedPrefixPercent", event.target.value)
              }
            />
            <p className="text-xs text-muted-foreground">
              Share of input tokens that stay identical across requests (like
              system prompts or shared docs).
            </p>
            <FieldError message={errors.repeatedPrefixPercent} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`batch-percent-${workload.id}`}>
              Requests That Can Wait 24 Hours (%)
            </Label>
            <Input
              id={`batch-percent-${workload.id}`}
              type="number"
              min={0}
              max={100}
              step={1}
              inputMode="numeric"
              placeholder="e.g., 20"
              aria-invalid={Boolean(errors.batchWaitPercent)}
              value={workload.batchWaitPercent}
              onChange={(event) =>
                handleFieldChange("batchWaitPercent", event.target.value)
              }
            />
            <p className="text-xs text-muted-foreground">
              Share of requests that are non-urgent and can run as async batch
              jobs.
            </p>
            <FieldError message={errors.batchWaitPercent} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
