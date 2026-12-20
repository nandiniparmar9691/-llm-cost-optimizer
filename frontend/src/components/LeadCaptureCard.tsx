import { useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Info,
  Loader2,
  Mail,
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
import { formatCurrency } from "@/lib/costEngine";
import { LeadApiError, submitLead, validateLeadFormInput } from "@/lib/leadsApi";
import {
  SPEND_BAND_OPTIONS,
  type LeadSubmitResponse,
  type SpendBand,
} from "@/types/lead";

interface LeadCaptureCardProps {
  mode: "standard" | "price-watch";
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  monthlySavings: number;
  reportUrl?: string;
  onEnsureReportUrl?: () => Promise<string | undefined>;
}

export function LeadCaptureCard({
  mode,
  currentMonthlySpend,
  optimizedMonthlySpend,
  monthlySavings,
  reportUrl,
  onEnsureReportUrl,
}: LeadCaptureCardProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlyLlmSpendBand, setMonthlyLlmSpendBand] = useState<SpendBand | "">(
    ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] =
    useState<LeadSubmitResponse | null>(null);

  const submittingRef = useRef(false);
  const isPriceWatch = mode === "price-watch";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) {
      return;
    }

    const validationError = validateLeadFormInput({
      email,
      companyName,
      role,
    });
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      let resolvedReportUrl = reportUrl;
      if (!resolvedReportUrl && onEnsureReportUrl) {
        try {
          resolvedReportUrl = await onEnsureReportUrl();
        } catch {
          // Do not invent a fake URL or block lead saving if report saving failed
          resolvedReportUrl = undefined;
        }
      }

      const response = await submitLead({
        email: email.trim(),
        companyName: companyName.trim() || undefined,
        role: role.trim() || undefined,
        monthlyLlmSpendBand: monthlyLlmSpendBand || undefined,
        monthlySavings,
        currentMonthlySpend,
        optimizedMonthlySpend,
        reportUrl: resolvedReportUrl,
        isPriceWatch,
      });
      setSubmissionResult(response);
    } catch (error) {
      if (error instanceof LeadApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          "Could not save your request right now. Please try again."
        );
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Card
      className={
        isPriceWatch
          ? "border-amber-300 bg-amber-50/70"
          : "border-border shadow-xs"
      }
    >
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {isPriceWatch ? (
              <Info
                className="size-5 shrink-0 text-amber-900"
                aria-hidden="true"
              />
            ) : (
              <Mail
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
            )}
            <CardTitle
              className={
                isPriceWatch ? "text-lg text-amber-950" : "text-lg font-semibold"
              }
            >
              {isPriceWatch
                ? "Your Current Setup Is Already Efficient"
                : "Save & Email Your Optimization Report"}
            </CardTitle>
          </div>
          <Badge variant="outline" className="bg-background text-[11px]">
            No login required
          </Badge>
        </div>
        <CardDescription
          className={isPriceWatch ? "text-amber-950/90" : "text-sm"}
        >
          {isPriceWatch ? (
            <>
              Total estimated savings are{" "}
              <span className="font-semibold">
                {formatCurrency(monthlySavings)}/mo
              </span>{" "}
              (under $50/month). We report this honestly rather than inventing
              artificial savings. Leave your email if you want us to notify you
              when model prices drop for your stack.
            </>
          ) : (
            "Enter your email to receive a summary of this cost report by email. Optional company, role, and spend-band fields help Meterline tailor future cost-reduction insights."
          )}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {submissionResult ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-background p-4 text-sm text-emerald-950"
          >
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold">
                {submissionResult.duplicate
                  ? "Already Registered"
                  : isPriceWatch
                    ? "Price-Drop Alert Saved"
                    : "Optimization Report Saved"}
              </p>
              <p className="text-xs text-muted-foreground">
                {submissionResult.message}
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor={`lead-email-${mode}`}
                  className={
                    isPriceWatch ? "text-xs font-semibold text-amber-950" : "text-xs font-semibold"
                  }
                >
                  Email Address <span className="text-destructive">*</span>
                </Label>
                <Input
                  id={`lead-email-${mode}`}
                  type="email"
                  required
                  placeholder="you@company.com"
                  value={email}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errorMessage)}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMessage(null);
                  }}
                  className="bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor={`lead-company-${mode}`}
                  className={
                    isPriceWatch ? "text-xs font-semibold text-amber-950" : "text-xs font-semibold"
                  }
                >
                  Company Name{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </Label>
                <Input
                  id={`lead-company-${mode}`}
                  type="text"
                  maxLength={120}
                  placeholder="e.g., Acme AI"
                  value={companyName}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    setErrorMessage(null);
                  }}
                  className="bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor={`lead-role-${mode}`}
                  className={
                    isPriceWatch ? "text-xs font-semibold text-amber-950" : "text-xs font-semibold"
                  }
                >
                  Role{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </Label>
                <Input
                  id={`lead-role-${mode}`}
                  type="text"
                  maxLength={80}
                  placeholder="e.g., Engineering Lead, Founder"
                  value={role}
                  disabled={isSubmitting}
                  onChange={(e) => {
                    setRole(e.target.value);
                    setErrorMessage(null);
                  }}
                  className="bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor={`lead-spend-band-${mode}`}
                  className={
                    isPriceWatch ? "text-xs font-semibold text-amber-950" : "text-xs font-semibold"
                  }
                >
                  Monthly LLM Spend Band{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </Label>
                <Select
                  value={monthlyLlmSpendBand}
                  disabled={isSubmitting}
                  onValueChange={(value) => {
                    setMonthlyLlmSpendBand(value as SpendBand);
                    setErrorMessage(null);
                  }}
                >
                  <SelectTrigger
                    id={`lead-spend-band-${mode}`}
                    className="bg-background"
                  >
                    <SelectValue placeholder="Select spend range" />
                  </SelectTrigger>
                  <SelectContent>
                    {SPEND_BAND_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive"
              >
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
              <p className="text-[11px] text-muted-foreground">
                Saved privately in our backend database—never shared or sold.
              </p>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Saving...</span>
                  </>
                ) : isPriceWatch ? (
                  <>
                    <Bell className="size-4" aria-hidden="true" />
                    <span>Tell me when prices drop for my stack</span>
                  </>
                ) : (
                  <>
                    <Mail className="size-4" aria-hidden="true" />
                    <span>Email My Optimization Report</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
