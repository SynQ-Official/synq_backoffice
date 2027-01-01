"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/i18n/I18nProvider";
import { msg, type T } from "@/i18n/translate";
import { ApiError, errorText } from "@/lib/api/client";
import { refusalFor } from "@/lib/admin-refusals";
import { invalidateQueries } from "./use-api-query";

interface MutationOptions<TVars, TResult> {
  /** Toast shown on success (string or builder). Omit for silent success. */
  successMessage?: string | ((result: TResult, vars: TVars) => string);
  /** Resource names whose queries become stale on success. */
  invalidate?: string[];
  onSuccess?: (result: TResult, vars: TVars) => void;
  onError?: (error: ApiError, vars: TVars) => void;
  /** Override the error toast title; the backend message is kept as description. */
  errorTitle?: string;
}

export function describeApiError(error: ApiError, t: T): { title: string; description?: string } {
  const message = errorText(error.message, t);
  if (error.isNotImplemented) {
    return {
      title: t("Not available yet"),
      description: t("{message} No data was changed.", { message }),
    };
  }
  // No answer came: the change may be saved. Said plainly, so it is checked before it is sent a second time.
  if (error.outcomeUnknown) {
    return { title: t("Result not confirmed"), description: t("The change may or may not have been saved. Check the list before trying again.") };
  }
  const refusal = refusalFor(error.code, error.payload, t);
  if (refusal) return refusal;
  if (error.status === 400 && error.fieldErrors.length > 0) return { title: t("Nothing was saved"), description: t("Check the marked fields and try again.") };
  if (error.isConflict) return { title: t("Action no longer possible"), description: message };
  if (error.isForbidden) return { title: t("Not permitted"), description: message };
  return { title: t("Something went wrong"), description: message };
}

export function useApiMutation<TVars, TResult = unknown>(
  mutationFn: (vars: TVars) => Promise<TResult>,
  options: MutationOptions<TVars, TResult> = {},
) {
  const t = useT();
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  // One request at a time: a double click or a held Enter must not send the same change twice.
  const inFlight = useRef(false);
  const optionsRef = useRef(options);
  const fnRef = useRef(mutationFn);
  useEffect(() => {
    optionsRef.current = options;
    fnRef.current = mutationFn;
  });

  const mutate = useCallback(
    async (vars: TVars): Promise<TResult | undefined> => {
      if (inFlight.current) return undefined;
      inFlight.current = true;
      const opts = optionsRef.current;
      setPending(true);
      setError(null);
      try {
        const result = await fnRef.current(vars);
        if (opts.invalidate?.length) invalidateQueries(...opts.invalidate);
        if (opts.successMessage) {
          toast.success(typeof opts.successMessage === "function" ? opts.successMessage(result, vars) : opts.successMessage);
        }
        opts.onSuccess?.(result, vars);
        return result;
      } catch (caught) {
        const apiError = caught instanceof ApiError ? caught : new ApiError((caught as Error)?.message ?? msg("Unexpected error"), 0);
        setError(apiError);
        if (!apiError.isUnauthorized) {
          const { title, description } = describeApiError(apiError, t);
          const show = apiError.isNotImplemented ? toast.warning : toast.error;
          show(opts.errorTitle ?? title, { description });
        }
        opts.onError?.(apiError, vars);
        return undefined;
      } finally {
        inFlight.current = false;
        setPending(false);
      }
    },
    [t],
  );

  return { mutate, isPending, error, reset: () => setError(null) };
}
