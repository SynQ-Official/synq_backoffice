import { msg, type T } from "../i18n/translate.ts";

/** Fixed texts the API writes for administrators; their French is in the dictionary. */
export const API_TEXTS = [
  msg("A clinician licence expired"), msg("A clinician licence expired and their access is closed. Check coverage for their patients."),
  msg("Alert with no clinician"), msg("An alert has no clinician any more. Open the alert queue now."),
  msg("Overdue alerts have no clinician who can take them now. Open the alert queue now."),
  msg("An alert needs a clinician and none can take it right now. Open the alert queue now."),
  msg("An alert was left unresolved and no clinician can take it now. Open the alert queue now."),
  msg("Earlier crises are still open"), msg("Response time exceeded: earlier crises still open"),
  msg("Crisis with no clinician"), msg("A crisis has no clinician any more. Open Crisis events now."), msg("A crisis reached no clinician. Open Crisis events now."),
  msg("A patient closed their account during a crisis"),
  msg("Stored journal text cannot be decrypted"), msg("Some stored journal text cannot be read or screened. Check the encryption keys on the server."),
  msg("Alert e-mail not delivered"), msg("An alert e-mail could not be delivered. Check the queue and contact the recipient."),
  msg("Assignment accepted by the clinician"), msg("Assignment declined by the clinician"), msg("Care relationship started"),
  msg("Confirm who follows a patient"), msg("Patient without a primary clinician"), msg("Patients left without a clinician"), msg("New clinic access request"),
  // System health
  msg("Journal engine"), msg("Check-in engine"), msg("Spark engine"), msg("Recommend engine"), msg("Mira (orientation)"), msg("Cache (in-memory)"),
  msg("slow"), msg("slow to answer"), msg("reachable but not ready (model still loading?)"), msg("circuit breaker open: calls are being refused"),
  // Clinical rules
  msg("Low mood"), msg("Short sleep"), msg("Sleep safety floor"), msg("Mood safety floor"), msg("Little sleep, high energy"), msg("Calm Spark tasks"),
  msg("Parent evening tip"), msg("Drift alert"), msg("Missed check-ins"), msg("High anxiety"),
  msg("Drift score, mood band, patient flag"), msg("Weekly report, patient flag"), msg("Safety alert"), msg("Weekly report"), msg("Family space"),
  msg("Clinician alert"), msg("Nothing: no rule reads it"), msg("no value defined"),
  // Lumina rules (synq_backend lumina.rules.ts)
  msg("Unresolved crisis / high-risk journal alert or active crisis in the last 72 h: no recommendation, SOS first."),
  msg("Clinical snapshot risk HIGH or CRITICAL: no recommendation, SOS first."),
  msg("Psychosis track: only activities a clinician assigned are eligible."),
  msg("Short or shrinking sleep favours sleep activities."),
  msg("Low mood favours grounding and gentle movement."),
  msg("Low focus favours short focus activities."),
  msg("Bipolar track with elevated energy favours calming and sleep routine."),
  msg("Few Spark tasks completed favours a focus sprint or a short walk."),
  msg("Patient usefulness ratings reorder eligible activities (weight bounded 0.5-1.5)."),
  msg("Sleep question acknowledges recent shorter sleep."),
  msg("Bipolar / psychosis tracks: sleep question framed as routine."),
  msg("Bipolar track: energy question notices elevated energy."),
  msg("Energy question acknowledges low energy."),
  msg("Mood question acknowledges harder days."),
  msg("Focus question acknowledges low focus / unfinished tasks."),
  msg("ADHD track: focus question framed around attention."),
  msg("Introduction adapted to morning / afternoon / evening."),
];

/** Texts with a variable part: English pattern, French with $1… */
const PATTERNS: Array<[RegExp, string]> = [
  [/^(\d+) alert e-mails could not be delivered since (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) UTC\. Check the queue and contact the recipients\.$/, "$1 e-mails d’alerte n’ont pas pu être délivrés depuis le $2 (UTC). Vérifiez la file et contactez les destinataires."],
  [/^Patient (.+) closed their account while a crisis is open\. Their contact details stay on the alert until it is handled\.$/, "Le patient $1 a fermé son compte alors qu’une crise est ouverte. Ses coordonnées restent sur l’alerte jusqu’à son traitement."],
  [/^Patient (.+) closed their account while a crisis is open\. No clinician holds it: their contact details are on the patient's page until it is handled\.$/, "Le patient $1 a fermé son compte alors qu’une crise est ouverte. Aucun clinicien ne la prend en charge : ses coordonnées sont sur la fiche du patient jusqu’à son traitement."],
  [/^(.+) asked for access to SynQ\.$/, "$1 a demandé l’accès à SynQ."],
  [/^(.+) was accepted\. Waiting for the patient's consent\.$/, "$1 : demande acceptée. En attente du consentement du patient."],
  [/^(.+) needs another clinician\. Reason: ([\s\S]*)$/, "$1 a besoin d’un autre clinicien. Motif : $2"],
  [/^(.+) gave their consent: the follow-up is now active\.$/, "$1 a donné son consentement : le suivi est actif."],
  [/^(.+) no longer has a primary clinician\. Assign one so their alerts reach someone\.$/, "$1 n’a plus de clinicien référent. Désignez-en un pour que ses alertes arrivent à quelqu’un."],
  [/^The new clinician of (.+) is unavailable and the previous one follows them again\. Confirm who follows this patient\.$/, "Le nouveau clinicien de $1 est indisponible et le précédent assure de nouveau son suivi. Confirmez qui suit ce patient."],
  [/^(.+) is unavailable and 1 active patient has no cover\. Book cover or reassign\.$/, "$1 est indisponible et 1 patient actif n’a pas de remplaçant. Prévoyez un remplacement ou réaffectez."],
  [/^(.+) is unavailable and (\d+) active patients have no cover\. Book cover or reassign\.$/, "$1 est indisponible et $2 patients actifs n’ont pas de remplaçant. Prévoyez un remplacement ou réaffectez."],
  [/^(\d+) crisis event\(s\) opened before the update are still open\. Open Crisis events now\.$/, "$1 crise(s) ouverte(s) avant la mise à jour sont toujours ouvertes. Ouvrez maintenant les crises."],
  [/^(\d+) crisis event\(s\) pending for more than (\d+) minutes$/, "$1 crise(s) en attente depuis plus de $2 minutes"],
  [/^(\d+) open clinical alert\(s\) have no clinician to receive them$/, "$1 alerte(s) clinique(s) ouverte(s) sans clinicien pour les recevoir"],
  [/^Model drift detected: > ([\d.]+)% of Mira sessions and journal analyses in crisis over 7 days$/, "Dérive détectée : plus de $1 % des sessions Mira et des analyses du journal en crise sur 7 jours."],
  [/^A crisis about patient (.+) was escalated to you\.$/, "Une crise du patient $1 vous a été transmise."],
  [/^A clinical alert for patient (.+) was assigned to you\.$/, "Une alerte clinique du patient $1 vous a été attribuée."],
  [/^(\d+) clinical alert\(s\) past their SLA$/, "$1 alerte(s) clinique(s) au-delà du délai"],
  [/^(\d+) patient request\(s\) unanswered by the clinician for over (\d+)h$/, "$1 demande(s) de patient sans réponse du clinicien depuis plus de $2 h"],
  [/^(\d+) journal analysis\(es\) pending for over (\d+) minutes$/, "$1 analyse(s) du journal en attente depuis plus de $2 minutes"],
  [/^(\d+) weekly report\(s\) unacknowledged for over (\d+)h$/, "$1 rapport(s) hebdomadaire(s) sans accusé de réception depuis plus de $2 h"],
  [/^([\d.]+)% of journal analyses failed in the last 24h$/, "$1 % des analyses du journal ont échoué au cours des dernières 24 h"],
  [/^([\d.]+)% of Mira sessions were blocked in the last 24h$/, "$1 % des sessions Mira ont été bloquées au cours des dernières 24 h"],
  [/^([\d.]+)% of API requests returned 5xx since startup$/, "$1 % des requêtes de l’API ont renvoyé une erreur 5xx depuis le démarrage"],
  [/^contract mismatch \(expects (.+), reports (.+)\)$/, "contrat différent (attendu $1, annoncé $2)"],
  [/^(\w+) contract mismatch: backend expects (.+), service reports (.+)$/, "$1 : contrat différent, le backend attend $2, le service annonce $3"],
  [/^average ([≤<]) (.+)$/, "moyenne $1 $2"],
  [/^([<≤] .+), 2 days in a row \(a clinician may raise to (.+)\)$/, "$1, 2 jours de suite (un clinicien peut relever à $2)"],
  [/^(< .+ h) with energy ≥ (\d+)$/, "$1 avec une énergie ≥ $2"],
  [/^score ≥ (.+) \(critical ≥ (.+)\)$/, "score ≥ $1 (critique ≥ $2)"],
];

/** A text sent by the API, in the reader's language; anything unknown (names, typed messages) stays as sent. */
export function notificationText(text: string | null | undefined, t: T): string {
  if (!text) return "";
  if (t.locale !== "fr") return text;
  const known = t(text);
  if (known !== text) return known;
  const found = PATTERNS.find(([pattern]) => pattern.test(text));
  return found ? text.replace(found[0], found[1]) : text;
}

/** An issue of the system page: "<component> is down: <detail>", or any text notificationText knows. Never used on typed messages. */
export function healthText(text: string, t: T): string {
  if (t.locale !== "fr") return text;
  const down = /^(.+?) is (down|degraded)(?:: ([\s\S]*))?$/.exec(text);
  if (down) {
    const [, label, state, detail] = down;
    return `${t(label)} : ${state === "down" ? "hors service" : "dégradé"}${detail ? ` (${notificationText(detail, t)})` : ""}`;
  }
  return notificationText(text, t);
}
