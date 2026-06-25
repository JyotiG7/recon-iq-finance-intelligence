import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileDown, Mail, Loader2, CheckCircle2 } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const SECURITY_EMAIL = "security@ficxit.com";

const schema = z.object({
  legalEntity: z.string().trim().min(2, "Required").max(160),
  registrationNumber: z.string().trim().max(80).optional().or(z.literal("")),
  address: z.string().trim().min(5, "Required").max(400),
  jurisdiction: z.string().trim().min(2, "Required").max(120),
  contactName: z.string().trim().min(2, "Required").max(120),
  contactTitle: z.string().trim().max(120).optional().or(z.literal("")),
  contactEmail: z.string().trim().email("Invalid email").max(254),
  workspaceId: z.string().trim().max(120).optional().or(z.literal("")),
  effectiveDate: z.string().trim().min(4, "Required"),
  signatureMethod: z.enum(["docusign", "pdf-esign", "wet-ink"]),
  dataCategories: z.string().trim().max(800).optional().or(z.literal("")),
  subprocessorScope: z.enum(["standard", "eu-only", "custom"]),
  notes: z.string().trim().max(1500).optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

const signatureLabels: Record<FormValues["signatureMethod"], string> = {
  docusign: "DocuSign",
  "pdf-esign": "PDF e-signature",
  "wet-ink": "Wet ink / printed",
};
const scopeLabels: Record<FormValues["subprocessorScope"], string> = {
  standard: "Standard sub-processor list",
  "eu-only": "EU-only sub-processors required",
  custom: "Custom sub-processor restrictions (see notes)",
};

function buildPdf(v: FormValues): { blob: Blob; filename: string } {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 56;
  let y = margin;

  // Header bar
  doc.setFillColor(17, 24, 39);
  doc.rect(0, 0, pageW, 88, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("ReconIQ — Data Processing Agreement", margin, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Customer Particulars & Signature Cover", margin, 62);
  doc.text(`Generated ${new Date().toISOString().slice(0, 10)}`, pageW - margin, 62, { align: "right" });

  y = 120;
  doc.setTextColor(20, 20, 20);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Notice", margin, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const noticeLines = doc.splitTextToSize(
    "This cover sheet records the Customer particulars supplied via the ReconIQ Security page. It is intended to be paired with the ReconIQ DPA template (dpa.pdf) and returned to security@ficxit.com for FICXIT countersignature. Until countersigned by FICXIT, this document is a request — not an executed agreement.",
    pageW - margin * 2,
  );
  doc.text(noticeLines, margin, y);
  y += noticeLines.length * 12 + 8;

  autoTable(doc, {
    startY: y,
    head: [["Party / particular", "Value"]],
    body: [
      ["Customer legal entity", v.legalEntity],
      ["Registration / company no.", v.registrationNumber || "—"],
      ["Registered address", v.address],
      ["Governing jurisdiction", v.jurisdiction],
      ["Primary contact", `${v.contactName}${v.contactTitle ? `, ${v.contactTitle}` : ""}`],
      ["Contact email", v.contactEmail],
      ["ReconIQ workspace / org id", v.workspaceId || "—"],
      ["Requested effective date", v.effectiveDate],
      ["Signature method", signatureLabels[v.signatureMethod]],
      ["Sub-processor scope", scopeLabels[v.subprocessorScope]],
      ["Personal data categories (Annex A)", v.dataCategories || "As per ReconIQ DPA Annex A (default)"],
      ["Additional notes / redlines", v.notes || "None supplied"],
    ],
    styles: { fontSize: 9.5, cellPadding: 6, valign: "top" },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    columnStyles: { 0: { cellWidth: 200, fontStyle: "bold" }, 1: { cellWidth: "auto" } },
    margin: { left: margin, right: margin },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 24;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Processor (FICXIT)", margin, y);
  doc.text("Customer", pageW / 2 + 10, y);
  y += 8;
  doc.setLineWidth(0.5);
  doc.setDrawColor(180, 180, 180);

  const sigBlock = (x: number) => {
    let yy = y + 36;
    doc.line(x, yy, x + 220, yy);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Signature", x, yy + 12);
    yy += 44;
    doc.line(x, yy, x + 220, yy);
    doc.text("Name & title", x, yy + 12);
    yy += 44;
    doc.line(x, yy, x + 220, yy);
    doc.text("Date", x, yy + 12);
  };
  sigBlock(margin);
  sigBlock(pageW / 2 + 10);

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text(
    "FICXIT • security@ficxit.com • Template only until countersigned by FICXIT.",
    margin,
    doc.internal.pageSize.getHeight() - 24,
  );

  const safe = v.legalEntity.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "Customer";
  return { blob: doc.output("blob"), filename: `ReconIQ-DPA-Particulars-${safe}.pdf` };
}

function buildMailto(v: FormValues, filename: string) {
  const subject = `Countersigned DPA request — ${v.legalEntity}`;
  const body = [
    "Hi ReconIQ Security Team,",
    "",
    `Please find attached our completed DPA particulars (${filename}) for countersignature.`,
    "",
    `Customer legal entity: ${v.legalEntity}`,
    v.registrationNumber ? `Registration no.: ${v.registrationNumber}` : null,
    `Registered address: ${v.address}`,
    `Governing jurisdiction: ${v.jurisdiction}`,
    `Primary contact: ${v.contactName}${v.contactTitle ? `, ${v.contactTitle}` : ""}`,
    `Contact email: ${v.contactEmail}`,
    v.workspaceId ? `Workspace / org id: ${v.workspaceId}` : null,
    `Requested effective date: ${v.effectiveDate}`,
    `Signature method: ${signatureLabels[v.signatureMethod]}`,
    `Sub-processor scope: ${scopeLabels[v.subprocessorScope]}`,
    v.dataCategories ? `Personal data categories: ${v.dataCategories}` : null,
    v.notes ? `Notes / redlines: ${v.notes}` : null,
    "",
    "Please attach the generated PDF (downloaded automatically) before sending, then return the countersigned copy to this email address.",
    "",
    "Thanks,",
    v.contactName,
  ]
    .filter(Boolean)
    .join("\n");
  return `mailto:${SECURITY_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

type Props = { trigger: React.ReactNode };

export function DPARequestDialog({ trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ filename: string; mailto: string } | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      legalEntity: "",
      registrationNumber: "",
      address: "",
      jurisdiction: "",
      contactName: "",
      contactTitle: "",
      contactEmail: "",
      workspaceId: "",
      effectiveDate: new Date().toISOString().slice(0, 10),
      signatureMethod: "docusign",
      subprocessorScope: "standard",
      dataCategories: "",
      notes: "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      setSubmitting(true);
      const { blob, filename } = buildPdf(values);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      const mailto = buildMailto(values, filename);
      setDone({ filename, mailto });
      toast.success("DPA particulars PDF generated", {
        description: "Attach the downloaded PDF to your email before sending.",
      });
    } catch (e) {
      toast.error("Could not generate the PDF. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setDone(null);
      form.reset();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Request countersigned DPA</DialogTitle>
          <DialogDescription>
            Provide your company particulars. We'll generate a tailored DPA cover (PDF) for you to attach, then open a prefilled
            email to {SECURITY_EMAIL}.
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-border bg-surface-1 p-4 flex items-start gap-3">
              <CheckCircle2 className="size-5 text-primary mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-foreground">PDF generated and downloaded</p>
                <p className="text-muted-foreground mt-1">
                  <span className="font-mono text-xs">{done.filename}</span> is now in your downloads folder. Click below to open
                  your email client with a prefilled message — then attach the PDF before sending.
                </p>
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button variant="outline" onClick={() => setDone(null)}>
                Edit details
              </Button>
              <Button asChild>
                <a href={done.mailto}>
                  <Mail className="size-4 mr-2" />
                  Open email to {SECURITY_EMAIL}
                </a>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="legalEntity"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Legal entity name *</FormLabel>
                      <FormControl><Input placeholder="Acme Holdings Ltd." {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="registrationNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Registration number</FormLabel>
                      <FormControl><Input placeholder="e.g. 12345678" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="jurisdiction"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Governing jurisdiction *</FormLabel>
                      <FormControl><Input placeholder="England & Wales" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Registered address *</FormLabel>
                      <FormControl><Textarea rows={2} placeholder="Street, city, postcode, country" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Primary contact *</FormLabel>
                      <FormControl><Input placeholder="Jane Doe" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactTitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl><Input placeholder="DPO / Head of Legal" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact email *</FormLabel>
                      <FormControl><Input type="email" placeholder="jane@acme.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="workspaceId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ReconIQ workspace / org id</FormLabel>
                      <FormControl><Input placeholder="Optional" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="effectiveDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Requested effective date *</FormLabel>
                      <FormControl><Input type="date" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="signatureMethod"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Signature method *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="docusign">DocuSign</SelectItem>
                          <SelectItem value="pdf-esign">PDF e-signature</SelectItem>
                          <SelectItem value="wet-ink">Wet ink / printed</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="subprocessorScope"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Sub-processor scope *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="standard">Standard sub-processor list</SelectItem>
                          <SelectItem value="eu-only">EU-only sub-processors required</SelectItem>
                          <SelectItem value="custom">Custom restrictions (describe in notes)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="dataCategories"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Personal data categories (Annex A)</FormLabel>
                      <FormControl>
                        <Textarea rows={2} placeholder="e.g. finance staff contact details, transaction metadata" {...field} />
                      </FormControl>
                      <FormDescription>Leave blank to use the ReconIQ DPA Annex A defaults.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Notes / redlines</FormLabel>
                      <FormControl><Textarea rows={3} placeholder="Optional" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? <Loader2 className="size-4 mr-2 animate-spin" /> : <FileDown className="size-4 mr-2" />}
                  Generate PDF & continue
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
