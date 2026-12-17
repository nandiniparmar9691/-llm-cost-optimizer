import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  createWorkloadId,
  getModelById,
  getModelsForProvider,
} from "@/data/models";
import {
  IntakeApiError,
  parsePlainEnglishWorkload,
} from "@/lib/intakeApi";
import type {
  ExtractableField,
  ExtractedWorkload,
} from "@/types/intake";
import type {
  ProviderConfig,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadInput,
} from "@/types/workload";

interface PlainEnglishIntakeCardProps {
  providers: readonly ProviderConfig[];
  isPricingLoading?: boolean;
  onConfirmExtractedWorkloads: (workloads: WorkloadInput[]) => void;
}

const EXAMPLE_DESCRIPTION =
  "We use GPT-4o for a customer support chatbot. We receive around 40,000 requests per month, with about 1,000 input tokens and 500 output tokens, and a long repeated system prompt. We also run a nightly job that classifies 200,000 support tickets.";

function FieldStatusBadge({
  field,
  inferredFields,
  missingFields,
}: {
  field: ExtractableField;
  inferredFields: readonly ExtractableField[];
  missingFields: readonly ExtractableField[];
}) {
  if (inferredFields.includes(field)) {
    return (
      <Badge variant="secondary" className="text-[10px]">
        AI inferred
      </Badge>
    );
  }
  if (missingFields.includes(field)) {
    return (
      <Badge variant="destructive" className="text-[10px]">
        Missing
      </Badge>
    );
  }
  return null;
}

export function PlainEnglishIntakeCard({
  providers,
  isPricingLoading = false,
  onConfirmExtractedWorkloads,
}: PlainEnglishIntakeCardProps) {
  const [description, setDescription] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [draftWorkloads, setDraftWorkloads] = useState<ExtractedWorkload[]>([]);

  const handleAnalyze = async () => {
    const trimmed = description.trim();
    if (trimmed.length < 10) {
      setErrorMessage(
        "Please write at least 10 characters describing your AI workload, or fill in the manual form below."
      );
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const response = await parsePlainEnglishWorkload(trimmed);
      setDraftWorkloads(response.workloads);
      setModelUsed(response.modelUsed);
    } catch (error) {
      setDraftWorkloads([]);
      setModelUsed(null);
      if (error instanceof IntakeApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          "AI intake failed unexpectedly. Please enter your workload manually below."
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updateDraftField = (
    index: number,
    updates: Partial<ExtractedWorkload>,
    editedField?: ExtractableField
  ) => {
    setDraftWorkloads((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const nextItem: ExtractedWorkload = { ...item, ...updates };
        if (editedField) {
          nextItem.missingFields = nextItem.missingFields.filter(
            (field) => field !== editedField
          );
          if (
            editedField === "provider" &&
            updates.provider !== undefined &&
            updates.modelId === ""
          ) {
            if (!nextItem.missingFields.includes("modelId")) {
              nextItem.missingFields = [...nextItem.missingFields, "modelId"];
            }
          }
        }
        return nextItem;
      })
    );
  };

  const handleConfirmAndApply = () => {
    const mapped: WorkloadInput[] = draftWorkloads.map((item) => {
      const validModel = getModelById(item.provider, item.modelId, providers);
      return {
        id: createWorkloadId(),
        name: item.name,
        provider: item.provider,
        modelId: validModel ? item.modelId : "",
        monthlyRequests: item.monthlyRequests,
        avgInputTokens: item.avgInputTokens,
        avgOutputTokens: item.avgOutputTokens,
        taskType: item.taskType,
        qualityRequirement: item.qualityRequirement,
        repeatedPrefixPercent: item.repeatedPrefixPercent || "0",
        batchWaitPercent: item.batchWaitPercent || "0",
      };
    });

    onConfirmExtractedWorkloads(mapped);
    setDraftWorkloads([]);
    setModelUsed(null);
  };

  return (
    <Card className="mb-8 border-primary/25 shadow-xs">
      <CardHeader className="border-b pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-lg font-semibold">
                Describe Your AI Stack in Plain English (Optional AI Intake)
              </CardTitle>
              <CardDescription className="text-xs">
                Paste a rough summary and let AI pre-fill fields for your review.
                Or skip straight to the manual workload form below.
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setDescription(EXAMPLE_DESCRIPTION);
              setErrorMessage(null);
            }}
          >
            Try Example
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <div className="space-y-2">
          <Label htmlFor="plain-english-intake">
            Workload Description
          </Label>
          <Textarea
            id="plain-english-intake"
            maxLength={2000}
            placeholder="Example: We use GPT-4o for a customer support chatbot. We receive around 40,000 requests per month, with ~1,000 input tokens and ~500 output tokens..."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              AI only extracts structured fields—it never calculates prices or
              skips your review.
            </span>
            <span>{description.length} / 2000</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing}
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Analyzing...</span>
              </>
            ) : (
              <>
                <Wand2 className="size-4" aria-hidden="true" />
                <span>Analyze Description</span>
              </>
            )}
          </Button>
          {draftWorkloads.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDraftWorkloads([]);
                setModelUsed(null);
              }}
            >
              Discard Extracted Draft
            </Button>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Manual Fallback Ready — AI Intake Unavailable
              </p>
              <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

        {draftWorkloads.length > 0 && (
          <div className="space-y-4 rounded-xl border border-primary/30 bg-primary/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Review &amp; Edit Extracted Workloads ({draftWorkloads.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Fields marked <span className="font-semibold">AI inferred</span>{" "}
                  were estimated from context. Fill any{" "}
                  <span className="font-semibold text-destructive">Missing</span>{" "}
                  fields before loading into the calculator.
                </p>
              </div>
              {modelUsed && (
                <Badge variant="outline" className="bg-background text-[11px]">
                  Parsed via {modelUsed}
                </Badge>
              )}
            </div>

            {draftWorkloads.map((draft, index) => {
              const availableModels = getModelsForProvider(
                draft.provider,
                providers
              );
              const selectedDraftModel = getModelById(
                draft.provider,
                draft.modelId,
                providers
              );
              return (
                <div
                  key={`draft-${index}`}
                  className="space-y-4 rounded-lg border bg-background p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                    <span className="text-sm font-semibold">
                      Extracted Workload {index + 1}
                    </span>
                    {draft.missingFields.length > 0 ? (
                      <Badge variant="destructive">
                        {draft.missingFields.length} missing{" "}
                        {draft.missingFields.length === 1 ? "field" : "fields"}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Ready to confirm</Badge>
                    )}
                  </div>

                  {draft.warnings.length > 0 && (
                    <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                      {draft.warnings.map((warning, wIdx) => (
                        <p key={wIdx}>{warning}</p>
                      ))}
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Workload Name
                        <FieldStatusBadge
                          field="name"
                          inferredFields={draft.inferredFields}
                          missingFields={[]}
                        />
                      </Label>
                      <Input
                        value={draft.name}
                        placeholder="e.g., Support Chatbot"
                        onChange={(e) =>
                          updateDraftField(index, { name: e.target.value }, "name")
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Task Type
                        <FieldStatusBadge
                          field="taskType"
                          inferredFields={draft.inferredFields}
                          missingFields={draft.missingFields}
                        />
                      </Label>
                      <Select
                        value={draft.taskType}
                        onValueChange={(value) =>
                          updateDraftField(
                            index,
                            { taskType: value as TaskType },
                            "taskType"
                          )
                        }
                      >
                        <SelectTrigger>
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
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Provider
                        <FieldStatusBadge
                          field="provider"
                          inferredFields={draft.inferredFields}
                          missingFields={draft.missingFields}
                        />
                      </Label>
                      <Select
                        value={draft.provider}
                        disabled={isPricingLoading && providers.length === 0}
                        onValueChange={(value) =>
                          updateDraftField(
                            index,
                            { provider: value as ProviderId, modelId: "" },
                            "provider"
                          )
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select provider" />
                        </SelectTrigger>
                        <SelectContent>
                          {providers.map((provider) => (
                            <SelectItem key={provider.id} value={provider.id}>
                              {provider.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Model
                        <FieldStatusBadge
                          field="modelId"
                          inferredFields={draft.inferredFields}
                          missingFields={draft.missingFields}
                        />
                      </Label>
                      <Select
                        value={selectedDraftModel ? draft.modelId : ""}
                        disabled={!draft.provider || availableModels.length === 0}
                        onValueChange={(value) =>
                          updateDraftField(index, { modelId: value }, "modelId")
                        }
                      >
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              draft.provider
                                ? "Select model"
                                : "Select provider first"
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
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Monthly Requests
                        <FieldStatusBadge
                          field="monthlyRequests"
                          inferredFields={draft.inferredFields}
                          missingFields={draft.missingFields}
                        />
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        value={draft.monthlyRequests}
                        placeholder="e.g., 40000"
                        onChange={(e) =>
                          updateDraftField(
                            index,
                            { monthlyRequests: e.target.value },
                            "monthlyRequests"
                          )
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Avg Input Tokens
                        <FieldStatusBadge
                          field="avgInputTokens"
                          inferredFields={draft.inferredFields}
                          missingFields={draft.missingFields}
                        />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={draft.avgInputTokens}
                        placeholder="e.g., 1000"
                        onChange={(e) =>
                          updateDraftField(
                            index,
                            { avgInputTokens: e.target.value },
                            "avgInputTokens"
                          )
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Avg Output Tokens
                        <FieldStatusBadge
                          field="avgOutputTokens"
                          inferredFields={draft.inferredFields}
                          missingFields={draft.missingFields}
                        />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        value={draft.avgOutputTokens}
                        placeholder="e.g., 500"
                        onChange={(e) =>
                          updateDraftField(
                            index,
                            { avgOutputTokens: e.target.value },
                            "avgOutputTokens"
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Quality Requirement
                        <FieldStatusBadge
                          field="qualityRequirement"
                          inferredFields={draft.inferredFields}
                          missingFields={draft.missingFields}
                        />
                      </Label>
                      <Select
                        value={draft.qualityRequirement}
                        onValueChange={(value) =>
                          updateDraftField(
                            index,
                            {
                              qualityRequirement: value as QualityRequirement,
                            },
                            "qualityRequirement"
                          )
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select quality" />
                        </SelectTrigger>
                        <SelectContent>
                          {QUALITY_REQUIREMENTS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Repeated Prefix (%)
                        <FieldStatusBadge
                          field="repeatedPrefixPercent"
                          inferredFields={draft.inferredFields}
                          missingFields={[]}
                        />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={draft.repeatedPrefixPercent}
                        placeholder="0"
                        onChange={(e) =>
                          updateDraftField(
                            index,
                            { repeatedPrefixPercent: e.target.value },
                            "repeatedPrefixPercent"
                          )
                        }
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">
                        Wait 24h Batch (%)
                        <FieldStatusBadge
                          field="batchWaitPercent"
                          inferredFields={draft.inferredFields}
                          missingFields={[]}
                        />
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        value={draft.batchWaitPercent}
                        placeholder="0"
                        onChange={(e) =>
                          updateDraftField(
                            index,
                            { batchWaitPercent: e.target.value },
                            "batchWaitPercent"
                          )
                        }
                      />
                    </div>
                  </div>

                  {Object.keys(draft.inferenceNotes).length > 0 && (
                    <div className="rounded-md bg-muted/50 p-2.5 text-xs text-muted-foreground">
                      <p className="font-semibold text-foreground">
                        AI Inference Notes:
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {Object.entries(draft.inferenceNotes).map(
                          ([field, note]) => (
                            <li key={field}>
                              <span className="font-medium text-foreground">
                                {field}:
                              </span>{" "}
                              {note}
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <Button type="button" onClick={handleConfirmAndApply}>
                <Check className="size-4" aria-hidden="true" />
                <span>Confirm &amp; Load into Workload Form</span>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
