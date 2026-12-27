"use client";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState } from "@/components/admin/shared/states";
import { useApiQuery } from "@/hooks/admin/use-api-query";
import { analyticsApi } from "@/lib/api/analytics";

/** The mood and sleep limits the platform applies, as the API lists them. Read-only: a value changes in the API code. */
export function ClinicalRulesSection() {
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
            <TableHead>Rule</TableHead>
            <TableHead>Condition</TableHead>
            <TableHead>Used for</TableHead>
            <TableHead>State</TableHead>
            <TableHead>Clinical validation</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {q.data.data.map((rule) => (
            <TableRow key={rule.key}>
              <TableCell className="font-medium">{rule.label}</TableCell>
              <TableCell>{rule.condition}</TableCell>
              <TableCell>{rule.usedFor}</TableCell>
              <TableCell>
                <Badge tone={rule.active ? "info" : "neutral"}>{rule.active ? "Active" : "Inactive"}</Badge>
              </TableCell>
              <TableCell>
                <Badge tone={rule.validated ? "success" : "warning"}>{rule.validated ? "Validated" : "Non validé"}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
