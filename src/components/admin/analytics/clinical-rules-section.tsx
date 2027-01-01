"use client";

import { notificationText } from "@/lib/notification-text";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState } from "@/components/admin/shared/states";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { analyticsApi } from "@/lib/api/analytics";
import { useT } from "@/i18n/I18nProvider";

/** The mood and sleep limits the platform applies, as the API lists them. Read-only: a value changes in the API code. */
export function ClinicalRulesSection() {
  const t = useT();
  const q = useApiQuery(["analytics", "clinical-rules"], analyticsApi.clinicalRules);

  if (q.error) {
    return (
      <Card>
        <ErrorState error={q.error} onRetry={q.refetch} />
      </Card>
    );
  }
  if (!q.data) return <Skeleton className="h-40 w-full" />;

  return (
    <Card className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("Rule")}</TableHead>
            <TableHead>{t("Condition")}</TableHead>
            <TableHead>{t("Used for")}</TableHead>
            <TableHead>{t("State")}</TableHead>
            <TableHead>{t("Clinical validation")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {q.data.data.map((rule) => (
            <TableRow key={rule.key}>
              <TableCell className="font-medium">{notificationText(rule.label, t)}</TableCell>
              <TableCell>{notificationText(rule.condition, t)}</TableCell>
              <TableCell>{notificationText(rule.usedFor, t)}</TableCell>
              <TableCell>
                <Badge tone={rule.active ? "info" : "neutral"}>{rule.active ? t("Active") : t("Inactive")}</Badge>
              </TableCell>
              <TableCell>
                <Badge tone={rule.validated ? "success" : "warning"}>{rule.validated ? t("Validated") : t("Non validé")}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
