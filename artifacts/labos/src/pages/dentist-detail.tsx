import { useGetDentist, useUpdateDentist, useGetMe, getGetDentistQueryKey } from "@workspace/api-client-react";
import { useLocation, Link } from "wouter";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Building, Mail, Phone, Settings, Activity } from "lucide-react";

export function DentistDetail({ id }: { id: number }) {
  const { data: me, isLoading: isMeLoading } = useGetMe();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isMeLoading) {
      if (!me) setLocation("/login");
      else if (me.role === "dentist") setLocation("/portal");
    }
  }, [me, isMeLoading, setLocation]);

  const { data: dentist, isLoading } = useGetDentist(id, { query: { queryKey: getGetDentistQueryKey(id), enabled: !!id && (!me || me.role !== 'dentist') }});
  const updateDentist = useUpdateDentist();

  const [preferences, setPreferences] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [acceptsCad, setAcceptsCad] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (dentist && !isEditing) {
      setPreferences(dentist.preferences || "");
      setPaymentTerms(dentist.paymentTerms || "net_30");
      setAcceptsCad(dentist.acceptsDentistCad);
    }
  }, [dentist, isEditing]);

  const handleSave = () => {
    updateDentist.mutate({
      id,
      data: {
        preferences,
        paymentTerms,
        acceptsDentistCad: acceptsCad
      }
    }, {
      onSuccess: () => {
        setIsEditing(false);
        queryClient.invalidateQueries({ queryKey: getGetDentistQueryKey(id) });
        toast({ title: "Preferences saved" });
      }
    });
  };

  if (isMeLoading || isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48 mb-2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!me || me.role === "dentist" || !dentist) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dentists"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{dentist.practiceName}</h1>
            <p className="text-muted-foreground mt-1 text-lg">{dentist.dentistName}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6 flex flex-col items-center justify-center text-center">
            <div className="text-3xl font-bold text-primary">{dentist.openCases}</div>
            <p className="text-sm text-muted-foreground mt-1">Open Cases</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex flex-col items-center justify-center text-center">
            <div className="text-3xl font-bold text-emerald-600">{(dentist.firstPassFitRate * 100).toFixed(1)}%</div>
            <p className="text-sm text-muted-foreground mt-1">First Pass Fit</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex flex-col items-center justify-center text-center">
            <div className="text-3xl font-bold text-amber-600">{(dentist.remakeRate * 100).toFixed(1)}%</div>
            <p className="text-sm text-muted-foreground mt-1">Remake Rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 flex flex-col items-center justify-center text-center">
            <div className="text-3xl font-bold">${dentist.lifetimeRevenue.toLocaleString()}</div>
            <p className="text-sm text-muted-foreground mt-1">Lifetime Value</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1 h-fit">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Building className="h-5 w-5" /> Contact Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{dentist.email}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{dentist.phone || 'No phone on record'}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Settings className="h-5 w-5" /> Preferences & Settings
            </CardTitle>
            {!isEditing ? (
              <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>Edit</Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)}>Cancel</Button>
                <Button size="sm" onClick={handleSave} disabled={updateDentist.isPending}>Save</Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-6 pt-4">
            <div className="space-y-3">
              <Label>Lab Notes & Preferences</Label>
              <Textarea 
                value={preferences} 
                onChange={e => setPreferences(e.target.value)} 
                disabled={!isEditing}
                className="min-h-[150px] resize-none"
                placeholder="E.g. Prefers light contacts, specific margin designs..."
              />
            </div>
            
            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-3">
                <Label>Payment Terms</Label>
                <Select value={paymentTerms} onValueChange={setPaymentTerms} disabled={!isEditing}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select terms" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="due_on_receipt">Due on Receipt</SelectItem>
                    <SelectItem value="net_15">Net 15</SelectItem>
                    <SelectItem value="net_30">Net 30</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3 flex flex-col justify-end pb-2">
                <div className="flex items-center space-x-2">
                  <Switch id="cad-mode" checked={acceptsCad} onCheckedChange={setAcceptsCad} disabled={!isEditing} />
                  <Label htmlFor="cad-mode" className="cursor-pointer">Accepts Dentist CAD Files</Label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
