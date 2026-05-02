import { useState, useRef, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetMe, useListProducts, useExtractRx, useSubmitPortalCase, getListCasesQueryKey, RxExtraction } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Upload, FileText, CheckCircle2, ArrowRight, Wand2, AlertCircle, X, ChevronRight } from "lucide-react";

export function PortalCaseSubmit() {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/portal/login");
      else if (me.role !== "dentist") setLocation("/");
    }
  }, [me, isMeLoading, setLocation]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [rawText, setRawText] = useState("");
  
  const extractRx = useExtractRx();
  const submitCase = useSubmitPortalCase();
  const { data: products } = useListProducts();

  const [extractionResult, setExtractionResult] = useState<RxExtraction | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        setImagePreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleExtract = async () => {
    if (!imagePreview && !rawText.trim()) {
      toast({ title: "Please provide an image or text notes", variant: "destructive" });
      return;
    }

    setStep(2);

    try {
      const result = await extractRx.mutateAsync({
        data: {
          imageDataUrl: imagePreview || null,
          rawText: rawText || null,
        }
      });
      
      setExtractionResult(result);
      
      // Auto-fill the form with extracted data
      setTimeout(() => {
        setStep(3);
      }, 1500); // Small delay to show the "magic" happening
      
    } catch (error) {
      const description = error instanceof Error ? error.message : "Failed to extract prescription details";
      toast({ title: "Extraction failed", description, variant: "destructive" });
      setStep(1);
    }
  };

  const formSchema = z.object({
    patientInitials: z.string().min(1, "Initials are required"),
    patientDob: z.string().optional(),
    productId: z.string().min(1, "Product is required"),
    dueDate: z.string().min(1, "Due date is required"),
    priority: z.string().min(1, "Priority is required"),
    notes: z.string().optional(),
    cadFileUrl: z.string().optional(),
    toothNumber: z.string().optional(),
    shade: z.string().optional(),
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      patientInitials: "",
      patientDob: "",
      productId: "",
      dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      priority: "standard",
      notes: "",
      cadFileUrl: "",
      toothNumber: "",
      shade: "",
    }
  });

  useEffect(() => {
    if (extractionResult) {
      form.setValue("patientInitials", extractionResult.patientInitials || "");
      if (extractionResult.dueDate) form.setValue("dueDate", extractionResult.dueDate.split('T')[0]);
      
      if (extractionResult.teeth && extractionResult.teeth.length > 0) {
        form.setValue("toothNumber", extractionResult.teeth[0].toothNumberFdi.toString());
      }
      const sSys = extractionResult.shadeSystem || "";
      const sCode = extractionResult.shadeCode || "";
      const shadeStr = `${sSys} ${sCode}`.trim();
      if (shadeStr) form.setValue("shade", shadeStr);

      // Try to match product by suggestion text
      const guessSrc = extractionResult.teeth?.[0]?.productSuggestion || extractionResult.teeth?.[0]?.restorationType || "";
      if (guessSrc && products) {
        const guess = guessSrc.toLowerCase();
        const match = products.find(p => p.name.toLowerCase().includes(guess) || guess.includes(p.name.toLowerCase()));
        if (match) form.setValue("productId", match.id.toString());
      }
    }
  }, [extractionResult, form, products]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const teeth = [];
    if (values.toothNumber) {
      teeth.push({
        toothNumberFdi: parseInt(values.toothNumber),
        restorationType: "Crown",
      });
    }

    const shadeParts = values.shade?.trim().split(/\s+/) || [];
    const shadeSystem = shadeParts.length > 1 ? shadeParts[0] : "VITA";
    const shadeCode = shadeParts.length > 1 ? shadeParts.slice(1).join(" ") : (shadeParts[0] || "A2");

    submitCase.mutate({
      data: {
        productId: parseInt(values.productId),
        patientInitials: values.patientInitials,
        patientDob: values.patientDob || null,
        dueDate: new Date(values.dueDate).toISOString(),
        priority: values.priority,
        notes: values.notes || null,
        teeth,
        shadeSystem,
        shadeCode,
        rxImageDataUrl: imagePreview || null,
        rxRawText: rawText || null,
        dentistCadUrl: values.cadFileUrl || null,
        prescription: extractionResult ? {
          confidence: extractionResult.confidence,
          missingFields: extractionResult.missingFields,
          ambiguities: extractionResult.ambiguities,
          clarificationDraft: extractionResult.suggestedClarificationDraft || null,
        } : undefined,
      }
    }, {
      onSuccess: (newCase) => {
        queryClient.invalidateQueries({ queryKey: getListCasesQueryKey() });
        toast({ title: "Case submitted successfully" });
        setLocation(`/portal/cases/${newCase.id}`);
      },
      onError: (error) => {
        const description = error instanceof Error ? error.message : "Failed to submit case";
        toast({ title: "Submission failed", description, variant: "destructive" });
      }
    });
  };

  if (isMeLoading || !me || me.role !== "dentist") return null;

  return (
    <div
      className="min-h-screen w-full bg-cover bg-center bg-no-repeat md:bg-fixed"
      style={{ backgroundImage: "url('/landing-bg.jpg')" }}
    >
      <div className="min-h-screen w-full bg-gradient-to-b from-white/40 via-white/10 to-white/0">
        <div className="max-w-4xl mx-auto pt-10 pb-16 px-4 md:px-6 animate-in fade-in duration-500">
          <div className="mb-8 text-center">
            <div className="inline-flex items-center gap-2 mb-4 px-3 py-1 rounded-full bg-white/70 backdrop-blur-sm border border-primary/20 text-xs font-semibold text-primary tracking-wide uppercase shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              Precision Dental Lab — Dentist Portal
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-3 text-foreground drop-shadow-sm">
              Submit a New Case
            </h1>
            <p className="text-lg md:text-xl text-foreground/70 max-w-2xl mx-auto">
              Upload your prescription and let our AI do the data entry.
            </p>
          </div>

          <div className="flex justify-center mb-8 relative">
            <div className="absolute top-1/2 left-0 w-full h-0.5 bg-primary/15 -z-10 -translate-y-1/2" />
            <div className="flex justify-between w-full max-w-sm">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg border-4 transition-colors duration-500 shadow-sm ${step >= 1 ? 'border-primary text-primary bg-white' : 'border-primary/20 text-muted-foreground bg-white/70'}`}>1</div>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg border-4 transition-colors duration-500 shadow-sm ${step >= 2 ? 'border-primary text-primary bg-white' : 'border-primary/20 text-muted-foreground bg-white/70'}`}>2</div>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg border-4 transition-colors duration-500 shadow-sm ${step >= 3 ? 'border-primary text-primary bg-white' : 'border-primary/20 text-muted-foreground bg-white/70'}`}>3</div>
            </div>
          </div>

      {step === 1 && (
        <Card className="border border-white/60 shadow-xl shadow-primary/10 bg-white/85 backdrop-blur-md animate-in slide-in-from-bottom-8 duration-500 fade-in">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-2xl">Upload Prescription</CardTitle>
            <CardDescription className="text-base">Take a photo of your paper Rx, or paste your clinical notes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-sm font-semibold flex items-center gap-2">
                  <Upload className="w-4 h-4" /> Upload Rx Photo
                </label>
                <div 
                  className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${imagePreview ? 'border-primary bg-primary/5' : 'border-muted-foreground/20 hover:border-primary/50 hover:bg-muted/30'} h-[250px] relative overflow-hidden`}
                  onClick={() => document.getElementById('rx-upload')?.click()}
                >
                  <input id="rx-upload" type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  
                  {imagePreview ? (
                    <>
                      <img src={imagePreview} alt="Rx Preview" className="absolute inset-0 w-full h-full object-contain p-2 opacity-30" />
                      <CheckCircle2 className="w-12 h-12 text-primary mb-3 relative z-10 drop-shadow-md" />
                      <p className="font-medium relative z-10 text-primary drop-shadow-md">Image Selected</p>
                      <p className="text-xs text-muted-foreground mt-1 relative z-10">Click to change</p>
                    </>
                  ) : (
                    <>
                      <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                        <Upload className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <p className="font-medium">Click to browse</p>
                      <p className="text-xs text-muted-foreground mt-1">PNG, JPG, PDF up to 10MB</p>
                    </>
                  )}
                </div>
              </div>
              
              <div className="space-y-3">
                <label className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="w-4 h-4" /> Or Paste Notes
                </label>
                <Textarea 
                  className="h-[250px] resize-none text-base p-4 focus-visible:ring-primary/20" 
                  placeholder="Patient requires a full contour zirconia crown on tooth #14. Shade A2. Please ensure light occlusal contacts. Need this back by next Friday."
                  value={rawText}
                  onChange={e => setRawText(e.target.value)}
                />
              </div>
            </div>
            
            <div className="flex justify-center pt-4">
              <Button 
                size="lg" 
                className="w-full md:w-auto px-12 h-14 text-lg rounded-full shadow-lg hover:shadow-xl transition-all"
                onClick={handleExtract}
                disabled={!imagePreview && !rawText.trim()}
              >
                <Wand2 className="mr-2 h-5 w-5" /> Extract with AI
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card className="border-0 shadow-none bg-white/60 backdrop-blur-sm rounded-2xl animate-in zoom-in-95 duration-500">
          <CardContent className="flex flex-col items-center justify-center py-20">
            <div className="relative w-24 h-24 mb-8">
              <div className="absolute inset-0 border-4 border-primary/20 rounded-full animate-[spin_3s_linear_infinite]" />
              <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-[spin_1s_linear_infinite]" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Wand2 className="w-8 h-8 text-primary animate-pulse" />
              </div>
            </div>
            <h2 className="text-2xl font-bold mb-2">Analyzing Prescription...</h2>
            <p className="text-muted-foreground text-center max-w-md">Our AI is reading the clinical notes, extracting tooth numbers, shades, and product requirements.</p>
            
            <div className="w-full max-w-md mt-12 space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-4/6" />
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <div className="space-y-8 animate-in slide-in-from-bottom-8 duration-700 fade-in">
          {extractionResult && (
            <div className="bg-white/85 backdrop-blur-md border border-primary/20 shadow-lg shadow-primary/10 rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                <Wand2 className="w-32 h-32" />
              </div>
              <div className="relative z-10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <Wand2 className="w-5 h-5 text-primary" /> AI Extraction Complete
                  </h2>
                  <Badge variant={extractionResult.confidence > 0.8 ? "secondary" : "outline"} className={`text-sm py-1 px-3 ${extractionResult.confidence > 0.8 ? 'bg-primary/20 text-primary' : 'bg-amber-100 text-amber-800 border-amber-200'}`}>
                    {(extractionResult.confidence * 100).toFixed(0)}% Confidence
                  </Badge>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                  {extractionResult.patientInitials && (
                    <div className="bg-background rounded-lg p-3 border shadow-sm animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: '100ms', animationFillMode: 'backwards' }}>
                      <div className="text-xs text-muted-foreground mb-1 uppercase tracking-wider font-semibold">Patient</div>
                      <div className="font-bold text-lg">{extractionResult.patientInitials}</div>
                    </div>
                  )}
                  {extractionResult.teeth?.[0] && (
                    <div className="bg-background rounded-lg p-3 border shadow-sm animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: '200ms', animationFillMode: 'backwards' }}>
                      <div className="text-xs text-muted-foreground mb-1 uppercase tracking-wider font-semibold">Tooth</div>
                      <div className="font-bold text-lg">#{extractionResult.teeth[0].toothNumberFdi}</div>
                    </div>
                  )}
                  {extractionResult.shadeCode && (
                    <div className="bg-background rounded-lg p-3 border shadow-sm animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: '300ms', animationFillMode: 'backwards' }}>
                      <div className="text-xs text-muted-foreground mb-1 uppercase tracking-wider font-semibold">Shade</div>
                      <div className="font-bold text-lg">{extractionResult.shadeSystem} {extractionResult.shadeCode}</div>
                    </div>
                  )}
                  {extractionResult.teeth?.[0]?.productSuggestion && (
                    <div className="bg-background rounded-lg p-3 border shadow-sm animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: '400ms', animationFillMode: 'backwards' }}>
                      <div className="text-xs text-muted-foreground mb-1 uppercase tracking-wider font-semibold">Product</div>
                      <div className="font-bold text-lg truncate" title={extractionResult.teeth[0].productSuggestion}>{extractionResult.teeth[0].productSuggestion}</div>
                    </div>
                  )}
                </div>

                {(extractionResult.missingFields.length > 0 || extractionResult.ambiguities.length > 0) && (
                  <div className="mt-6 space-y-3 animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: '600ms', animationFillMode: 'backwards' }}>
                    {extractionResult.missingFields.length > 0 && (
                      <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-900">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-amber-800">Missing Information</p>
                          <p className="text-sm mt-1">Please provide: {extractionResult.missingFields.join(", ")}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          <Card className="border border-white/60 shadow-xl shadow-primary/10 bg-white/90 backdrop-blur-md">
            <CardHeader>
              <CardTitle>Review & Confirm</CardTitle>
              <CardDescription>Please verify the extracted details and fill in any missing information before submitting.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-muted/20 rounded-xl border">
                    <div className="col-span-1 md:col-span-2 pb-2 border-b font-semibold text-lg flex items-center gap-2">
                      <span className="bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center text-xs">1</span>
                      Patient Details
                    </div>
                    
                    <FormField control={form.control} name="patientInitials" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Patient Initials</FormLabel>
                        <FormControl><Input placeholder="e.g. JD" {...field} className="bg-background" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="patientDob" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Patient DOB (Optional)</FormLabel>
                        <FormControl><Input type="date" {...field} className="bg-background" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-muted/20 rounded-xl border">
                    <div className="col-span-1 md:col-span-2 pb-2 border-b font-semibold text-lg flex items-center gap-2">
                      <span className="bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center text-xs">2</span>
                      Restoration Requirements
                    </div>

                    <FormField control={form.control} name="productId" render={({ field }) => (
                      <FormItem className="col-span-1 md:col-span-2">
                        <FormLabel>Product / Material</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="bg-background h-12 text-base">
                              <SelectValue placeholder="Select a product" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {products?.map(p => (
                              <SelectItem key={p.id} value={p.id.toString()} className="py-3">
                                <div className="font-medium">{p.name}</div>
                                <div className="text-xs text-muted-foreground">{p.category} • {p.material}</div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="toothNumber" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tooth Number (FDI)</FormLabel>
                        <FormControl><Input placeholder="e.g. 14" {...field} className="bg-background" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="shade" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Shade</FormLabel>
                        <FormControl><Input placeholder="e.g. VITA A2" {...field} className="bg-background" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-muted/20 rounded-xl border">
                    <div className="col-span-1 md:col-span-2 pb-2 border-b font-semibold text-lg flex items-center gap-2">
                      <span className="bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center text-xs">3</span>
                      Logistics
                    </div>

                    <FormField control={form.control} name="dueDate" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Due Date</FormLabel>
                        <FormControl><Input type="date" {...field} className="bg-background" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="priority" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Priority</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="bg-background">
                              <SelectValue placeholder="Select priority" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="standard">Standard (7-10 days)</SelectItem>
                            <SelectItem value="rush">Rush (3-5 days)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="cadFileUrl" render={({ field }) => (
                      <FormItem className="col-span-1 md:col-span-2">
                        <FormLabel>Digital Impression Link (Optional)</FormLabel>
                        <FormControl><Input placeholder="https://..." {...field} className="bg-background" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form.control} name="notes" render={({ field }) => (
                      <FormItem className="col-span-1 md:col-span-2">
                        <FormLabel>Special Instructions</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Any specific design preferences or instructions for the technician..." className="bg-background min-h-[100px] resize-none" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className="flex flex-col sm:flex-row justify-end gap-4 pt-4 border-t">
                    <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)} className="order-2 sm:order-1">
                      Start Over
                    </Button>
                    <Button type="submit" size="lg" className="order-1 sm:order-2 px-10 text-lg rounded-full" disabled={submitCase.isPending}>
                      {submitCase.isPending ? "Submitting..." : "Submit Case"} <ChevronRight className="ml-2 w-5 h-5" />
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
