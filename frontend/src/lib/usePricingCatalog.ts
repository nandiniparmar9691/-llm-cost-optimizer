import { useCallback, useEffect, useState } from "react";
import {
  PricingApiError,
  buildVerifiedFallbackPricingResponse,
  fetchPricingCatalog,
  loadLastVerifiedPricingFromStorage,
  savePricingSnapshotToStorage,
} from "@/lib/pricingApi";
import type { PricingApiResponse, ProviderCatalogEntry } from "@/types/pricing";

export interface UsePricingCatalogResult {
  pricingData: PricingApiResponse | null;
  providers: readonly ProviderCatalogEntry[];
  isLoading: boolean;
  error: string | null;
  isUsingFallback: boolean;
  isStale: boolean;
  staleReason: string | null;
  reload: () => void;
}

export function usePricingCatalog(): UsePricingCatalogResult {
  const [pricingData, setPricingData] = useState<PricingApiResponse | null>(() =>
    loadLastVerifiedPricingFromStorage()
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isUsingFallback, setIsUsingFallback] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const reload = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadNonce((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchPricingCatalog()
      .then((data) => {
        if (cancelled) return;
        savePricingSnapshotToStorage(data);
        setPricingData(data);
        setError(null);
        setIsUsingFallback(false);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof PricingApiError
            ? err.message
            : "Could not reach the backend pricing API. Using last available verified pricing data.";

        const cached = loadLastVerifiedPricingFromStorage();
        if (cached) {
          setPricingData({
            ...cached,
            stale: true,
            metadata: {
              ...cached.metadata,
              stale: true,
              staleReason: message,
            },
          });
        } else {
          setPricingData(buildVerifiedFallbackPricingResponse(message));
        }
        setError(message);
        setIsUsingFallback(true);
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  const providers = pricingData?.providers ?? [];
  const isStale = Boolean(pricingData?.stale || isUsingFallback);
  const staleReason =
    error ?? pricingData?.metadata.staleReason ?? null;

  return {
    pricingData,
    providers,
    isLoading,
    error,
    isUsingFallback,
    isStale,
    staleReason,
    reload,
  };
}
